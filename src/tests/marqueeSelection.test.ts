/**
 * StageCraft Pro — Marquee Selection Tool Test Suite
 * Validates directional rect normalization, SAT rotated-object intersection,
 * layer/visibility filtering, and additive Shift/Ctrl marquee selection merging.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { LayerVisibility, SceneryItem, StagePlacement } from '../types';
import {
  normalizeMarqueeRect,
  doesPlacementIntersectMarquee,
  findPlacementsInMarqueeRect,
  mergeMarqueeSelection,
} from '../utils/geometry';

const catalog: SceneryItem[] = [
  {
    id: 'chair',
    name: 'Стілець',
    category: 'furniture',
    width: 0.6,
    depth: 0.6,
    height: 0.9,
    weight: 5,
    color: '#92400E',
  },
  {
    id: 'wall-flat',
    name: 'Стіна-ширма',
    category: 'scenery',
    width: 4.0,
    depth: 0.3,
    height: 3.0,
    weight: 28,
    color: '#64748B',
  },
  {
    id: 'platform',
    name: 'Станок',
    category: 'structure',
    width: 2.0,
    depth: 1.0,
    height: 0.4,
    weight: 40,
    color: '#475569',
    isPlatform: true,
    platformHeight: 0.4,
  },
];

const catalogMap = new Map(catalog.map((item) => [item.id, item]));

const baseLayers: LayerVisibility = {
  scenery: true,
  furniture: true,
  coordinates: false,
  grid: false,
  showChanges: false,
  snapToGrid: true,
  masterLayer: true,
  sceneLayer: true,
};

const makePlacement = (
  instanceId: string,
  elementId: string,
  x: number,
  y: number,
  overrides: Partial<StagePlacement> = {}
): StagePlacement => ({
  instanceId,
  elementId,
  x,
  y,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
  ...overrides,
});

test('normalizeMarqueeRect produces consistent min/max bounds regardless of drag direction', () => {
  const forward = normalizeMarqueeRect({ x: -2, y: 1 }, { x: 3, y: 5 });
  const backward = normalizeMarqueeRect({ x: 3, y: 5 }, { x: -2, y: 1 });
  const antiDiagonal = normalizeMarqueeRect({ x: -2, y: 5 }, { x: 3, y: 1 });

  assert.deepEqual(forward, { minX: -2, maxX: 3, minY: 1, maxY: 5 });
  assert.deepEqual(backward, forward);
  assert.deepEqual(antiDiagonal, forward);
});

test('findPlacementsInMarqueeRect selects intersecting objects and ignores non-intersecting ones', () => {
  const placements: StagePlacement[] = [
    makePlacement('p1', 'chair', -1.5, 2.0),
    makePlacement('p2', 'chair', 0.5, 2.5),
    makePlacement('p3', 'chair', 4.5, 2.5), // outside X
    makePlacement('p4', 'platform', 0.0, 6.5), // outside Y
  ];

  // Dragged from top-right to bottom-left to ensure reverse drag works
  const selected = findPlacementsInMarqueeRect(
    { x: 2.0, y: 4.0 },
    { x: -2.5, y: 1.0 },
    placements,
    catalogMap,
    { layers: baseLayers }
  );

  assert.deepEqual(selected, ['p1', 'p2']);
});

test('doesPlacementIntersectMarquee uses exact rotated SAT geometry instead of inflated AABB', () => {
  // 4m x 0.3m wall rotated 45 deg around (0, 0):
  // Its axis-aligned envelope extends to approx +/- 1.52m,
  // but near corner (1.35, -1.35) is EMPTY air outside the diagonal bar!
  const rotatedWall = makePlacement('wall-1', 'wall-flat', 0, 0, { rotation: 45 });

  // Marquee touching only empty AABB corner at bottom-right (1.2..1.6, -1.6..-1.2) -> should NOT hit
  const missCorner = normalizeMarqueeRect({ x: 1.2, y: -1.6 }, { x: 1.6, y: -1.2 });
  assert.equal(doesPlacementIntersectMarquee(rotatedWall, missCorner, catalogMap), false);

  // Marquee crossing the diagonal bar at (1.0, 1.0) -> SHOULD hit
  const hitDiagonal = normalizeMarqueeRect({ x: 0.8, y: 0.8 }, { x: 1.4, y: 1.4 });
  assert.equal(doesPlacementIntersectMarquee(rotatedWall, hitDiagonal, catalogMap), true);
});

test('findPlacementsInMarqueeRect respects visibility, layer toggles, and Master/Scene filters', () => {
  const placements: StagePlacement[] = [
    makePlacement('vis-chair', 'chair', 0, 2),
    makePlacement('hidden-chair', 'chair', 0.5, 2, { visible: false }),
    makePlacement('master-plat', 'platform', -0.5, 2, { isMaster: true, isLocked: true }),
    makePlacement('scene-wall', 'wall-flat', 0, 3, { isMaster: false }),
  ];

  // All layers ON: selects all visible items (including locked Master item, excluding visible: false)
  const allVisible = findPlacementsInMarqueeRect(
    { x: -3, y: 0 },
    { x: 3, y: 5 },
    placements,
    catalogMap,
    { layers: baseLayers }
  );
  assert.deepEqual(allVisible, ['vis-chair', 'master-plat', 'scene-wall']);

  // Hide furniture layer + hide master layer -> only scene-wall remains
  const filtered = findPlacementsInMarqueeRect(
    { x: -3, y: 0 },
    { x: 3, y: 5 },
    placements,
    catalogMap,
    {
      layers: {
        ...baseLayers,
        furniture: false,
        masterLayer: false,
      },
    }
  );
  assert.deepEqual(filtered, ['scene-wall']);
});

test('mergeMarqueeSelection supports replacing selection vs additive Shift/Ctrl selection', () => {
  // Replace mode (additive = false)
  assert.deepEqual(mergeMarqueeSelection(['p2', 'p3'], ['p1'], false), ['p2', 'p3']);

  // Additive mode (additive = true) preserves baseIds and avoids duplicates
  assert.deepEqual(mergeMarqueeSelection(['p2', 'p3'], ['p1', 'p2'], true), ['p1', 'p2', 'p3']);

  // Empty marquee drag clears selection when non-additive, keeps baseIds when additive
  assert.deepEqual(mergeMarqueeSelection([], ['p1', 'p2'], false), []);
  assert.deepEqual(mergeMarqueeSelection([], ['p1', 'p2'], true), ['p1', 'p2']);
});
