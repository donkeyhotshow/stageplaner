import test from 'node:test';
import assert from 'node:assert/strict';
import { 
  alignPlacementsGroup, 
  distributePlacementsGroup, 
  getPlacementAABB 
} from '../utils/geometry';
import { StagePlacement, SceneryItem } from '../types';

function makeP(overrides: Partial<StagePlacement>): StagePlacement {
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
    ...overrides,
  };
}

test('Group Alignment - AABB bounding takes rotation into account', () => {
  const catalog = new Map<string, SceneryItem>([
    ['bench', { id: 'bench', name: 'Лава', category: 'furniture', width: 2.0, depth: 0.5, height: 0.5, color: '#333', weight: 20 }]
  ]);

  const pUnrotated = makeP({
    instanceId: 'p1',
    elementId: 'bench',
    x: 0,
    y: 0,
    rotation: 0,
  });

  const aabb0 = getPlacementAABB(pUnrotated, catalog);
  assert.equal(aabb0.w, 2.0);
  assert.equal(aabb0.d, 0.5);

  const pRotated90 = makeP({
    instanceId: 'p2',
    elementId: 'bench',
    x: 0,
    y: 0,
    rotation: 90,
  });

  const aabb90 = getPlacementAABB(pRotated90, catalog);
  // At 90 deg, width and depth swap
  assert.equal(Math.round(aabb90.w * 10) / 10, 0.5);
  assert.equal(Math.round(aabb90.d * 10) / 10, 2.0);
});

test('alignPlacementsGroup - aligns items to the left boundary of the group', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'chair-1', elementId: 'chair', x: -2.0, y: 1.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }),
    makeP({ instanceId: 'chair-2', elementId: 'chair', x: 2.0, y: 3.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }),
  ];

  // Group left edge = min(x - hw) = min(-2 - 0.5, 2 - 0.5) = -2.5
  const aligned = alignPlacementsGroup(placements, ['chair-1', 'chair-2'], 'left');
  
  // Both items should now have their left edge at -2.5, so center x = -2.5 + 0.5 = -2.0
  assert.equal(aligned[0].x, -2.0);
  assert.equal(aligned[1].x, -2.0);
  // Y coordinates should remain untouched
  assert.equal(aligned[0].y, 1.0);
  assert.equal(aligned[1].y, 3.0);
});

test('alignPlacementsGroup - aligns items to common horizontal center (center-h)', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'a', elementId: 'box', x: -4.0, y: 0.0, rotation: 0, customWidth: 2.0, customDepth: 1.0 }), // left edge -5, right edge -3
    makeP({ instanceId: 'b', elementId: 'box', x: 2.0, y: 2.0, rotation: 0, customWidth: 2.0, customDepth: 1.0 }), // left edge 1, right edge 3
  ];

  // minLeft = -5.0, maxRight = 3.0 => group Center = (-5 + 3)/2 = -1.0
  const aligned = alignPlacementsGroup(placements, ['a', 'b'], 'center-h');

  assert.equal(aligned[0].x, -1.0);
  assert.equal(aligned[1].x, -1.0);
});

test('alignPlacementsGroup - aligns items to the right boundary of the group', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'a', elementId: 'box', x: -1.0, y: 0.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }),
    makeP({ instanceId: 'b', elementId: 'box', x: 3.0, y: 1.0, rotation: 0, customWidth: 2.0, customDepth: 1.0 }), // right edge = 3 + 1 = 4.0
  ];

  const aligned = alignPlacementsGroup(placements, ['a', 'b'], 'right');

  // Group right = 4.0
  // Item a: center x = 4.0 - 0.5 = 3.5
  // Item b: center x = 4.0 - 1.0 = 3.0
  assert.equal(aligned[0].x, 3.5);
  assert.equal(aligned[1].x, 3.0);
});

test('alignPlacementsGroup - aligns items upstage (top / back wall)', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'a', elementId: 'box', x: 0.0, y: 1.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }), // top edge 1.5
    makeP({ instanceId: 'b', elementId: 'box', x: 2.0, y: 5.0, rotation: 0, customWidth: 1.0, customDepth: 2.0 }), // top edge 5 + 1 = 6.0
  ];

  const aligned = alignPlacementsGroup(placements, ['a', 'b'], 'top');

  // Group top = 6.0
  // Item a: y = 6.0 - 0.5 = 5.5
  // Item b: y = 6.0 - 1.0 = 5.0
  assert.equal(aligned[0].y, 5.5);
  assert.equal(aligned[1].y, 5.0);
  assert.equal(aligned[0].x, 0.0);
  assert.equal(aligned[1].x, 2.0);
});

test('alignPlacementsGroup - aligns items downstage (bottom / ramp / apron)', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'a', elementId: 'box', x: 0.0, y: 0.0, rotation: 0, customWidth: 1.0, customDepth: 2.0 }), // bottom edge = 0 - 1 = -1.0
    makeP({ instanceId: 'b', elementId: 'box', x: 2.0, y: 4.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }), // bottom edge = 4 - 0.5 = 3.5
  ];

  const aligned = alignPlacementsGroup(placements, ['a', 'b'], 'bottom');

  // Group bottom = -1.0
  // Item a: y = -1.0 + 1.0 = 0.0
  // Item b: y = -1.0 + 0.5 = -0.5
  assert.equal(aligned[0].y, 0.0);
  assert.equal(aligned[1].y, -0.5);
});

test('alignPlacementsGroup - respects isLocked: locked objects are never moved', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'locked-anchor', elementId: 'pillar', x: -3.0, y: 2.0, rotation: 0, isLocked: true, customWidth: 1.0, customDepth: 1.0 }),
    makeP({ instanceId: 'free-item', elementId: 'chair', x: 2.0, y: 2.0, rotation: 0, isLocked: false, customWidth: 1.0, customDepth: 1.0 }),
  ];

  // Group left edge = -3.5 (from the locked anchor)
  const aligned = alignPlacementsGroup(placements, ['locked-anchor', 'free-item'], 'left');

  // Locked item position unchanged
  assert.equal(aligned[0].x, -3.0);
  assert.equal(aligned[0].y, 2.0);

  // Free item aligned to left edge (-3.5 + 0.5 = -3.0)
  assert.equal(aligned[1].x, -3.0);
});

test('distributePlacementsGroup - distributes 3+ items with equal horizontal gaps', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'c1', elementId: 'chair', x: 0.0, y: 1.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }),
    makeP({ instanceId: 'c2', elementId: 'chair', x: 1.0, y: 1.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }),
    makeP({ instanceId: 'c3', elementId: 'chair', x: 8.0, y: 1.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }),
  ];

  // c1 left = -0.5, c3 right = 8.5 => totalSpan = 9.0
  // totalWidths = 3.0 => totalGap = 6.0 => gap between 2 intervals = 3.0m
  // c1 center: 0.0 (left: -0.5, right: 0.5)
  // c2 center: 0.5 + 3.0 + 0.5 = 4.0
  // c3 center: 8.0
  const distributed = distributePlacementsGroup(placements, ['c1', 'c2', 'c3'], 'horizontal');

  assert.equal(distributed[0].x, 0.0);
  assert.equal(distributed[1].x, 4.0);
  assert.equal(distributed[2].x, 8.0);
});

test('distributePlacementsGroup - distributes 3+ items with equal vertical depth gaps', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'p1', elementId: 'box', x: 0.0, y: 0.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }),
    makeP({ instanceId: 'p2', elementId: 'box', x: 0.0, y: 2.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }),
    makeP({ instanceId: 'p3', elementId: 'box', x: 0.0, y: 10.0, rotation: 0, customWidth: 1.0, customDepth: 1.0 }),
  ];

  // p1 bottom = -0.5, p3 top = 10.5 => span = 11.0m
  // totalDepths = 3.0m => totalGap = 8.0m => gap = 4.0m
  // p2 center: 0.5 + 4.0 + 0.5 = 5.0m
  const distributed = distributePlacementsGroup(placements, ['p1', 'p2', 'p3'], 'vertical');

  assert.equal(distributed[0].y, 0.0);
  assert.equal(distributed[1].y, 5.0);
  assert.equal(distributed[2].y, 10.0);
});

test('distributePlacementsGroup - handles tight/overlapping items via pitch step', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'o1', elementId: 'box', x: 0.0, y: 0.0, rotation: 0, customWidth: 3.0, customDepth: 1.0 }),
    makeP({ instanceId: 'o2', elementId: 'box', x: 1.0, y: 0.0, rotation: 0, customWidth: 3.0, customDepth: 1.0 }),
    makeP({ instanceId: 'o3', elementId: 'box', x: 2.0, y: 0.0, rotation: 0, customWidth: 3.0, customDepth: 1.0 }),
  ];

  // Total span = 2 + 1.5 - (-1.5) = 5.0m, but 3 items of 3m = 9m => totalGap < 0 (overlapping)
  // Pitch distribution: start = 0.0, end = 2.0 => middle = 1.0
  const distributed = distributePlacementsGroup(placements, ['o1', 'o2', 'o3'], 'horizontal');

  assert.equal(distributed[0].x, 0.0);
  assert.equal(distributed[1].x, 1.0);
  assert.equal(distributed[2].x, 2.0);
});

test('distributePlacementsGroup - does nothing if fewer than 3 items selected', () => {
  const placements: StagePlacement[] = [
    makeP({ instanceId: 'a', elementId: 'chair', x: 0, y: 0, rotation: 0 }),
    makeP({ instanceId: 'b', elementId: 'chair', x: 2, y: 0, rotation: 0 }),
  ];

  const res = distributePlacementsGroup(placements, ['a', 'b'], 'horizontal');
  assert.deepEqual(res, placements);
});
