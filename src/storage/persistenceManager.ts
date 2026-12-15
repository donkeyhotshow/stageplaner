import { ProductionProject } from '../types';
import { DEFAULT_STAGECRAFT_SETTINGS, PersistenceSettings } from '../types/settings';
import {
  DirtySessionRecord,
  ProjectSnapshotRecord,
  SnapshotReason,
  StorageWriteResult,
} from '../types/storage';
import { AsyncStorageBackend, indexedDbBackend } from './indexedDbStore';

const LOCAL_PROJECT_KEY = 'stagecraft_production_v2';
const LOCAL_DIRTY_KEY_PREFIX = 'stagecraft_dirty_session_';
const LOCAL_CLEAN_AT_KEY_PREFIX = 'stagecraft_clean_at_';
const LOCAL_SNAPSHOTS_KEY_PREFIX = 'stagecraft_snapshots_';

export interface SyncStorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserLocalStorage(): SyncStorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Restricted browser mode
  }
  return null;
}

export async function withStorageTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  if (timeoutMs <= 0) return promise;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const timeoutPromise = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`STORAGE_TIMEOUT_${timeoutMs}MS`));
    }, timeoutMs);
  });

  try {
    return await Promise.race([promise, timeoutPromise]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

export interface PersistenceManagerOptions {
  asyncBackend?: AsyncStorageBackend | null;
  syncStorage?: SyncStorageLike | null;
  settings?: PersistenceSettings;
}

export class PersistenceManager {
  private readonly asyncBackend: AsyncStorageBackend | null;
  private readonly syncStorage: SyncStorageLike | null;
  private settings: PersistenceSettings;

  constructor(options: PersistenceManagerOptions = {}) {
    this.asyncBackend =
      options.asyncBackend !== undefined ? options.asyncBackend : indexedDbBackend;
    this.syncStorage =
      options.syncStorage !== undefined ? options.syncStorage : getBrowserLocalStorage();
    this.settings = options.settings ?? { ...DEFAULT_STAGECRAFT_SETTINGS.persistence };
  }

  public updateSettings(next: PersistenceSettings): void {
    this.settings = { ...next };
  }

  private getDirtyKey(projectId: string): string {
    return `${LOCAL_DIRTY_KEY_PREFIX}${projectId}`;
  }

  private getCleanAtKey(projectId: string): string {
    return `${LOCAL_CLEAN_AT_KEY_PREFIX}${projectId}`;
  }

  private getSnapshotsKey(projectId: string): string {
    return `${LOCAL_SNAPSHOTS_KEY_PREFIX}${projectId}`;
  }

  /**
   * Synchronous fallback write to localStorage for critical lifecycle hooks (beforeunload / pagehide).
   */
  public flushProjectSync(project: ProductionProject): boolean {
    if (!this.syncStorage) return false;
    try {
      this.syncStorage.setItem(LOCAL_PROJECT_KEY, JSON.stringify(project));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Synchronously marks current editing session as dirty in localStorage.
   */
  public markSessionDirtySync(
    project: ProductionProject,
    reason: SnapshotReason,
    sceneId?: string
  ): boolean {
    if (!this.syncStorage) return false;
    const record: DirtySessionRecord = {
      projectId: project.id,
      isDirty: true,
      lastSavedAt: Date.now(),
      snapshotReason: reason,
      sceneId,
      project,
    };
    try {
      this.syncStorage.removeItem(this.getCleanAtKey(project.id));
      this.syncStorage.setItem(this.getDirtyKey(project.id), JSON.stringify(record));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Synchronously marks session clean in localStorage with a monotonic timestamp
   * so stale async IndexedDB dirty records from before a clean unload won't trigger false recovery.
   */
  public markSessionCleanSync(projectId: string): boolean {
    if (!this.syncStorage) return false;
    try {
      this.syncStorage.removeItem(this.getDirtyKey(projectId));
      this.syncStorage.setItem(this.getCleanAtKey(projectId), String(Date.now()));
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Saves the active project to IndexedDB (primary) with explicit timeout,
   * while mirroring to localStorage as synchronous fallback.
   */
  public async saveProject(project: ProductionProject): Promise<StorageWriteResult> {
    let localOk = false;
    let localErr: string | undefined;

    if (this.syncStorage) {
      try {
        this.syncStorage.setItem(LOCAL_PROJECT_KEY, JSON.stringify(project));
        localOk = true;
      } catch (err) {
        localErr = err instanceof Error ? err.message : String(err);
      }
    }

    if (this.settings.preferIndexedDb && this.asyncBackend?.isAvailable()) {
      try {
        await withStorageTimeout(
          this.asyncBackend.putProject(project),
          this.settings.storageWriteTimeoutMs
        );
        return { ok: true, backend: 'indexeddb' };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        const timedOut = msg.startsWith('STORAGE_TIMEOUT_');
        if (localOk) {
          return {
            ok: true,
            backend: 'localstorage',
            timedOut,
            error: msg,
          };
        }
        return {
          ok: false,
          backend: 'localstorage',
          timedOut,
          error: localErr || msg,
        };
      }
    }

    return localOk
      ? { ok: true, backend: 'localstorage' }
      : { ok: false, backend: 'localstorage', error: localErr || 'No storage backend available' };
  }

  /**
   * Marks current editing session as dirty (unclean shutdown detection) and persists backup state.
   */
  public async markSessionDirty(
    project: ProductionProject,
    reason: SnapshotReason,
    sceneId?: string
  ): Promise<StorageWriteResult> {
    const record: DirtySessionRecord = {
      projectId: project.id,
      isDirty: true,
      lastSavedAt: Date.now(),
      snapshotReason: reason,
      sceneId,
      project,
    };

    let syncSaved = false;
    if (this.syncStorage) {
      try {
        this.syncStorage.removeItem(this.getCleanAtKey(project.id));
        this.syncStorage.setItem(this.getDirtyKey(project.id), JSON.stringify(record));
        syncSaved = true;
      } catch {
        // Ignore quota error on fallback mirror
      }
    }

    if (this.settings.preferIndexedDb && this.asyncBackend?.isAvailable()) {
      try {
        await withStorageTimeout(
          this.asyncBackend.putDirtySession(record),
          this.settings.storageWriteTimeoutMs
        );
        return { ok: true, backend: 'indexeddb' };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          ok: syncSaved,
          backend: 'localstorage',
          timedOut: msg.startsWith('STORAGE_TIMEOUT_'),
          error: msg,
        };
      }
    }

    return { ok: syncSaved, backend: 'localstorage' };
  }

  /**
   * Marks the session clean after graceful exit / flush so recovery prompt won't trigger falsely.
   */
  public async markSessionClean(projectId: string): Promise<void> {
    this.markSessionCleanSync(projectId);
    if (this.asyncBackend?.isAvailable()) {
      try {
        await withStorageTimeout(
          this.asyncBackend.deleteDirtySession(projectId),
          this.settings.storageWriteTimeoutMs
        );
      } catch {
        // Ignore on clean exit
      }
    }
  }

  /**
   * Detects an interrupted/dirty session on startup (comparing IndexedDB and localStorage mirrors).
   */
  public async detectDirtySession(projectId: string): Promise<DirtySessionRecord | null> {
    let idbRecord: DirtySessionRecord | null = null;
    let lsRecord: DirtySessionRecord | null = null;
    let cleanAtMs = 0;

    if (this.syncStorage) {
      try {
        const cleanRaw = this.syncStorage.getItem(this.getCleanAtKey(projectId));
        if (cleanRaw) {
          const parsedClean = Number(cleanRaw);
          if (Number.isFinite(parsedClean)) cleanAtMs = parsedClean;
        }
      } catch {
        cleanAtMs = 0;
      }
    }

    if (this.asyncBackend?.isAvailable()) {
      try {
        idbRecord = await withStorageTimeout(
          this.asyncBackend.getDirtySession(projectId),
          this.settings.storageWriteTimeoutMs
        );
      } catch {
        idbRecord = null;
      }
    }

    if (this.syncStorage) {
      try {
        const raw = this.syncStorage.getItem(this.getDirtyKey(projectId));
        if (raw) {
          lsRecord = JSON.parse(raw) as DirtySessionRecord;
        }
      } catch {
        lsRecord = null;
      }
    }

    const candidates = [idbRecord, lsRecord].filter(
      (r): r is DirtySessionRecord =>
        Boolean(r && r.isDirty && r.project && r.lastSavedAt > cleanAtMs)
    );
    if (candidates.length === 0) return null;

    candidates.sort((a, b) => b.lastSavedAt - a.lastSavedAt);
    return candidates[0];
  }

  /**
   * Saves a point-in-time snapshot (every 90s or before critical actions),
   * pruning older snapshots beyond maxSnapshotsPerProject.
   */
  public async saveSnapshot(
    project: ProductionProject,
    reason: SnapshotReason
  ): Promise<ProjectSnapshotRecord> {
    const now = Date.now();
    const snapshot: ProjectSnapshotRecord = {
      snapshotId: `snap-${project.id}-${now}-${Math.random().toString(36).slice(2, 6)}`,
      projectId: project.id,
      createdAt: now,
      reason,
      sceneCount: project.scenes.length,
      project,
    };

    const maxCount = Math.max(1, this.settings.maxSnapshotsPerProject);

    if (this.settings.preferIndexedDb && this.asyncBackend?.isAvailable()) {
      try {
        await withStorageTimeout(
          this.asyncBackend.putSnapshot(snapshot, maxCount),
          this.settings.storageWriteTimeoutMs
        );
        return snapshot;
      } catch {
        // Fallback to localStorage snapshot ring buffer
      }
    }

    if (this.syncStorage) {
      try {
        const key = this.getSnapshotsKey(project.id);
        const raw = this.syncStorage.getItem(key);
        const existing: ProjectSnapshotRecord[] = raw ? JSON.parse(raw) : [];
        const merged = [snapshot, ...existing]
          .sort((a, b) => b.createdAt - a.createdAt)
          .slice(0, maxCount);
        this.syncStorage.setItem(key, JSON.stringify(merged));
      } catch {
        // Ignore quota overflow for backup snapshots
      }
    }

    return snapshot;
  }

  public async listSnapshots(projectId: string): Promise<ProjectSnapshotRecord[]> {
    if (this.settings.preferIndexedDb && this.asyncBackend?.isAvailable()) {
      try {
        const idbList = await withStorageTimeout(
          this.asyncBackend.listSnapshots(projectId),
          this.settings.storageWriteTimeoutMs
        );
        if (idbList.length > 0) return idbList;
      } catch {
        // Fallback to localStorage
      }
    }

    if (this.syncStorage) {
      try {
        const raw = this.syncStorage.getItem(this.getSnapshotsKey(projectId));
        if (raw) {
          const parsed = JSON.parse(raw) as ProjectSnapshotRecord[];
          return [...parsed].sort((a, b) => b.createdAt - a.createdAt);
        }
      } catch {
        return [];
      }
    }

    return [];
  }
}

export const defaultPersistenceManager = new PersistenceManager();
