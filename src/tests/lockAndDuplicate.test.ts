import { StagePlacement, StageDimensions, SceneryItem } from '../types';
import {
  isPlacementLocked,
  withNormalizedLock,
  rotatePlacementsGroup,
} from '../utils/geometry';

console.log('======================================================');
console.log('🧪 RUNNING AUDIT: isLocked & Quick Duplication (Items 1 & 2)');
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

// Helper duplicating function matching App.tsx implementation
function duplicatePlacements(
  itemsToDuplicate: StagePlacement[],
  dimensions: StageDimensions,
  offsetX = 0.4,
  offsetY = -0.4
): StagePlacement[] {
  const halfW = dimensions.width / 2;
  const wings = dimensions.wingsWidth || 3;
  const maxDepth = dimensions.depth;
  const apron = dimensions.apronDepth || 1.5;
  const timestamp = Date.now();

  return itemsToDuplicate.map((orig, idx) => {
    let nextX = orig.x + offsetX;
    let nextY = orig.y + offsetY;

    if (nextX > halfW + wings - 0.5) nextX = orig.x - offsetX;
    if (nextY < -apron + 0.3) nextY = orig.y - offsetY;
    if (nextY > maxDepth + 1.0) nextY = orig.y - offsetY;

    return {
      ...orig,
      instanceId: `inst-${timestamp}-${idx}-dup`,
      name: itemsToDuplicate.length === 1 ? `${orig.name || 'Декорація'} (копія)` : orig.name,
      x: Number(nextX.toFixed(2)),
      y: Number(nextY.toFixed(2)),
      isMaster: false,
      layer: 'scene' as const,
      isLocked: false,
      lock: false,
      locked: false,
      sceneOverrides: undefined,
    };
  });
}

// Helper group lock toggle matching App.tsx implementation
function toggleLockPlacements(items: StagePlacement[], targetIds: string[]): StagePlacement[] {
  const targetItems = items.filter((p) => targetIds.includes(p.instanceId));
  const anyUnlocked = targetItems.some((p) => !(p.isLocked || p.lock || p.locked));
  const nextLockState = anyUnlocked;

  return items.map((p) => {
    if (!targetIds.includes(p.instanceId)) return p;
    return {
      ...p,
      isLocked: nextLockState,
      lock: nextLockState,
      locked: nextLockState,
    };
  });
}

const testDimensions: StageDimensions = {
  width: 14,
  depth: 10,
  apronDepth: 1.5,
  wingsWidth: 3,
  rearDepth: 2,
  prosceniumWidth: 10,
  gridStep: 0.5,
  snapToGrid: true,
};

// --- GROUP 1: isLocked Property & Locking/Unlocking ---
console.log('\n--- GROUP 1: isLocked Property & Locking/Unlocking ---');

const item1: StagePlacement = {
  instanceId: 'item-1',
  elementId: 'table-oak',
  name: 'Дубовий стіл',
  x: 0,
  y: 3,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
  isLocked: false,
};

assert(item1.isLocked === false, 'Initial placement has isLocked: false');

// Lock single item
const lockedItems = toggleLockPlacements([item1], ['item-1']);
assert(lockedItems[0].isLocked === true, 'Toggling unlocked item sets isLocked: true');
assert(lockedItems[0].lock === true, 'Backward compatible lock alias is true');
assert(lockedItems[0].locked === true, 'Backward compatible locked alias is true');

// Unlock single item
const unlockedAgain = toggleLockPlacements(lockedItems, ['item-1']);
assert(unlockedAgain[0].isLocked === false, 'Toggling locked item sets isLocked: false');
assert(unlockedAgain[0].lock === false, 'Backward compatible lock alias is false');

// Multi-item group locking
const item2: StagePlacement = {
  instanceId: 'item-2',
  elementId: 'chair-oak',
  name: 'Крісло',
  x: 1.5,
  y: 3,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 2,
  isLocked: true, // 1 is locked, item 1 is unlocked
};

const mixedItems = [item1, item2];
// Toggling mixed items should lock ALL items
const allLocked = toggleLockPlacements(mixedItems, ['item-1', 'item-2']);
assert(allLocked[0].isLocked === true && allLocked[1].isLocked === true, 'Toggling mixed items locks all items in group');

// Toggling when all are locked should unlock ALL items
const allUnlocked = toggleLockPlacements(allLocked, ['item-1', 'item-2']);
assert(allUnlocked[0].isLocked === false && allUnlocked[1].isLocked === false, 'Toggling all-locked items unlocks all items in group');

// --- GROUP 2: Quick Duplication with Offset (+0.4m, -0.4m) ---
console.log('\n--- GROUP 2: Quick Duplication with Offset ---');

// Duplicate single item
const duplicates = duplicatePlacements([item1], testDimensions);
assert(duplicates.length === 1, 'Duplicates single item to 1 new placement');
assert(duplicates[0].instanceId !== item1.instanceId, 'Generates new unique instanceId');
assert(duplicates[0].x === 0.4, 'Single duplicate X is offset by +0.4m (0.0 -> 0.4)');
assert(duplicates[0].y === 2.6, 'Single duplicate Y is offset by -0.4m (3.0 -> 2.6)');
assert(duplicates[0].name === 'Дубовий стіл (копія)', 'Appends (копія) to single duplicate name');
assert(duplicates[0].isLocked === false, 'Duplicate is created unlocked even if original was locked');
assert(duplicates[0].layer === 'scene', 'Duplicate is placed on scene layer');
assert(duplicates[0].isMaster === false, 'Duplicate is not a master placement');

// Duplicate locked item
const duplicatesOfLocked = duplicatePlacements([item2], testDimensions);
assert(duplicatesOfLocked[0].isLocked === false, 'Duplicating locked item results in unlocked copy');

// Duplicate group of items
const originalDistX = item2.x - item1.x; // 1.5m
const groupDuplicates = duplicatePlacements([item1, item2], testDimensions);
assert(groupDuplicates.length === 2, 'Duplicates multiple items into 2 new placements');
const newDistX = groupDuplicates[1].x - groupDuplicates[0].x;
assert(Math.abs(newDistX - originalDistX) < 0.001, 'Group duplication strictly preserves relative layout distance between items');
assert(groupDuplicates[0].x === 0.4 && groupDuplicates[1].x === 1.9, 'Both group items shifted by exact +0.4m offset on X');
assert(groupDuplicates[0].y === 2.6 && groupDuplicates[1].y === 2.6, 'Both group items shifted by exact -0.4m offset on Y');

// Boundary clamping check
const nearEdgeItem: StagePlacement = {
  ...item1,
  instanceId: 'edge-item',
  x: 9.8, // right boundary is 7 + 3 = 10m
  y: -1.3, // apron depth is 1.5m, lower bound is -1.5m
};
const clampedDups = duplicatePlacements([nearEdgeItem], testDimensions);
assert(clampedDups[0].x <= 10, 'Clamps duplicate X within stage wings boundary');
assert(clampedDups[0].y >= -1.5, 'Clamps duplicate Y within apron boundary');

// --- GROUP 3: Canonical Lock Unification (isLocked / lock / locked) ---
console.log('\n--- GROUP 3: Canonical Lock Unification & Rotation Guard ---');

const onlyIsLocked: StagePlacement = { ...item1, instanceId: 'lock-primary', isLocked: true };
const onlyLegacyLock: StagePlacement = { ...item1, instanceId: 'lock-legacy', isLocked: false, lock: true };
const onlyLegacyLocked: StagePlacement = { ...item1, instanceId: 'lock-legacy-2', isLocked: false, locked: true };

assert(isPlacementLocked(onlyIsLocked) === true, 'isPlacementLocked detects isLocked: true even when legacy flags absent');
assert(isPlacementLocked(onlyLegacyLock) === true, 'isPlacementLocked detects legacy lock: true');
assert(isPlacementLocked(onlyLegacyLocked) === true, 'isPlacementLocked detects legacy locked: true');
assert(isPlacementLocked(item1) === false, 'isPlacementLocked returns false when unlocked');

const normalizedLock = withNormalizedLock(onlyIsLocked);
assert(
  normalizedLock.isLocked === true && normalizedLock.lock === true && normalizedLock.locked === true,
  'withNormalizedLock synchronizes all three lock aliases'
);

const mockCatalog = new Map<string, SceneryItem>([
  [
    'table-oak',
    {
      id: 'table-oak',
      name: 'Стіл',
      category: 'furniture',
      width: 2,
      depth: 1,
      height: 0.8,
      weight: 15,
      color: '#B68453',
      shape: 'rectangle',
    },
  ],
]);

const rotatedWithLocked = rotatePlacementsGroup(
  [onlyIsLocked, { ...item2, instanceId: 'unlocked-item', isLocked: false }],
  ['lock-primary', 'unlocked-item'],
  90,
  mockCatalog
);
const lockedAfterRotate = rotatedWithLocked.find((p) => p.instanceId === 'lock-primary');
const unlockedAfterRotate = rotatedWithLocked.find((p) => p.instanceId === 'unlocked-item');
assert(lockedAfterRotate?.rotation === 0 && lockedAfterRotate?.x === 0, 'rotatePlacementsGroup refuses to rotate item with only isLocked: true');
assert(unlockedAfterRotate?.rotation === 90, 'rotatePlacementsGroup rotates unlocked sibling item in selection');

console.log('======================================================');
console.log(`📊 RESULTS: ${passed} / ${passed + failed} TESTS PASSED`);
console.log('======================================================');

if (failed > 0) {
  process.exit(1);
}
