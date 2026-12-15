import assert from 'node:assert/strict';
import test from 'node:test';
import { INITIAL_PRODUCTION } from '../data/defaultCatalog';
import { ProductionProject } from '../types';
import { DEFAULT_STAGECRAFT_SETTINGS } from '../types/settings';
import { DirtySessionRecord, ProjectSnapshotRecord } from '../types/storage';
import { AsyncStorageBackend } from '../storage/indexedDbStore';
import { PersistenceManager, SyncStorageLike } from '../storage/persistenceManager';

function createMemorySyncStorage(): SyncStorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function createMemoryAsyncBackend(options: { delayMs?: number; failWrites?: boolean } = {}): AsyncStorageBackend {
  const projects = new Map<string, ProductionProject>();
  const dirty = new Map<string, DirtySessionRecord>();
  const snapshots = new Map<string, ProjectSnapshotRecord[]>();

  const maybeDelayAndFail = async () => {
    if (options.delayMs) {
      await new Promise((r) => setTimeout(r, options.delayMs));
    }
    if (options.failWrites) {
      throw new Error('SIMULATED_IDB_WRITE_FAILURE');
    }
  };

  return {
    isAvailable: () => true,
    async putProject(proj) {
      await maybeDelayAndFail();
      projects.set(proj.id, proj);
    },
    async getProject(id) {
      return projects.get(id) ?? null;
    },
    async putDirtySession(record) {
      await maybeDelayAndFail();
      dirty.set(record.projectId, record);
    },
    async getDirtySession(projectId) {
      return dirty.get(projectId) ?? null;
    },
    async deleteDirtySession(projectId) {
      dirty.delete(projectId);
    },
    async putSnapshot(snapshot, maxPerProject) {
      await maybeDelayAndFail();
      const prev = snapshots.get(snapshot.projectId) ?? [];
      const next = [snapshot, ...prev]
        .sort((a, b) => b.createdAt - a.createdAt)
        .slice(0, maxPerProject);
      snapshots.set(snapshot.projectId, next);
    },
    async listSnapshots(projectId) {
      return snapshots.get(projectId) ?? [];
    },
  };
}

test('PersistenceManager: detects dirty session on crash and clears after clean exit', async () => {
  const idb = createMemoryAsyncBackend();
  const sync = createMemorySyncStorage();
  const mgr = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });

  const modifiedProject: ProductionProject = {
    ...INITIAL_PRODUCTION,
    title: 'Незбережена вистава після збою',
  };

  const dirtyRes = await mgr.markSessionDirty(modifiedProject, 'manual', 'scene-2');
  assert.equal(dirtyRes.ok, true);
  assert.equal(dirtyRes.backend, 'indexeddb');

  // Simulate app restart with fresh PersistenceManager pointing to same storage
  const restartedMgr = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });
  const recovered = await restartedMgr.detectDirtySession(modifiedProject.id);
  assert.ok(recovered);
  assert.equal(recovered.isDirty, true);
  assert.equal(recovered.sceneId, 'scene-2');
  assert.equal(recovered.project.title, 'Незбережена вистава після збою');

  // Clean flush clears dirty session
  await restartedMgr.markSessionClean(modifiedProject.id);
  const afterClean = await restartedMgr.detectDirtySession(modifiedProject.id);
  assert.equal(afterClean, null);
});

test('PersistenceManager: prunes snapshots beyond maxSnapshotsPerProject', async () => {
  const idb = createMemoryAsyncBackend();
  const sync = createMemorySyncStorage();
  const mgr = new PersistenceManager({
    asyncBackend: idb,
    syncStorage: sync,
    settings: {
      ...DEFAULT_STAGECRAFT_SETTINGS.persistence,
      maxSnapshotsPerProject: 3,
    },
  });

  for (let i = 0; i < 6; i++) {
    await mgr.saveSnapshot(INITIAL_PRODUCTION, 'interval-90s');
    await new Promise((r) => setTimeout(r, 4));
  }

  const snaps = await mgr.listSnapshots(INITIAL_PRODUCTION.id);
  assert.equal(snaps.length, 3);
  assert.ok(snaps[0].createdAt >= snaps[1].createdAt);
  assert.ok(snaps[1].createdAt >= snaps[2].createdAt);
});

test('PersistenceManager: falls back gracefully to localStorage when IndexedDB times out', async () => {
  const slowIdb = createMemoryAsyncBackend({ delayMs: 80 });
  const sync = createMemorySyncStorage();
  const mgr = new PersistenceManager({
    asyncBackend: slowIdb,
    syncStorage: sync,
    settings: {
      ...DEFAULT_STAGECRAFT_SETTINGS.persistence,
      storageWriteTimeoutMs: 20,
    },
  });

  const res = await mgr.saveProject(INITIAL_PRODUCTION);
  assert.equal(res.ok, true);
  assert.equal(res.backend, 'localstorage');
  assert.equal(res.timedOut, true);
  assert.ok(sync.getItem('stagecraft_production_v2'));
});

test('PersistenceManager: markSessionCleanSync prevents stale async IDB dirty records from triggering false recovery', async () => {
  const idb = createMemoryAsyncBackend();
  const sync = createMemorySyncStorage();
  const mgr = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });

  const modifiedProject: ProductionProject = {
    ...INITIAL_PRODUCTION,
    title: 'Синхронно збережена вистава',
  };

  await mgr.markSessionDirty(modifiedProject, 'manual', 'scene-1');
  mgr.markSessionDirtySync(modifiedProject, 'manual', 'scene-1');

  // Simulate beforeunload: synchronous localStorage flush succeeds and marks clean synchronously,
  // while async IndexedDB still has the older dirty record.
  const flushed = mgr.flushProjectSync(modifiedProject);
  assert.equal(flushed, true);
  mgr.markSessionCleanSync(modifiedProject.id);

  const recovered = await mgr.detectDirtySession(modifiedProject.id);
  assert.equal(recovered, null);
  assert.ok(sync.getItem('stagecraft_production_v2')?.includes('Синхронно збережена вистава'));
});

test('PersistenceManager: preserves dirty recovery record when synchronous flush fails on unload', async () => {
  const idb = createMemoryAsyncBackend();
  const innerMap = new Map<string, string>();
  let failNextProjectWrite = false;
  const sync: SyncStorageLike = {
    getItem: (k) => innerMap.get(k) ?? null,
    setItem: (k, v) => {
      if (failNextProjectWrite && k === 'stagecraft_production_v2') {
        throw new Error('QUOTA_EXCEEDED');
      }
      innerMap.set(k, v);
    },
    removeItem: (k) => {
      innerMap.delete(k);
    },
  };

  const mgr = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });
  const modifiedProject: ProductionProject = {
    ...INITIAL_PRODUCTION,
    title: 'Критичні незбережені зміни',
  };

  await mgr.markSessionDirty(modifiedProject, 'manual', 'scene-3');
  failNextProjectWrite = true;

  const flushed = mgr.flushProjectSync(modifiedProject);
  assert.equal(flushed, false);
  // Dirty session must remain intact for Crash Recovery because flushProjectSync returned false
  const recovered = await mgr.detectDirtySession(modifiedProject.id);
  assert.ok(recovered);
  assert.equal(recovered.project.title, 'Критичні незбережені зміни');
});

test('PersistenceManager: restoring dirty session persists recovered project before cleaning dirty flag (no overwrite)', async () => {
  const idb = createMemoryAsyncBackend();
  const sync = createMemorySyncStorage();
  const mgr = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });

  const preCrash: ProductionProject = {
    ...INITIAL_PRODUCTION,
    title: 'До аварії',
  };
  const crashedEdits: ProductionProject = {
    ...INITIAL_PRODUCTION,
    title: 'Відновлені незбережені зміни',
  };

  await mgr.saveProject(preCrash);
  await mgr.markSessionDirty(crashedEdits, 'interval-90s', 'scene-2');

  // Restarted app detects crashed session
  const restarted = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });
  const record = await restarted.detectDirtySession(INITIAL_PRODUCTION.id);
  assert.ok(record);
  assert.equal(record.project.title, 'Відновлені незбережені зміни');

  // Restore flow: flush & save recovered project BEFORE clearing dirty marker
  assert.equal(restarted.flushProjectSync(record.project), true);
  await restarted.saveProject(record.project);
  await restarted.markSessionClean(record.projectId);

  // Subsequent reload finds clean state and restored title preserved in both localStorage & IDB
  const afterReload = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });
  assert.equal(await afterReload.detectDirtySession(INITIAL_PRODUCTION.id), null);
  const storedRaw = sync.getItem('stagecraft_production_v2');
  assert.ok(storedRaw && JSON.parse(storedRaw).title === 'Відновлені незбережені зміни');
  const idbProj = await idb.getProject(INITIAL_PRODUCTION.id);
  assert.equal(idbProj?.title, 'Відновлені незбережені зміни');
});

test('PersistenceManager: discarding dirty recovery leaves cleanly saved project intact and clears prompt for next reload', async () => {
  const idb = createMemoryAsyncBackend();
  const sync = createMemorySyncStorage();
  const mgr = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });

  const cleanlySaved: ProductionProject = {
    ...INITIAL_PRODUCTION,
    title: 'Останнє чисте збереження',
  };
  const discardedEdits: ProductionProject = {
    ...INITIAL_PRODUCTION,
    title: 'Відхилена чернетка',
  };

  await mgr.saveProject(cleanlySaved);
  await mgr.markSessionDirty(discardedEdits, 'manual', 'scene-1');

  const restarted = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });
  const pending = await restarted.detectDirtySession(INITIAL_PRODUCTION.id);
  assert.ok(pending);

  // Discard recovery: clears dirty marker without overwriting stagecraft_production_v2
  await restarted.markSessionClean(pending.projectId);

  const nextLoad = new PersistenceManager({ asyncBackend: idb, syncStorage: sync });
  assert.equal(await nextLoad.detectDirtySession(INITIAL_PRODUCTION.id), null);
  const storedRaw = sync.getItem('stagecraft_production_v2');
  assert.ok(storedRaw && JSON.parse(storedRaw).title === 'Останнє чисте збереження');
});

test('Stage 2 structural recovery guards: mount sync, unresolved reload protection, and autosave lifecycle', async () => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const hookSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/hooks/useCrashRecovery.ts'), 'utf8');
  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');

  // 1. useCrashRecovery tracks isRecoveryReady and guards dirty writes, intervals, persistProjectNow, and unload flush
  assert.ok(hookSrc.includes('isRecoveryReady'));
  assert.ok(hookSrc.includes('if (!isRecoveryReady || pendingRecovery !== null) return;'));
  assert.ok(hookSrc.includes('if (!isRecoveryReadyRef.current || pendingRecoveryRef.current !== null)'));
  assert.ok(hookSrc.includes('DEFERRED_UNTIL_RECOVERY_RESOLVED'));

  // 2. Restore path flushes recovered project BEFORE markSessionClean
  const restoreBlockStart = hookSrc.indexOf('const restoreRecoveredSession');
  const restoreBlockEnd = hookSrc.indexOf('const discardRecovery', restoreBlockStart);
  const restoreBlock = hookSrc.slice(restoreBlockStart, restoreBlockEnd);
  assert.ok(
    restoreBlock.indexOf('flushProjectSync(record.project)') <
      restoreBlock.indexOf('markSessionClean(record.projectId)'),
    'restoreRecoveredSession must persist recovered project before marking clean'
  );

  // 3. App.tsx prevents false initial-mount divergence & requires isRecoveryReady && !pendingRecovery before persistProjectNow
  assert.ok(appSrc.includes('if (lastLoadedSceneIdRef.current !== currentScene.id) return false;'));
  assert.ok(appSrc.includes('isRecoveryReady &&') && appSrc.includes('!pendingRecovery &&'));
});

