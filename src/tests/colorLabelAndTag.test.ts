import assert from 'node:assert/strict';
import { StagePlacement, StageScene } from '../types';
import {
  buildBatchColorTagUpdates,
  collectStageTagsSummary,
  getSceneFingerprint,
} from '../utils/geometry';
import {
  createPlacementChangeLogEntry,
  revertPlacementWithLog,
} from '../utils/changeLog';

function makePlacement(overrides: Partial<StagePlacement> = {}): StagePlacement {
  return {
    instanceId: 'inst-1',
    elementId: 'wall-4x1',
    name: 'Стіна',
    x: 0,
    y: 0,
    z: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    zOrder: 0,
    visible: true,
    ...overrides,
  };
}

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✗ ${name}:`, err);
  }
}

console.log('Running Color Label & Tag Multi-Select Tests...');

test('buildBatchColorTagUpdates applies shared colorLabel and tag to multiple unlocked items', () => {
  const p1 = makePlacement({ instanceId: 'p1', name: 'Стіл' });
  const p2 = makePlacement({ instanceId: 'p2', name: 'Стілець' });
  const p3 = makePlacement({ instanceId: 'p3', name: 'Шафа' });

  const result = buildBatchColorTagUpdates(['p1', 'p3'], [p1, p2, p3], {
    colorLabel: ' #3B82F6 ',
    tag: '  Акт I  ',
  });

  assert.deepEqual(result.appliedIds, ['p1', 'p3']);
  assert.deepEqual(result.skippedLockedIds, []);
  assert.deepEqual(result.updates, {
    p1: { colorLabel: '#3B82F6', tag: 'Акт I' },
    p3: { colorLabel: '#3B82F6', tag: 'Акт I' },
  });
});

test('buildBatchColorTagUpdates skips locked items while updating unlocked ones', () => {
  const unlocked = makePlacement({ instanceId: 'u1' });
  const lockedFlag = makePlacement({ instanceId: 'l1', isLocked: true });
  const lockedLegacy = makePlacement({ instanceId: 'l2', lock: true });

  const result = buildBatchColorTagUpdates(['u1', 'l1', 'l2'], [unlocked, lockedFlag, lockedLegacy], {
    colorLabel: '#EF4444',
    tag: 'Станки',
  });

  assert.deepEqual(result.appliedIds, ['u1']);
  assert.deepEqual(result.skippedLockedIds, ['l1', 'l2']);
  assert.ok(!('l1' in result.updates));
  assert.ok(!('l2' in result.updates));
  assert.deepEqual(result.updates.u1, { colorLabel: '#EF4444', tag: 'Станки' });
});

test('buildBatchColorTagUpdates clears colorLabel and tag when null or empty string is passed', () => {
  const p1 = makePlacement({ instanceId: 'p1', colorLabel: '#10B981', tag: 'Авансцена' });
  const p2 = makePlacement({ instanceId: 'p2', colorLabel: '#10B981', tag: 'Авансцена' });

  const cleared = buildBatchColorTagUpdates(['p1', 'p2'], [p1, p2], {
    colorLabel: null,
    tag: '',
  });

  assert.deepEqual(cleared.appliedIds, ['p1', 'p2']);
  assert.deepEqual(cleared.updates.p1, { colorLabel: undefined, tag: undefined });
  assert.deepEqual(cleared.updates.p2, { colorLabel: undefined, tag: undefined });
});

test('collectStageTagsSummary groups placements by tag and colorLabel with accurate counts', () => {
  const placements: StagePlacement[] = [
    makePlacement({ instanceId: 'a1', tag: 'Акт I', colorLabel: '#3B82F6' }),
    makePlacement({ instanceId: 'a2', tag: 'акт i' }), // same tag case-insensitive, inherits color
    makePlacement({ instanceId: 'a3', tag: 'Акт I', colorLabel: '#3B82F6' }),
    makePlacement({ instanceId: 'b1', colorLabel: '#EF4444' }), // color-only
    makePlacement({ instanceId: 'c1' }), // untagged
  ];

  const summary = collectStageTagsSummary(placements);
  assert.equal(summary.length, 2);

  assert.equal(summary[0].tag, 'Акт I');
  assert.equal(summary[0].colorLabel, '#3B82F6');
  assert.equal(summary[0].count, 3);
  assert.deepEqual(summary[0].instanceIds, ['a1', 'a2', 'a3']);

  assert.equal(summary[1].tag, '');
  assert.equal(summary[1].colorLabel, '#EF4444');
  assert.equal(summary[1].count, 1);
  assert.deepEqual(summary[1].instanceIds, ['b1']);
});

test('getSceneFingerprint detects changes to colorLabel and tag', () => {
  const baseScene: StageScene = {
    id: 'scene-1',
    pictureId: 'pic-1',
    number: '1',
    title: 'Сцена 1',
    description: '',
    durationSec: 60,
    sceneryProps: [makePlacement({ instanceId: 'p1' })],
    actors: [],
  };

  const taggedScene: StageScene = {
    ...baseScene,
    sceneryProps: [makePlacement({ instanceId: 'p1', colorLabel: '#F59E0B', tag: 'Швидка зміна' })],
  };

  assert.notEqual(getSceneFingerprint(baseScene), getSceneFingerprint(taggedScene));
});

test('changeLog tracks and reverts colorLabel and tag mutations', () => {
  const prev = makePlacement({ instanceId: 'p1', name: 'Трон' });
  const next = makePlacement({
    instanceId: 'p1',
    name: 'Трон',
    colorLabel: '#8B5CF6',
    tag: 'Акт II',
  });

  const entry = createPlacementChangeLogEntry(prev, next);
  assert.ok(entry !== null);
  assert.equal(entry!.action, 'property');
  assert.equal(entry!.newState.colorLabel, '#8B5CF6');
  assert.equal(entry!.newState.tag, 'Акт II');

  const reverted = revertPlacementWithLog(next, entry!, { p1: [entry!] });
  assert.equal(reverted.changed, true);
  assert.equal(reverted.nextPlacement.colorLabel, undefined);
  assert.equal(reverted.nextPlacement.tag, undefined);
  assert.equal(reverted.nextLogs.p1.length, 2);
  assert.equal(reverted.nextLogs.p1[1].action, 'revert');
});

console.log(`Passed: ${passed}, Failed: ${failed}`);
if (failed > 0) {
  process.exit(1);
}
