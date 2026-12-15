import test from 'node:test';
import assert from 'node:assert/strict';
import { PlacementChangeLogEntry, StagePlacement } from '../types';
import {
  appendSceneChangeLog,
  buildSceneChangeLogsFromDiff,
  createPlacementChangeLogEntry,
  revertPlacementWithLog,
} from '../utils/changeLog';

function makePlacement(overrides: Partial<StagePlacement> = {}): StagePlacement {
  return {
    instanceId: 'inst-1',
    elementId: 'cat-1',
    name: 'Стіл дубовий',
    x: 0,
    y: 2,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    z: 0,
    opacity: 1,
    visible: true,
    zOrder: 1,
    ...overrides,
  };
}

test('ChangeLog: creates move, rotate, z-order entries and ignores no-op updates', () => {
  const base = makePlacement();
  const noop = createPlacementChangeLogEntry(base, { ...base });
  assert.equal(noop, null);

  const moved = makePlacement({ x: 1.5, y: 3.0 });
  const moveEntry = createPlacementChangeLogEntry(base, moved);
  assert.ok(moveEntry);
  assert.equal(moveEntry.action, 'move');
  assert.deepEqual(moveEntry.prevState, { x: 0, y: 2 });
  assert.deepEqual(moveEntry.newState, { x: 1.5, y: 3 });

  const rotated = makePlacement({ x: 1.5, y: 3.0, rotation: 90 });
  const rotateEntry = createPlacementChangeLogEntry(moved, rotated);
  assert.ok(rotateEntry);
  assert.equal(rotateEntry.action, 'rotate');
  assert.equal(rotateEntry.prevState.rotation, 0);
  assert.equal(rotateEntry.newState.rotation, 90);
});

test('ChangeLog: bounds log history per object and reverts state accurately', () => {
  let logs: Record<string, PlacementChangeLogEntry[]> = {};
  let prev = makePlacement({ x: 0 });
  for (let i = 1; i <= 35; i++) {
    const next = makePlacement({ x: i * 0.5 });
    logs = buildSceneChangeLogsFromDiff([prev], [next], logs, { maxEntriesPerObject: 10 });
    prev = next;
  }

  assert.equal(logs['inst-1'].length, 10);
  const latestEntry = logs['inst-1'][logs['inst-1'].length - 1];
  assert.equal(latestEntry.newState.x, 17.5);
  assert.equal(latestEntry.prevState.x, 17);

  const reverted = revertPlacementWithLog(prev, latestEntry, logs);
  assert.equal(reverted.changed, true);
  assert.equal(reverted.nextPlacement.x, 17);
  const lastAfterRevert = reverted.nextLogs['inst-1'][reverted.nextLogs['inst-1'].length - 1];
  assert.equal(lastAfterRevert.action, 'revert');
});

test('ChangeLog: appendSceneChangeLog preserves independent object histories', () => {
  const entryA = createPlacementChangeLogEntry(null, makePlacement({ instanceId: 'a', name: 'А' }), {
    actionOverride: 'create',
  })!;
  const entryB = createPlacementChangeLogEntry(null, makePlacement({ instanceId: 'b', name: 'Б' }), {
    actionOverride: 'create',
  })!;

  let logs = appendSceneChangeLog(undefined, 'a', entryA);
  logs = appendSceneChangeLog(logs, 'b', entryB);
  assert.equal(logs['a'].length, 1);
  assert.equal(logs['b'].length, 1);
});
