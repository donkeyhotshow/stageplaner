import { ProductionProject } from '../types';

export type SnapshotReason = 'interval-90s' | 'critical-action' | 'manual' | 'unload';

export interface DirtySessionRecord {
  projectId: string;
  isDirty: boolean;
  lastSavedAt: number;
  snapshotReason: SnapshotReason;
  sceneId?: string;
  project: ProductionProject;
}

export interface ProjectSnapshotRecord {
  snapshotId: string;
  projectId: string;
  createdAt: number;
  reason: SnapshotReason;
  sceneCount: number;
  project: ProductionProject;
}

export interface MigrationStepLog {
  fromVersion: number;
  toVersion: number;
  appliedAt: string;
  changes: string[];
}

export type MigrationOutcome =
  | {
      status: 'migrated' | 'up-to-date';
      project: ProductionProject;
      logs: MigrationStepLog[];
    }
  | {
      status: 'failed';
      errorMessage: string;
      rawJsonBackup: string;
    };

export interface OfflineSyncState {
  isOnline: boolean;
  storageBackend: 'indexeddb' | 'localstorage';
  lastLocalFlushAt: number | null;
  pendingLocalChanges: boolean;
  lastError: string | null;
}

export interface StorageWriteResult {
  ok: boolean;
  backend: 'indexeddb' | 'localstorage';
  timedOut?: boolean;
  error?: string;
}
