import assert from 'node:assert/strict';
import { SceneryItem, StagePlacement } from '../types';
import {
  getGroupBoundingBox,
  createGroupItemSnapshots,
  computeGroupRotationUpdates,
  computeGroupResizeUpdates,
} from '../utils/geometry';

const catalog: SceneryItem[] = [
  {
    id: 'box-2x1',
    name: 'Платформа 2×1',
    category: 'scenery',
    width: 2,
    depth: 1,
    height: 0.5,
    weight: 30,
    color: '#888',
  },
  {
    id: 'pillar-1x1',
    name: 'Колона 1×1',
    category: 'furniture',
    width: 1,
    depth: 1,
    height: 2,
    weight: 15,
    color: '#aaa',
  },
];

const catalogMap = new Map(catalog.map((c) => [c.id, c]));

const makePlacement = (overrides: Partial<StagePlacement> = {}): StagePlacement => ({
  instanceId: 'inst-1',
  elementId: 'box-2x1',
  x: 0,
  y: 2,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  zOrder: 1,
  visible: true,
  ...overrides,
});

function runTests() {
  // 1. Group bounding box accounts for scaleX/scaleY, customWidth/Depth, and rotation
  {
    const a = makePlacement({ instanceId: 'a', elementId: 'box-2x1', x: -1, y: 2, scaleX: 1, scaleY: 1, rotation: 0 });
    // box-2x1 is width=2, depth=1 -> x in [-2, 0], y in [1.5, 2.5]
    const b = makePlacement({ instanceId: 'b', elementId: 'pillar-1x1', x: 2, y: 4, scaleX: 1, scaleY: 2, rotation: 90 });
    // pillar-1x1 scaled to (1, 2) rotated 90 deg -> AABB width=2, depth=1 -> x in [1, 3], y in [3.5, 4.5]
    const box = getGroupBoundingBox([a, b], catalogMap);
    assert(box !== null, 'Bounding box should exist');
    assert.equal(box.minX, -2);
    assert.equal(box.maxX, 3);
    assert.equal(box.minY, 1.5);
    assert.equal(box.maxY, 4.5);
    assert.equal(box.width, 5);
    assert.equal(box.depth, 3);
    assert.equal(box.centerX, 0.5);
    assert.equal(box.centerY, 3);
  }

  // 2. Continuous rigid rotation around group center + locked item preservation
  {
    const a = makePlacement({ instanceId: 'a', elementId: 'pillar-1x1', x: -2, y: 3, rotation: 0 });
    const b = makePlacement({ instanceId: 'b', elementId: 'pillar-1x1', x: 2, y: 3, rotation: 45 });
    const locked = makePlacement({ instanceId: 'c', elementId: 'pillar-1x1', x: 0, y: 5, rotation: 0, isLocked: true });

    const snapshots = createGroupItemSnapshots([a, b, locked]);
    // Rotate +90° clockwise around (0, 3):
    // a: (-2, 3) -> dx=-2, dy=0 -> rotatedDx=0, rotatedDy=+2 -> (0, 5), rot=90
    // b: (+2, 3) -> dx=+2, dy=0 -> rotatedDx=0, rotatedDy=-2 -> (0, 1), rot=135
    const updates = computeGroupRotationUpdates(snapshots, { x: 0, y: 3 }, 90);
    assert.deepEqual(updates['a'], { x: 0, y: 5, rotation: 90 });
    assert.deepEqual(updates['b'], { x: 0, y: 1, rotation: 135 });
    assert.equal(updates['c'], undefined, 'Locked item must not be rotated');
  }

  // 3. Corner resize scales uniformly around opposite anchor corner
  {
    const a = makePlacement({ instanceId: 'a', elementId: 'pillar-1x1', x: 0.5, y: 0.5, scaleX: 1, scaleY: 1 });
    const b = makePlacement({ instanceId: 'b', elementId: 'pillar-1x1', x: 1.5, y: 1.5, scaleX: 1, scaleY: 1 });
    // Bounds: minX=0, maxX=2, minY=0, maxY=2 -> width=2, depth=2
    const bounds = getGroupBoundingBox([a, b], catalogMap)!;
    const snapshots = createGroupItemSnapshots([a, b]);

    // Drag 'ne' corner (top-right in SVG = maxX, maxY) from (2, 2) to (4, 4) -> anchor is 'sw' (0, 0), factor = 2.0
    const res = computeGroupResizeUpdates(snapshots, bounds, 'ne', { x: 4, y: 4 }, { preserveAspect: true });
    assert.equal(res.factorX, 2);
    assert.equal(res.factorY, 2);
    assert.equal(res.nextWidth, 4);
    assert.equal(res.nextDepth, 4);
    assert.deepEqual(res.updates['a'], { x: 1, y: 1, scaleX: 2, scaleY: 2 });
    assert.deepEqual(res.updates['b'], { x: 3, y: 3, scaleX: 2, scaleY: 2 });
  }

  // 4. Edge resize stretches single axis and maps onto rotated child's local scaleX/scaleY
  {
    const unrotated = makePlacement({ instanceId: 'u', elementId: 'pillar-1x1', x: 0.5, y: 1, rotation: 0, scaleX: 1, scaleY: 1 });
    const rotated90 = makePlacement({ instanceId: 'r', elementId: 'pillar-1x1', x: 1.5, y: 1, rotation: 90, scaleX: 1, scaleY: 1 });
    // Bounds: minX=0, maxX=2 (width=2), minY=0.5, maxY=1.5 (depth=1)
    const bounds = getGroupBoundingBox([unrotated, rotated90], catalogMap)!;
    const snapshots = createGroupItemSnapshots([unrotated, rotated90]);

    // Drag 'e' edge from x=2 to x=4 -> anchorX = minX = 0, factorX = 2, factorY = 1
    const res = computeGroupResizeUpdates(snapshots, bounds, 'e', { x: 4, y: 1 });
    assert.equal(res.factorX, 2);
    assert.equal(res.factorY, 1);
    assert.deepEqual(res.updates['u'], { x: 1, y: 1, scaleX: 2, scaleY: 1 });
    // For 90deg rotated item, world X stretch maps onto its local Y (depth) axis
    assert.deepEqual(res.updates['r'], { x: 3, y: 1, scaleX: 1, scaleY: 2 });
  }

  // 5. Corner resize with Shift (preserveAspect: false) allows non-uniform scaling & skips locked items
  {
    const a = makePlacement({ instanceId: 'a', elementId: 'pillar-1x1', x: 0.5, y: 0.5, scaleX: 1, scaleY: 1 });
    const b = makePlacement({ instanceId: 'b', elementId: 'pillar-1x1', x: 1.5, y: 1.5, scaleX: 1, scaleY: 1, locked: true });
    const bounds = getGroupBoundingBox([a, b], catalogMap)!;
    const snapshots = createGroupItemSnapshots([a, b]);

    // Drag 'nw' handle (anchor = 'se' at (maxX=2, minY=0)) to (-2, 4) -> width=4 (factorX=2), depth=4? Let's do (-2, 3) -> width=4 (2x), depth=3 (1.5x)
    const res = computeGroupResizeUpdates(snapshots, bounds, 'nw', { x: -2, y: 3 }, { preserveAspect: false });
    assert.equal(res.factorX, 2);
    assert.equal(res.factorY, 1.5);
    assert.equal(res.updates['b'], undefined, 'Locked item should be skipped during group resize');
    assert.deepEqual(res.updates['a'], { x: -1, y: 0.75, scaleX: 2, scaleY: 1.5 });
  }

  console.log('✅ All groupBoundingBoxTransform tests passed (5/5)');
}

runTests();
