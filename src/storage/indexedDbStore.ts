import { ProductionProject } from '../types';
import { DirtySessionRecord, ProjectSnapshotRecord } from '../types/storage';

const DB_NAME = 'stagecraft_pro_db';
const DB_VERSION = 1;

const STORE_PROJECTS = 'projects';
const STORE_SNAPSHOTS = 'snapshots';
const STORE_DIRTY_SESSIONS = 'dirtySessions';

export interface AsyncStorageBackend {
  isAvailable(): boolean;
  putProject(project: ProductionProject): Promise<void>;
  getProject(projectId: string): Promise<ProductionProject | null>;
  listProjects?(): Promise<ProductionProject[]>;
  putDirtySession(record: DirtySessionRecord): Promise<void>;
  getDirtySession(projectId: string): Promise<DirtySessionRecord | null>;
  deleteDirtySession(projectId: string): Promise<void>;
  putSnapshot(snapshot: ProjectSnapshotRecord, maxPerProject: number): Promise<void>;
  listSnapshots(projectId: string): Promise<ProjectSnapshotRecord[]>;
}

let openDbPromise: Promise<IDBDatabase> | null = null;

function isIndexedDbSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

function getDb(): Promise<IDBDatabase> {
  if (!isIndexedDbSupported()) {
    return Promise.reject(new Error('IndexedDB is unavailable in this environment'));
  }
  if (openDbPromise) return openDbPromise;

  openDbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
          db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_DIRTY_SESSIONS)) {
          db.createObjectStore(STORE_DIRTY_SESSIONS, { keyPath: 'projectId' });
        }
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          const snapStore = db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'snapshotId' });
          snapStore.createIndex('byProject', 'projectId', { unique: false });
        }
      };

      request.onsuccess = () => {
        const db = request.result;
        db.onversionchange = () => {
          db.close();
          openDbPromise = null;
        };
        resolve(db);
      };

      request.onerror = () => {
        openDbPromise = null;
        reject(request.error || new Error('Failed to open IndexedDB'));
      };
    } catch (err) {
      openDbPromise = null;
      reject(err instanceof Error ? err : new Error(String(err)));
    }
  });

  return openDbPromise;
}

function wrapRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed'));
  });
}

function waitTransaction(tx: IDBTransaction): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

export const indexedDbBackend: AsyncStorageBackend = {
  isAvailable(): boolean {
    return isIndexedDbSupported();
  },

  async putProject(project: ProductionProject): Promise<void> {
    const db = await getDb();
    const tx = db.transaction(STORE_PROJECTS, 'readwrite');
    tx.objectStore(STORE_PROJECTS).put(project);
    await waitTransaction(tx);
  },

  async getProject(projectId: string): Promise<ProductionProject | null> {
    const db = await getDb();
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const res = await wrapRequest<ProductionProject | undefined>(
      tx.objectStore(STORE_PROJECTS).get(projectId)
    );
    return res ?? null;
  },

  async listProjects(): Promise<ProductionProject[]> {
    const db = await getDb();
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const list = await wrapRequest<ProductionProject[]>(
      tx.objectStore(STORE_PROJECTS).getAll()
    );
    return Array.isArray(list) ? list : [];
  },

  async putDirtySession(record: DirtySessionRecord): Promise<void> {
    const db = await getDb();
    const tx = db.transaction(STORE_DIRTY_SESSIONS, 'readwrite');
    tx.objectStore(STORE_DIRTY_SESSIONS).put(record);
    await waitTransaction(tx);
  },

  async getDirtySession(projectId: string): Promise<DirtySessionRecord | null> {
    const db = await getDb();
    const tx = db.transaction(STORE_DIRTY_SESSIONS, 'readonly');
    const res = await wrapRequest<DirtySessionRecord | undefined>(
      tx.objectStore(STORE_DIRTY_SESSIONS).get(projectId)
    );
    return res ?? null;
  },

  async deleteDirtySession(projectId: string): Promise<void> {
    const db = await getDb();
    const tx = db.transaction(STORE_DIRTY_SESSIONS, 'readwrite');
    tx.objectStore(STORE_DIRTY_SESSIONS).delete(projectId);
    await waitTransaction(tx);
  },

  async putSnapshot(snapshot: ProjectSnapshotRecord, maxPerProject: number): Promise<void> {
    const db = await getDb();
    const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
    const store = tx.objectStore(STORE_SNAPSHOTS);
    store.put(snapshot);

    const idx = store.index('byProject');
    const existing = await wrapRequest<ProjectSnapshotRecord[]>(idx.getAll(snapshot.projectId));
    const sorted = [...existing].sort((a, b) => b.createdAt - a.createdAt);
    const limit = Math.max(1, maxPerProject);
    if (sorted.length > limit) {
      for (const stale of sorted.slice(limit)) {
        store.delete(stale.snapshotId);
      }
    }

    await waitTransaction(tx);
  },

  async listSnapshots(projectId: string): Promise<ProjectSnapshotRecord[]> {
    const db = await getDb();
    const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
    const idx = tx.objectStore(STORE_SNAPSHOTS).index('byProject');
    const list = await wrapRequest<ProjectSnapshotRecord[]>(idx.getAll(projectId));
    return [...list].sort((a, b) => b.createdAt - a.createdAt);
  },
};
