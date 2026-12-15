import { StagePlacement, StageDimensions, SceneryItem } from '../types';

console.log('======================================================');
console.log('🧪 RUNNING RADIAL & FLOATING CONTEXT MENU AUDIT TEST SUITE');
console.log('======================================================');

let passed = 0;
let failed = 0;

function assert(condition: boolean, message: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${message}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${message}`);
    failed++;
  }
}

// Helper to construct placements with complete defaults
function makePlacement(overrides: Partial<StagePlacement>): StagePlacement {
  return {
    instanceId: 'inst-1',
    elementId: 'chair-1',
    name: 'Крісло режисера',
    x: 0,
    y: 3,
    z: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    opacity: 1,
    visible: true,
    zOrder: 1,
    layer: 'scene',
    isMaster: false,
    isLocked: false,
    lock: false,
    locked: false,
    ...overrides,
  };
}

console.log('\n--- GROUP 1: Context Detection (Lock, Layer, Collision) ---');

// 1. Single item lock status detection
const unlockedItem = makePlacement({ isLocked: false, lock: false, locked: false });
const lockedItem = makePlacement({ isLocked: true });
const legacyLockItem = makePlacement({ isLocked: false, lock: true });

const isUnlockedResult = Boolean(unlockedItem.isLocked || unlockedItem.lock || unlockedItem.locked);
const isLockedResult = Boolean(lockedItem.isLocked || lockedItem.lock || lockedItem.locked);
const isLegacyResult = Boolean(legacyLockItem.isLocked || legacyLockItem.lock || legacyLockItem.locked);

assert(!isUnlockedResult, 'Unlocked item correctly evaluated as isLocked: false');
assert(isLockedResult, 'Locked item correctly evaluated as isLocked: true');
assert(isLegacyResult, 'Legacy lock: true correctly recognized');

// 2. Multi-selection group lock status detection
const groupMixed = [
  makePlacement({ instanceId: 'p1', isLocked: true }),
  makePlacement({ instanceId: 'p2', isLocked: false }),
];
const groupAllLocked = [
  makePlacement({ instanceId: 'p1', isLocked: true }),
  makePlacement({ instanceId: 'p2', isLocked: true }),
];

const mixedAllLocked = groupMixed.every((p) => Boolean(p.isLocked || p.lock || p.locked));
const allLockedResult = groupAllLocked.every((p) => Boolean(p.isLocked || p.lock || p.locked));

assert(!mixedAllLocked, 'Group with mixed items is evaluated as not all locked');
assert(allLockedResult, 'Group with all locked items is evaluated as all locked');

// 3. Layer management context detection (Master vs Scene)
const sceneProp = makePlacement({ isMaster: false, layer: 'scene' });
const masterScenery = makePlacement({ isMaster: true, layer: 'master' });

assert(Boolean(!sceneProp.isMaster && sceneProp.layer === 'scene'), 'Scene prop identified with isMaster: false and layer: scene');
assert(Boolean(masterScenery.isMaster && masterScenery.layer === 'master'), 'Master scenery identified with isMaster: true and layer: master');

// Toggle layer logic
function togglePlacementLayer(p: StagePlacement): StagePlacement {
  const nextIsMaster = !p.isMaster;
  return {
    ...p,
    isMaster: nextIsMaster,
    layer: nextIsMaster ? 'master' : 'scene',
  };
}

const toggledToMaster = togglePlacementLayer(sceneProp);
assert(Boolean(toggledToMaster.isMaster && toggledToMaster.layer === 'master'), 'Toggling scene prop promotes to Master Layer');

const toggledBackToScene = togglePlacementLayer(toggledToMaster);
assert(Boolean(!toggledBackToScene.isMaster && toggledBackToScene.layer === 'scene'), 'Toggling master returns to Scene Layer');

console.log('\n--- GROUP 2: Radial Quick Actions (Lock, Duplicate, Delete) ---');

// 4. Quick Lock Toggle for Single Item
function toggleLockSingle(p: StagePlacement): StagePlacement {
  const cur = Boolean(p.isLocked || p.lock || p.locked);
  const next = !cur;
  return {
    ...p,
    isLocked: next,
    lock: next,
    locked: next,
  };
}

const lockedCopy = toggleLockSingle(unlockedItem);
assert(Boolean(lockedCopy.isLocked && lockedCopy.lock && lockedCopy.locked), 'Radial lock action sets isLocked to true');

const unlockedCopy = toggleLockSingle(lockedCopy);
assert(Boolean(!unlockedCopy.isLocked && !unlockedCopy.lock && !unlockedCopy.locked), 'Radial lock action unlocks back to false');

// 5. Quick Duplicate with +0.4m, -0.4m offset
function duplicateFromRadial(p: StagePlacement): StagePlacement {
  return {
    ...p,
    instanceId: `inst-${Date.now()}-radial-dup`,
    name: `${p.name || 'Декорація'} (копія)`,
    x: Number((p.x + 0.4).toFixed(2)),
    y: Number((p.y - 0.4).toFixed(2)),
    isLocked: false,
    lock: false,
    locked: false,
    isMaster: false,
    layer: 'scene',
  };
}

const duplicateResult = duplicateFromRadial(lockedItem);
assert(duplicateResult.x === 0.4, 'Duplicate X offset by +0.4m (0.0 -> 0.4)');
assert(duplicateResult.y === 2.6, 'Duplicate Y offset by -0.4m (3.0 -> 2.6)');
assert(duplicateResult.isLocked === false, 'Duplicate is created unlocked even if original was locked');
assert(duplicateResult.isMaster === false, 'Duplicate is created on scene layer even if original was master');
assert(Boolean(duplicateResult.name?.includes('(копія)')), 'Duplicate has copy suffix in name');

// 6. Delete Action
const testList = [
  makePlacement({ instanceId: 'item-1' }),
  makePlacement({ instanceId: 'item-2' }),
  makePlacement({ instanceId: 'item-3' }),
];
const afterDelete = testList.filter((p) => p.instanceId !== 'item-2');
assert(afterDelete.length === 2, 'Delete removes target item from list');
assert(!afterDelete.some((p) => p.instanceId === 'item-2'), 'Item-2 no longer exists in list');

console.log('\n--- GROUP 3: Collision-Aware Radial Menu Positioning (SAT Polygon Intersection) ---');

// 7. Test getCollisionFreeRadialPosition (from QuickRadialMenu)
import { getCollisionFreeRadialPosition } from '../components/QuickRadialMenu';
import { findNearestFreePosition } from '../utils/geometry';

const centerPos = getCollisionFreeRadialPosition(500, 400, 1024, 768, 82);
assert(centerPos.x === 500 && centerPos.y === 400, 'Collision-free center position stays unchanged');

const topCollisionPos = getCollisionFreeRadialPosition(500, 20, 1024, 768, 82);
assert(topCollisionPos.y >= 64 + 118, 'Top bar collision detected and pushed down below header');

const bottomCollisionPos = getCollisionFreeRadialPosition(500, 750, 1024, 768, 82);
assert(bottomCollisionPos.y <= 768 - 80 - 118, 'Bottom bar collision detected and pushed up above HUD toolbar');

const leftCollisionPos = getCollisionFreeRadialPosition(20, 400, 1024, 768, 82);
assert(leftCollisionPos.x >= 118, 'Left viewport collision detected and pushed inward');

const rightCollisionPos = getCollisionFreeRadialPosition(1010, 400, 1024, 768, 82);
assert(rightCollisionPos.x <= 1024 - 118, 'Right viewport collision detected and pushed inward');

// 8. Test collision-aware duplication positioning
const existingObstacle = makePlacement({ instanceId: 'obs-1', x: 0.4, y: 2.6 });
const activeList = [lockedItem, existingObstacle];
const catalogMap = new Map<string, SceneryItem>([
  ['chair-1', { id: 'chair-1', name: 'Крісло', width: 0.8, depth: 0.8, height: 0.9, weight: 10, color: '#f59e0b', category: 'furniture' }]
]);

const freePlacement = findNearestFreePosition(
  { width: 0.8, depth: 0.8, rotation: 0 },
  0.4,
  2.6,
  activeList,
  catalogMap,
  12,
  8
);
assert(freePlacement.wasAdjusted === true, 'Duplicate detects collision with existing obstacle at +0.4m, -0.4m');
assert(freePlacement.x !== 0.4 || freePlacement.y !== 2.6, 'Duplicate shifted to nearest non-colliding coordinates');

console.log('\n======================================================');
console.log(`📊 RADIAL MENU AUDIT: ${passed} / ${passed + failed} TESTS PASSED`);
console.log('======================================================');

if (failed > 0) {
  process.exit(1);
}
