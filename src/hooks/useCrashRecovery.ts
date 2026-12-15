import { useState, useEffect, useCallback, useRef } from 'react';
import { ProductionProject } from '../types';
import { PersistenceSettings } from '../types/settings';
import { DirtySessionRecord, OfflineSyncState, SnapshotReason } from '../types/storage';
import { defaultPersistenceManager } from '../storage/persistenceManager';

interface UseCrashRecoveryOptions {
  project: ProductionProject;
  currentSceneId: string;
  persistenceSettings: PersistenceSettings;
  hasUnsavedChanges: boolean;
  onRestoreProject: (recovered: ProductionProject, sceneId?: string) => void;
  onFlushBeforeUnload?: () => boolean;
}

export function useCrashRecovery({
  project,
  currentSceneId,
  persistenceSettings,
  hasUnsavedChanges,
  onRestoreProject,
  onFlushBeforeUnload,
}: UseCrashRecoveryOptions) {
  const [pendingRecovery, setPendingRecovery] = useState<DirtySessionRecord | null>(null);
  const [isRecoveryReady, setIsRecoveryReady] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [storageBackend, setStorageBackend] = useState<'indexeddb' | 'localstorage'>('localstorage');
  const [lastLocalFlushAt, setLastLocalFlushAt] = useState<number | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const latestProjectRef = useRef(project);
  latestProjectRef.current = project;
  const latestSceneIdRef = useRef(currentSceneId);
  latestSceneIdRef.current = currentSceneId;
  const hasUnsavedChangesRef = useRef(hasUnsavedChanges);
  hasUnsavedChangesRef.current = hasUnsavedChanges;
  const onFlushBeforeUnloadRef = useRef(onFlushBeforeUnload);
  onFlushBeforeUnloadRef.current = onFlushBeforeUnload;
  const pendingRecoveryRef = useRef<DirtySessionRecord | null>(pendingRecovery);
  pendingRecoveryRef.current = pendingRecovery;
  const isRecoveryReadyRef = useRef<boolean>(isRecoveryReady);
  isRecoveryReadyRef.current = isRecoveryReady;
  const checkedProjectsRef = useRef<Set<string>>(new Set());

  // Keep PersistenceManager aligned with settings
  useEffect(() => {
    defaultPersistenceManager.updateSettings(persistenceSettings);
  }, [persistenceSettings]);

  // Network online/offline indicator
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Check for interrupted dirty session once per project load
  useEffect(() => {
    if (checkedProjectsRef.current.has(project.id)) {
      isRecoveryReadyRef.current = true;
      setIsRecoveryReady(true);
      return;
    }
    isRecoveryReadyRef.current = false;
    setIsRecoveryReady(false);

    let cancelled = false;
    defaultPersistenceManager
      .detectDirtySession(project.id)
      .then((record) => {
        if (cancelled) return;
        checkedProjectsRef.current.add(project.id);
        if (record && record.project && Array.isArray(record.project.scenes) && record.project.scenes.length > 0) {
          pendingRecoveryRef.current = record;
          setPendingRecovery(record);
        }
      })
      .finally(() => {
        if (!cancelled) {
          checkedProjectsRef.current.add(project.id);
          isRecoveryReadyRef.current = true;
          setIsRecoveryReady(true);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [project.id]);

  // Periodic automatic snapshot every autoSnapshotIntervalSec (default 90s)
  useEffect(() => {
    const intervalMs = Math.max(15, persistenceSettings.autoSnapshotIntervalSec) * 1000;
    const timer = setInterval(() => {
      if (!isRecoveryReadyRef.current || pendingRecoveryRef.current !== null) {
        return;
      }
      const current = latestProjectRef.current;
      defaultPersistenceManager.saveSnapshot(current, 'interval-90s').catch(() => {});
      defaultPersistenceManager
        .markSessionDirty(current, 'interval-90s', latestSceneIdRef.current)
        .then((res) => {
          setStorageBackend(res.backend);
          if (res.ok) setLastLocalFlushAt(Date.now());
        })
        .catch(() => {});
    }, intervalMs);

    return () => clearInterval(timer);
  }, [persistenceSettings.autoSnapshotIntervalSec]);

  // Mark dirty only after initial recovery check settles and no recovery dialog is pending
  useEffect(() => {
    if (!isRecoveryReady || pendingRecovery !== null) return;
    if (hasUnsavedChanges) {
      defaultPersistenceManager.markSessionDirtySync(
        latestProjectRef.current,
        'manual',
        latestSceneIdRef.current
      );
      defaultPersistenceManager
        .markSessionDirty(latestProjectRef.current, 'manual', latestSceneIdRef.current)
        .then((res) => {
          setStorageBackend(res.backend);
          if (res.error) setLastError(res.error);
        })
        .catch(() => {});
    }
  }, [hasUnsavedChanges, isRecoveryReady, pendingRecovery]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleUnload = () => {
      // Never wipe dirty session or overwrite storage if crash recovery prompt hasn't been resolved yet
      if (!isRecoveryReadyRef.current || pendingRecoveryRef.current !== null) {
        return;
      }

      const currentProject = latestProjectRef.current;
      let flushedOk = false;
      try {
        flushedOk = onFlushBeforeUnloadRef.current
          ? onFlushBeforeUnloadRef.current()
          : defaultPersistenceManager.flushProjectSync(currentProject);
      } catch {
        flushedOk = false;
      }

      if (flushedOk) {
        // Only mark session clean after confirmed synchronous flush of latest project state
        defaultPersistenceManager.markSessionCleanSync(currentProject.id);
        defaultPersistenceManager.markSessionClean(currentProject.id).catch(() => {});
      } else {
        // Flush failed (e.g., quota overflow or restricted storage): preserve dirty backup for Crash Recovery
        defaultPersistenceManager.markSessionDirtySync(
          currentProject,
          'manual',
          latestSceneIdRef.current
        );
      }
    };
    window.addEventListener('pagehide', handleUnload);
    window.addEventListener('beforeunload', handleUnload);
    return () => {
      window.removeEventListener('pagehide', handleUnload);
      window.removeEventListener('beforeunload', handleUnload);
    };
  }, []);

  const createCriticalSnapshot = useCallback(
    async (reason: SnapshotReason = 'critical-action') => {
      const snap = await defaultPersistenceManager.saveSnapshot(latestProjectRef.current, reason);
      return snap;
    },
    []
  );

  const persistProjectNow = useCallback(async (proj: ProductionProject) => {
    if (!isRecoveryReadyRef.current || pendingRecoveryRef.current !== null) {
      return {
        ok: false,
        backend: 'localstorage' as const,
        error: 'DEFERRED_UNTIL_RECOVERY_RESOLVED',
      };
    }

    const res = await defaultPersistenceManager.saveProject(proj);
    setStorageBackend(res.backend);
    if (res.ok) {
      setLastLocalFlushAt(Date.now());
      setLastError(res.error ?? null);
      await defaultPersistenceManager.markSessionClean(proj.id);
    } else {
      setLastError(res.error ?? 'Помилка локального збереження');
    }
    return res;
  }, []);

  const restoreRecoveredSession = useCallback(() => {
    const record = pendingRecoveryRef.current;
    if (!record) return;
    // Persist the recovered project synchronously BEFORE clearing the dirty session flag
    // so an immediate reload cannot lose restored edits.
    defaultPersistenceManager.flushProjectSync(record.project);
    defaultPersistenceManager.saveProject(record.project).catch(() => {});
    pendingRecoveryRef.current = null;
    setPendingRecovery(null);
    onRestoreProject(record.project, record.sceneId);
    defaultPersistenceManager.markSessionClean(record.projectId).catch(() => {});
  }, [onRestoreProject]);

  const discardRecovery = useCallback(() => {
    const record = pendingRecoveryRef.current;
    pendingRecoveryRef.current = null;
    setPendingRecovery(null);
    if (record) {
      defaultPersistenceManager.markSessionClean(record.projectId).catch(() => {});
    }
  }, []);

  const offlineSyncState: OfflineSyncState = {
    isOnline,
    storageBackend,
    lastLocalFlushAt,
    pendingLocalChanges: hasUnsavedChanges,
    lastError,
  };

  return {
    pendingRecovery,
    isRecoveryReady,
    restoreRecoveredSession,
    discardRecovery,
    createCriticalSnapshot,
    persistProjectNow,
    offlineSyncState,
  };
}
