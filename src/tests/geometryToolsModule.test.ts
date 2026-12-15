import test from 'node:test';
import assert from 'node:assert/strict';
import { 
  alignPlacementsGroup, 
  distributePlacementsGroup, 
  AlignmentType,
  DistributionType
} from '../utils/geometry';
import { StagePlacement, SceneryItem } from '../types';

function createPlacement(overrides: Partial<StagePlacement>): StagePlacement {
  return {
    instanceId: 'p-' + Math.random().toString(36).substring(2, 6),
    elementId: 'box',
    x: 0,
    y: 0,
    rotation: 0,
    scaleX: 1,
    scaleY: 1,
    z: 0,
    opacity: 1,
    visible: true,
    zOrder: 1,
    isLocked: false,
    ...overrides,
  };
}

test('Geometry Tools Module - 1. Align Left aligns multi-selected objects to leftmost group boundary', () => {
  const p1 = createPlacement({ instanceId: 'item-1', x: -1.0, y: 2.0, customWidth: 1.0, customDepth: 1.0 }); // left edge = -1.5
  const p2 = createPlacement({ instanceId: 'item-2', x: 3.0, y: 4.0, customWidth: 2.0, customDepth: 1.0 });  // left edge = 2.0
  const placements = [p1, p2];

  const result = alignPlacementsGroup(placements, ['item-1', 'item-2'], 'left');
  
  // Leftmost edge is -1.5
  // item-1 center x = -1.5 + 0.5 = -1.0
  // item-2 center x = -1.5 + 1.0 = -0.5
  assert.equal(result[0].x, -1.0);
  assert.equal(result[1].x, -0.5);
  // Y coordinates remain unchanged
  assert.equal(result[0].y, 2.0);
  assert.equal(result[1].y, 4.0);
});

test('Geometry Tools Module - 2. Align Center-H centers objects horizontally along group midpoint', () => {
  const p1 = createPlacement({ instanceId: 'item-1', x: -3.0, y: 1.0, customWidth: 2.0, customDepth: 1.0 }); // left -4, right -2
  const p2 = createPlacement({ instanceId: 'item-2', x: 5.0, y: 1.0, customWidth: 2.0, customDepth: 1.0 });  // left 4, right 6
  const placements = [p1, p2];

  // Group span: minLeft = -4.0, maxRight = 6.0 => midpoint = (-4 + 6) / 2 = 1.0
  const result = alignPlacementsGroup(placements, ['item-1', 'item-2'], 'center-h');

  assert.equal(result[0].x, 1.0);
  assert.equal(result[1].x, 1.0);
});

test('Geometry Tools Module - 3. Align Right aligns multi-selected objects to rightmost group boundary', () => {
  const p1 = createPlacement({ instanceId: 'item-1', x: -1.0, y: 0.0, customWidth: 1.0, customDepth: 1.0 }); // right edge = -0.5
  const p2 = createPlacement({ instanceId: 'item-2', x: 4.0, y: 2.0, customWidth: 2.0, customDepth: 1.0 });  // right edge = 5.0
  const placements = [p1, p2];

  // Rightmost edge = 5.0
  // item-1: x = 5.0 - 0.5 = 4.5
  // item-2: x = 5.0 - 1.0 = 4.0
  const result = alignPlacementsGroup(placements, ['item-1', 'item-2'], 'right');

  assert.equal(result[0].x, 4.5);
  assert.equal(result[1].x, 4.0);
});

test('Geometry Tools Module - 4. Align Top aligns multi-selected objects upstage to maximum depth', () => {
  const p1 = createPlacement({ instanceId: 'item-1', x: 0.0, y: 2.0, customWidth: 1.0, customDepth: 1.0 }); // top edge = 2.5
  const p2 = createPlacement({ instanceId: 'item-2', x: 2.0, y: 6.0, customWidth: 1.0, customDepth: 2.0 }); // top edge = 7.0
  const placements = [p1, p2];

  // Upstage max depth = 7.0
  // item-1: y = 7.0 - 0.5 = 6.5
  // item-2: y = 7.0 - 1.0 = 6.0
  const result = alignPlacementsGroup(placements, ['item-1', 'item-2'], 'top');

  assert.equal(result[0].y, 6.5);
  assert.equal(result[1].y, 6.0);
  // X coordinates untouched
  assert.equal(result[0].x, 0.0);
  assert.equal(result[1].x, 2.0);
});

test('Geometry Tools Module - 5. Align Center-V aligns objects vertically along depth center axis', () => {
  const p1 = createPlacement({ instanceId: 'item-1', x: 0.0, y: 0.0, customWidth: 1.0, customDepth: 2.0 });  // bottom -1, top 1
  const p2 = createPlacement({ instanceId: 'item-2', x: 0.0, y: 8.0, customWidth: 1.0, customDepth: 2.0 });  // bottom 7, top 9
  const placements = [p1, p2];

  // Group vertical bounds: minBottom = -1.0, maxTop = 9.0 => Center Y = (-1 + 9) / 2 = 4.0
  const result = alignPlacementsGroup(placements, ['item-1', 'item-2'], 'center-v');

  assert.equal(result[0].y, 4.0);
  assert.equal(result[1].y, 4.0);
});

test('Geometry Tools Module - 6. Align Bottom aligns multi-selected objects downstage to minimum depth', () => {
  const p1 = createPlacement({ instanceId: 'item-1', x: 1.0, y: -0.5, customWidth: 1.0, customDepth: 1.0 }); // bottom edge = -1.0
  const p2 = createPlacement({ instanceId: 'item-2', x: 3.0, y: 3.0, customWidth: 1.0, customDepth: 2.0 });  // bottom edge = 2.0
  const placements = [p1, p2];

  // Downstage min depth = -1.0
  // item-1: y = -1.0 + 0.5 = -0.5
  // item-2: y = -1.0 + 1.0 = 0.0
  const result = alignPlacementsGroup(placements, ['item-1', 'item-2'], 'bottom');

  assert.equal(result[0].y, -0.5);
  assert.equal(result[1].y, 0.0);
});

test('Geometry Tools Module - 7. Distribute Horizontally creates equidistant gaps between 3+ objects on X axis', () => {
  const p1 = createPlacement({ instanceId: 'p1', x: 0.0, y: 2.0, customWidth: 1.0, customDepth: 1.0 });
  const p2 = createPlacement({ instanceId: 'p2', x: 1.0, y: 2.0, customWidth: 1.0, customDepth: 1.0 });
  const p3 = createPlacement({ instanceId: 'p3', x: 6.0, y: 2.0, customWidth: 1.0, customDepth: 1.0 });
  const placements = [p1, p2, p3];

  // p1 left = -0.5, p3 right = 6.5 => total span = 7.0m
  // totalWidths = 3.0m => totalGap = 4.0m => gap between 2 intervals = 2.0m
  // p1 center: 0.0
  // p2 center: 0.5 + 2.0 + 0.5 = 3.0
  // p3 center: 6.0
  const result = distributePlacementsGroup(placements, ['p1', 'p2', 'p3'], 'horizontal');

  assert.equal(result[0].x, 0.0);
  assert.equal(result[1].x, 3.0);
  assert.equal(result[2].x, 6.0);
});

test('Geometry Tools Module - 8. Distribute Vertically creates equidistant gaps between 3+ objects on Y axis', () => {
  const p1 = createPlacement({ instanceId: 'p1', x: 0.0, y: 1.0, customWidth: 1.0, customDepth: 1.0 });
  const p2 = createPlacement({ instanceId: 'p2', x: 0.0, y: 2.0, customWidth: 1.0, customDepth: 1.0 });
  const p3 = createPlacement({ instanceId: 'p3', x: 0.0, y: 9.0, customWidth: 1.0, customDepth: 1.0 });
  const placements = [p1, p2, p3];

  // p1 bottom = 0.5, p3 top = 9.5 => total span = 9.0m
  // totalDepths = 3.0m => totalGap = 6.0m => gap between 2 intervals = 3.0m
  // p1 center: 1.0
  // p2 center: 1.5 + 3.0 + 0.5 = 5.0
  // p3 center: 9.0
  const result = distributePlacementsGroup(placements, ['p1', 'p2', 'p3'], 'vertical');

  assert.equal(result[0].y, 1.0);
  assert.equal(result[1].y, 5.0);
  assert.equal(result[2].y, 9.0);
});

test('Geometry Tools Module - Locked items (isLocked) serve as fixed anchors and are never moved', () => {
  const pLocked = createPlacement({ instanceId: 'locked-chair', x: -4.0, y: 2.0, isLocked: true, customWidth: 1.0, customDepth: 1.0 });
  const pFree = createPlacement({ instanceId: 'free-chair', x: 2.0, y: 2.0, isLocked: false, customWidth: 1.0, customDepth: 1.0 });
  const placements = [pLocked, pFree];

  const aligned = alignPlacementsGroup(placements, ['locked-chair', 'free-chair'], 'left');

  // Locked item position is strictly immutable
  assert.equal(aligned[0].x, -4.0);
  assert.equal(aligned[0].y, 2.0);
  // Free item is aligned relative to the group envelope anchored by the locked item
  assert.equal(aligned[1].x, -4.0);
});
