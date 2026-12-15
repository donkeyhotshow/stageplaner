/**
 * StageCraft Pro — Z-Order Controls & Stacking Order Test Suite
 * Validates manual Z-order stepping (+/-) and SVG stacking order sorting
 * for overlapping scenery elements on the stage.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { StagePlacement, StageScene } from '../types';
import {
  adjustPlacementZOrder,
  sortPlacementsByZOrder,
  getSceneFingerprint,
  getZOrderIndexMap,
  findSameZOrderPeers,
  reorderLayerStack,
} from '../utils/geometry';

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

test('Z-Order: adjustPlacementZOrder increments (+) and decrements (-) deterministically', () => {
  assert.equal(adjustPlacementZOrder(1, 1), 2);
  assert.equal(adjustPlacementZOrder(2, -1), 1);
  assert.equal(adjustPlacementZOrder(1, -1), 0);
  // Can go below 0 to push behind elements at zOrder 0
  assert.equal(adjustPlacementZOrder(0, -1), -1);
  // Handles undefined gracefully by treating default as 0
  assert.equal(adjustPlacementZOrder(undefined, 1), 1);
  assert.equal(adjustPlacementZOrder(undefined, -1), -1);
});

test('Z-Order: sortPlacementsByZOrder sorts overlapping placements by ascending zOrder', () => {
  const tableTop = makePlacement({ instanceId: 'table', zOrder: 3 });
  const platformBottom = makePlacement({ instanceId: 'platform', zOrder: 1 });
  const rugMiddle = makePlacement({ instanceId: 'rug', zOrder: 2 });

  const input = [tableTop, platformBottom, rugMiddle];
  const sorted = sortPlacementsByZOrder(input);

  // Must not mutate input array
  assert.deepEqual(
    input.map((p) => p.instanceId),
    ['table', 'platform', 'rug']
  );

  // Lowest zOrder renders first (bottom), highest zOrder renders last (top)
  assert.deepEqual(
    sorted.map((p) => p.instanceId),
    ['platform', 'rug', 'table']
  );
});

test('Z-Order: stepping (+) brings an underlying overlapping item above another', () => {
  const itemA = makePlacement({ instanceId: 'item-a', x: 0, y: 2, zOrder: 1 });
  const itemB = makePlacement({ instanceId: 'item-b', x: 0.2, y: 2, zOrder: 2 });

  let stage = [itemA, itemB];
  assert.deepEqual(
    sortPlacementsByZOrder(stage).map((p) => p.instanceId),
    ['item-a', 'item-b']
  );

  // Step itemA up twice (+1, +1) -> zOrder 3
  const steppedA = {
    ...itemA,
    zOrder: adjustPlacementZOrder(adjustPlacementZOrder(itemA.zOrder, 1), 1),
  };
  assert.equal(steppedA.zOrder, 3);

  stage = [steppedA, itemB];
  assert.deepEqual(
    sortPlacementsByZOrder(stage).map((p) => p.instanceId),
    ['item-b', 'item-a']
  );
});

test('Z-Order: stepping (-) sends an overlapping top item behind a lower item', () => {
  const itemA = makePlacement({ instanceId: 'item-a', zOrder: 1 });
  const itemB = makePlacement({ instanceId: 'item-b', zOrder: 2 });

  // Step itemB down twice (-1, -1) -> zOrder 0
  const steppedB = {
    ...itemB,
    zOrder: adjustPlacementZOrder(adjustPlacementZOrder(itemB.zOrder, -1), -1),
  };
  assert.equal(steppedB.zOrder, 0);

  const sorted = sortPlacementsByZOrder([itemA, steppedB]);
  assert.deepEqual(
    sorted.map((p) => p.instanceId),
    ['item-b', 'item-a']
  );
});

test('Z-Order: uses physical z elevation as tie-breaker when zOrder is equal', () => {
  const floorItem = makePlacement({ instanceId: 'floor', zOrder: 2, z: 0 });
  const elevatedItem = makePlacement({ instanceId: 'elevated', zOrder: 2, z: 0.4 });

  const sorted = sortPlacementsByZOrder([elevatedItem, floorItem]);
  assert.deepEqual(
    sorted.map((p) => p.instanceId),
    ['floor', 'elevated']
  );
});

test('Z-Order: getSceneFingerprint reflects zOrder changes', () => {
  const sceneA: StageScene = {
    id: 'scene-test',
    pictureId: 'pic-1',
    number: '1',
    title: 'Test',
    description: '',
    durationSec: 10,
    sceneryProps: [makePlacement({ instanceId: 'p1', zOrder: 1 })],
    actors: [],
  };
  const sceneB: StageScene = {
    ...sceneA,
    sceneryProps: [makePlacement({ instanceId: 'p1', zOrder: 2 })],
  };

  assert.notEqual(getSceneFingerprint(sceneA), getSceneFingerprint(sceneB));
});

test('Z-Order: findSameZOrderPeers detects items sharing the same Z-index while excluding self and hidden items', () => {
  const table = makePlacement({ instanceId: 'table', zOrder: 3, visible: true });
  const chair = makePlacement({ instanceId: 'chair', zOrder: 3, visible: true });
  const chest = makePlacement({ instanceId: 'chest', zOrder: 3, visible: true });
  const hiddenProp = makePlacement({ instanceId: 'hidden', zOrder: 3, visible: false });
  const platform = makePlacement({ instanceId: 'platform', zOrder: 1, visible: true });

  const all = [table, chair, chest, hiddenProp, platform];

  const peersForTable = findSameZOrderPeers(table, all);
  assert.deepEqual(
    peersForTable.map((p) => p.instanceId),
    ['chair', 'chest']
  );

  // Unique Z-order item has no peers
  const peersForPlatform = findSameZOrderPeers(platform, all);
  assert.equal(peersForPlatform.length, 0);

  // Null target returns empty array
  assert.deepEqual(findSameZOrderPeers(null, all), []);
});

test('Z-Order: getZOrderIndexMap groups visible items by Z-index and updates when stepping resolves conflict', () => {
  const itemA = makePlacement({ instanceId: 'a', zOrder: 2 });
  const itemB = makePlacement({ instanceId: 'b', zOrder: 2 });
  const mapBefore = getZOrderIndexMap([itemA, itemB]);

  assert.equal(mapBefore.get(2)?.length, 2);

  // Resolve conflict by stepping itemB up (+1)
  const itemBResolved = { ...itemB, zOrder: adjustPlacementZOrder(itemB.zOrder, 1) };
  const mapAfter = getZOrderIndexMap([itemA, itemBResolved]);

  assert.equal(mapAfter.get(2)?.length, 1);
  assert.equal(mapAfter.get(3)?.length, 1);
  assert.equal(findSameZOrderPeers(itemA, [itemA, itemBResolved]).length, 0);
});

test('Layer Management: reorderLayerStack moves bottom item to top and assigns contiguous 1..N zOrders', () => {
  const bottom = makePlacement({ instanceId: 'bottom', zOrder: 1 });
  const mid = makePlacement({ instanceId: 'mid', zOrder: 2 });
  const top = makePlacement({ instanceId: 'top', zOrder: 3 });

  // Visual order top-to-bottom is ['top', 'mid', 'bottom']. Move 'bottom' to slot 0 (very top).
  const result = reorderLayerStack([bottom, mid, top], 'bottom', 0);

  assert.deepEqual(
    result.orderedTopToBottom.map((p) => p.instanceId),
    ['bottom', 'top', 'mid']
  );
  assert.deepEqual(result.zOrderById, {
    bottom: 3,
    top: 2,
    mid: 1,
  });

  // Render order (ascending zOrder) matches exact reverse of top-to-bottom visual stack
  assert.deepEqual(
    sortPlacementsByZOrder(result.orderedTopToBottom).map((p) => p.instanceId),
    ['mid', 'top', 'bottom']
  );
});

test('Layer Management: reorderLayerStack moves top item downward past middle item', () => {
  const a = makePlacement({ instanceId: 'a', zOrder: 4 });
  const b = makePlacement({ instanceId: 'b', zOrder: 3 });
  const c = makePlacement({ instanceId: 'c', zOrder: 2 });
  const d = makePlacement({ instanceId: 'd', zOrder: 1 });

  // Visual top-to-bottom: [a(0), b(1), c(2), d(3)]. Drop 'a' after 'c' (insertAtIndex = 3).
  const result = reorderLayerStack([d, c, b, a], 'a', 3);

  assert.deepEqual(
    result.orderedTopToBottom.map((p) => p.instanceId),
    ['b', 'c', 'a', 'd']
  );
  assert.deepEqual(result.zOrderById, {
    b: 4,
    c: 3,
    a: 2,
    d: 1,
  });
});

test('Layer Management: reorderLayerStack resolves shared Z-orders globally on drop and treats self-adjacent slots as no-op when already unique', () => {
  const p1 = makePlacement({ instanceId: 'p1', zOrder: 2 });
  const p2 = makePlacement({ instanceId: 'p2', zOrder: 2 });
  const p3 = makePlacement({ instanceId: 'p3', zOrder: 1 });

  const resolved = reorderLayerStack([p1, p2, p3], 'p2', 0);
  // All items receive unique contiguous zOrders 1..3
  assert.equal(new Set(Object.values(resolved.zOrderById)).size, 3);
  assert.deepEqual(resolved.orderedTopToBottom.map((p) => p.instanceId), ['p2', 'p1', 'p3']);

  // Dropping mid item into its own upper or lower boundary when zOrders are already 3,2,1 produces 0 changes
  const noop1 = reorderLayerStack(resolved.orderedTopToBottom, 'p1', 1);
  const noop2 = reorderLayerStack(resolved.orderedTopToBottom, 'p1', 2);
  assert.equal(noop1.changedIds.length, 0);
  assert.equal(noop2.changedIds.length, 0);
});


