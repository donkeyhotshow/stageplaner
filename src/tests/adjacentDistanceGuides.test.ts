/**
 * StageCraft Pro — Adjacent Object Distance Guides Test Suite
 * Validates edge-to-edge distance indicators computed during scenery dragging.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { SceneryItem, StagePlacement } from '../types';
import { computeAdjacentDistanceGuides, getScaledPlacementAABB } from '../utils/geometry';

const catalogItems: SceneryItem[] = [
  {
    id: 'sc-table',
    name: 'Стіл',
    category: 'furniture',
    width: 2.0,
    depth: 1.0,
    height: 0.75,
    weight: 25,
    color: '#8B5A2B',
  },
  {
    id: 'sc-chair',
    name: 'Стілець',
    category: 'furniture',
    width: 0.6,
    depth: 0.6,
    height: 0.85,
    weight: 6,
    color: '#6B4423',
  },
  {
    id: 'sc-wall',
    name: 'Стіна',
    category: 'scenery',
    width: 4.0,
    depth: 0.4,
    height: 3.0,
    weight: 45,
    color: '#9CA3AF',
  },
];

const catalogMap = new Map<string, SceneryItem>(catalogItems.map((c) => [c.id, c]));

const makePlacement = (overrides: Partial<StagePlacement> = {}): StagePlacement => ({
  instanceId: 'inst-1',
  elementId: 'sc-table',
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
});

test('Adjacent Distance: computes exact cardinal gaps (left, right, upstage, downstage)', () => {
  // Active table at (0, 3): width=2 (x: -1..1), depth=1 (y: 2.5..3.5)
  const active = makePlacement({ instanceId: 'active', elementId: 'sc-table', x: 0, y: 3 });
  // Left chair at (-2.3, 3): width=0.6 (x: -2.6..-2.0) -> gap left = -1 - (-2.0) = 1.00m
  const leftChair = makePlacement({ instanceId: 'left', elementId: 'sc-chair', x: -2.3, y: 3 });
  // Right chair at (2.8, 3): width=0.6 (x: 2.5..3.1) -> gap right = 2.5 - 1 = 1.50m
  const rightChair = makePlacement({ instanceId: 'right', elementId: 'sc-chair', x: 2.8, y: 3 });
  // Upstage wall at (0, 5.2): depth=0.4 (y: 5.0..5.4) -> gap upstage = 5.0 - 3.5 = 1.50m
  const upWall = makePlacement({ instanceId: 'up', elementId: 'sc-wall', x: 0, y: 5.2 });
  // Downstage chair at (0, 1.2): depth=0.6 (y: 0.9..1.5) -> gap downstage = 2.5 - 1.5 = 1.00m
  const downChair = makePlacement({ instanceId: 'down', elementId: 'sc-chair', x: 0, y: 1.2 });

  const guides = computeAdjacentDistanceGuides(
    active,
    [active, leftChair, rightChair, upWall, downChair],
    catalogMap
  );

  assert.equal(guides.length, 4);
  const byDir = Object.fromEntries(guides.map((g) => [g.direction, g]));

  assert.equal(byDir.left.distance, 1.0);
  assert.equal(byDir.left.label, '1.00 м');
  assert.equal(byDir.left.targetId, 'left');

  assert.equal(byDir.right.distance, 1.5);
  assert.equal(byDir.right.label, '1.50 м');
  assert.equal(byDir.right.targetId, 'right');

  assert.equal(byDir.upstage.distance, 1.5);
  assert.equal(byDir.upstage.label, '1.50 м');
  assert.equal(byDir.upstage.targetId, 'up');

  assert.equal(byDir.downstage.distance, 1.0);
  assert.equal(byDir.downstage.label, '1.00 м');
  assert.equal(byDir.downstage.targetId, 'down');
});

test('Adjacent Distance: picks the nearest neighbor when multiple objects exist in the same direction', () => {
  const active = makePlacement({ instanceId: 'active', elementId: 'sc-chair', x: 0, y: 2 }); // x: -0.3..0.3
  const nearRight = makePlacement({ instanceId: 'near-r', elementId: 'sc-chair', x: 1.3, y: 2 }); // x: 1.0..1.6 -> gap 0.70m
  const farRight = makePlacement({ instanceId: 'far-r', elementId: 'sc-chair', x: 4.3, y: 2 }); // x: 4.0..4.6 -> gap 3.70m

  const guides = computeAdjacentDistanceGuides(active, [active, farRight, nearRight], catalogMap);
  assert.equal(guides.length, 1);
  assert.equal(guides[0].targetId, 'near-r');
  assert.equal(guides[0].distance, 0.7);
});

test('Adjacent Distance: respects scaleX, scaleY, and 90deg rotation', () => {
  // Table raw: 2x1. With scaleX=1.5, scaleY=2.0 -> 3x2. Rotated 90° -> AABB w=2, d=3 (hw=1, hd=1.5)
  const scaledRotated = makePlacement({
    instanceId: 'sr',
    elementId: 'sc-table',
    x: 0,
    y: 3,
    scaleX: 1.5,
    scaleY: 2.0,
    rotation: 90,
  });
  const box = getScaledPlacementAABB(scaledRotated, catalogMap);
  assert.ok(Math.abs(box.w - 2.0) < 0.001);
  assert.ok(Math.abs(box.d - 3.0) < 0.001);

  // Chair at x=1.8, y=3 (x: 1.5..2.1) -> gap right = 1.5 - 1.0 = 0.50m
  const chair = makePlacement({ instanceId: 'c', elementId: 'sc-chair', x: 1.8, y: 3 });
  const guides = computeAdjacentDistanceGuides(scaledRotated, [scaledRotated, chair], catalogMap);

  assert.equal(guides.length, 1);
  assert.equal(guides[0].direction, 'right');
  assert.equal(guides[0].distance, 0.5);
});

test('Adjacent Distance: ignores hidden items and group-dragged items', () => {
  const activeA = makePlacement({ instanceId: 'a', elementId: 'sc-chair', x: 0, y: 2 });
  const activeB = makePlacement({ instanceId: 'b', elementId: 'sc-chair', x: 1.0, y: 2 }); // Moving together with a
  const hiddenRight = makePlacement({ instanceId: 'hidden', elementId: 'sc-chair', x: 2.0, y: 2, visible: false });
  const visibleRight = makePlacement({ instanceId: 'vis', elementId: 'sc-chair', x: 3.3, y: 2, visible: true }); // x: 3.0..3.6

  // Collective AABB of [activeA, activeB] spans x: -0.3..1.3. Gap to visibleRight (minX=3.0) = 1.70m
  const guides = computeAdjacentDistanceGuides([activeA, activeB], [activeA, activeB, hiddenRight, visibleRight], catalogMap, {
    groupIds: ['a', 'b'],
  });

  assert.equal(guides.length, 1);
  assert.equal(guides[0].targetId, 'vis');
  assert.equal(guides[0].distance, 1.7);
});

test('Adjacent Distance: provides diagonal fallback orthogonal distances when no cardinal corridor overlaps', () => {
  const active = makePlacement({ instanceId: 'a', elementId: 'sc-chair', x: 0, y: 1 }); // x: -0.3..0.3, y: 0.7..1.3
  const diag = makePlacement({ instanceId: 'd', elementId: 'sc-chair', x: 2.3, y: 3.3 }); // x: 2.0..2.6, y: 3.0..3.6

  const guides = computeAdjacentDistanceGuides(active, [active, diag], catalogMap);
  assert.equal(guides.length, 2);
  const byAxis = Object.fromEntries(guides.map((g) => [g.axis, g]));

  // X gap: 2.0 - 0.3 = 1.70m; Y gap: 3.0 - 1.3 = 1.70m
  assert.equal(byAxis.x.distance, 1.7);
  assert.equal(byAxis.x.isFallbackDiagonal, true);
  assert.ok(byAxis.x.witnessLine);

  assert.equal(byAxis.y.distance, 1.7);
  assert.equal(byAxis.y.isFallbackDiagonal, true);
  assert.ok(byAxis.y.witnessLine);
});

test('Adjacent Distance: detects flush edge contact (0.00 m) and omits overlapping negative gaps', () => {
  const active = makePlacement({ instanceId: 'a', elementId: 'sc-chair', x: 0, y: 2 }); // x: -0.3..0.3
  const flushRight = makePlacement({ instanceId: 'f', elementId: 'sc-chair', x: 0.6, y: 2 }); // x: 0.3..0.9 (touching!)
  const overlappingLeft = makePlacement({ instanceId: 'ov', elementId: 'sc-chair', x: -0.2, y: 2 }); // overlaps

  const guides = computeAdjacentDistanceGuides(active, [active, flushRight, overlappingLeft], catalogMap);
  assert.equal(guides.length, 1);
  assert.equal(guides[0].targetId, 'f');
  assert.equal(guides[0].distance, 0);
  assert.equal(guides[0].isFlush, true);
  assert.equal(guides[0].label, '0.00 м');
});
