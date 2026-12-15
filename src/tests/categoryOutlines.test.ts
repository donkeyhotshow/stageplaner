/**
 * StageCraft Pro — LayerVisibility Category Color-Coded Outlines Test Suite
 * Validates automatic outline color assignment per ElementCategory, custom overrides,
 * per-category visibility toggles, and summary counts for LayerVisibility UI.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { LayerVisibility, SceneryItem, StagePlacement } from '../types';
import {
  CATEGORY_OUTLINE_CONFIG,
  CATEGORY_OUTLINE_ORDER,
  applyLayerVisibilityPatch,
  areAllCategoriesHidden,
  getCategoryLayerSummary,
  getCategoryOutlineColor,
  isCategoryVisibleInLayers,
  toggleCategoryVisibilityInLayers,
} from '../utils/layerVisibility';

const makeLayers = (overrides: Partial<LayerVisibility> = {}): LayerVisibility => ({
  scenery: true,
  furniture: true,
  coordinates: false,
  grid: false,
  showChanges: false,
  snapToGrid: true,
  categoryOutlines: true,
  ...overrides,
});

const catalog: SceneryItem[] = [
  {
    id: 'cat-struct',
    name: 'Станок 2x1',
    category: 'structure',
    width: 2,
    depth: 1,
    height: 0.4,
    weight: 40,
    color: '#64748B',
  },
  {
    id: 'cat-textile',
    name: 'Завіса оксамитова',
    category: 'textile',
    width: 4,
    depth: 0.2,
    height: 4,
    weight: 18,
    color: '#7F1D1D',
  },
  {
    id: 'cat-furniture',
    name: 'Дубовий стіл',
    category: 'furniture',
    width: 2,
    depth: 1,
    height: 0.78,
    weight: 50,
    color: '#854D0E',
  },
  {
    id: 'cat-scenery',
    name: 'Арка готична',
    category: 'scenery',
    width: 3,
    depth: 0.5,
    height: 3.2,
    weight: 35,
    color: '#475569',
  },
];

const makePlacement = (instanceId: string, elementId: string): StagePlacement => ({
  instanceId,
  elementId,
  x: 0,
  y: 1,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
});

test('LayerVisibility automatically assigns expected color-coded outlines per category', () => {
  const layers = makeLayers();

  assert.equal(getCategoryOutlineColor('structure', layers), '#16A34A');
  assert.equal(getCategoryOutlineColor('textile', layers), '#2563EB');
  assert.equal(getCategoryOutlineColor('furniture', layers), '#D97706');
  assert.equal(getCategoryOutlineColor('scenery', layers), '#7C3AED');

  // Defaults to enabled even if categoryOutlines is omitted
  assert.equal(getCategoryOutlineColor('structure'), CATEGORY_OUTLINE_CONFIG.structure.color);
  assert.equal(getCategoryOutlineColor('textile'), CATEGORY_OUTLINE_CONFIG.textile.color);
});

test('LayerVisibility suppresses outlines when categoryOutlines is false and respects custom color overrides', () => {
  const disabled = makeLayers({ categoryOutlines: false });
  assert.equal(getCategoryOutlineColor('structure', disabled), null);
  assert.equal(getCategoryOutlineColor('textile', disabled), null);

  const custom = makeLayers({
    categoryOutlines: true,
    categoryOutlineColors: { structure: '#15803D' },
  });
  assert.equal(getCategoryOutlineColor('structure', custom), '#15803D');
  assert.equal(getCategoryOutlineColor('textile', custom), '#2563EB');
});

test('Per-category visibility toggles stay synchronized with global scenery/furniture flags', () => {
  let layers = makeLayers();

  // Hide textile only -> structure and scenery remain visible, legacy scenery stays true
  layers = applyLayerVisibilityPatch(layers, toggleCategoryVisibilityInLayers('textile', layers));
  assert.equal(isCategoryVisibleInLayers('textile', layers), false);
  assert.equal(isCategoryVisibleInLayers('structure', layers), true);
  assert.equal(isCategoryVisibleInLayers('scenery', layers), true);
  assert.equal(layers.scenery, true);

  // Hide structure and scenery too -> aggregate scenery becomes false
  layers = applyLayerVisibilityPatch(layers, toggleCategoryVisibilityInLayers('structure', layers));
  layers = applyLayerVisibilityPatch(layers, toggleCategoryVisibilityInLayers('scenery', layers));
  assert.equal(layers.scenery, false);
  assert.equal(areAllCategoriesHidden(layers), false); // furniture is still true

  // Hide furniture -> all categories hidden
  layers = applyLayerVisibilityPatch(layers, toggleCategoryVisibilityInLayers('furniture', layers));
  assert.equal(layers.furniture, false);
  assert.equal(areAllCategoriesHidden(layers), true);

  // Global reset restores all category visibility cleanly
  layers = applyLayerVisibilityPatch(layers, {
    scenery: true,
    furniture: true,
    categoryVisibility: undefined,
  });
  assert.equal(areAllCategoriesHidden(layers), false);
  assert.equal(isCategoryVisibleInLayers('textile', layers), true);
});

test('applyLayerVisibilityPatch clears stale per-category overrides when global scenery or furniture toggles', () => {
  const withOverride = makeLayers({
    scenery: true,
    categoryVisibility: { structure: true, textile: false, scenery: true, furniture: true },
  });
  const afterGlobalScenery = applyLayerVisibilityPatch(withOverride, { scenery: false });
  assert.equal(isCategoryVisibleInLayers('structure', afterGlobalScenery), false);
  assert.equal(isCategoryVisibleInLayers('textile', afterGlobalScenery), false);
  assert.equal(isCategoryVisibleInLayers('furniture', afterGlobalScenery), true);
});

test('getCategoryLayerSummary returns accurate counts, colors, and visibility for LayerVisibility UI', () => {
  const placements: StagePlacement[] = [
    makePlacement('p1', 'cat-struct'),
    makePlacement('p2', 'cat-struct'),
    makePlacement('p3', 'cat-textile'),
    makePlacement('p4', 'cat-furniture'),
  ];
  const layers = makeLayers({
    categoryOutlines: true,
    categoryVisibility: { textile: false },
  });

  const summary = getCategoryLayerSummary(placements, catalog, layers);
  assert.deepEqual(
    summary.map((s) => s.meta.category),
    CATEGORY_OUTLINE_ORDER
  );

  const structRow = summary.find((s) => s.meta.category === 'structure')!;
  const textileRow = summary.find((s) => s.meta.category === 'textile')!;
  const furnitureRow = summary.find((s) => s.meta.category === 'furniture')!;
  const sceneryRow = summary.find((s) => s.meta.category === 'scenery')!;

  assert.equal(structRow.count, 2);
  assert.equal(structRow.color, '#16A34A');
  assert.equal(structRow.visible, true);

  assert.equal(textileRow.count, 1);
  assert.equal(textileRow.color, '#2563EB');
  assert.equal(textileRow.visible, false);

  assert.equal(furnitureRow.count, 1);
  assert.equal(furnitureRow.color, '#D97706');

  assert.equal(sceneryRow.count, 0);
  assert.equal(sceneryRow.color, '#7C3AED');
});

test('Category outline color never mixes with customColor, colorLabel, or user tags', () => {
  const layers = makeLayers({ categoryOutlines: true });
  const customPlacement = makePlacement('p-custom', 'cat-struct');
  customPlacement.customColor = '#991B1B';
  customPlacement.colorLabel = '#EC4899';
  customPlacement.tag = 'Акт I';
  customPlacement.isLocked = true;

  // Outline color comes solely from catalog category, preserving user colorLabel, customColor, tag
  const outline = getCategoryOutlineColor(catalog[0].category, layers);
  assert.equal(outline, '#16A34A');
  assert.notEqual(outline, customPlacement.customColor);
  assert.notEqual(outline, customPlacement.colorLabel);
  assert.equal(customPlacement.tag, 'Акт I');
  assert.equal(customPlacement.colorLabel, '#EC4899');
  assert.equal(customPlacement.customColor, '#991B1B');
});

test('LayerVisibility preserves Master Layer, sceneOverrides, hidden/locked flags, and Undo snapshots', async () => {
  const { composeScenePlacements } = await import('../utils/migration');

  const masterPlacements: StagePlacement[] = [
    {
      ...makePlacement('m-struct', 'cat-struct'),
      isMaster: true,
      layer: 'master',
      isLocked: true,
      colorLabel: '#F59E0B',
      tag: 'Портал',
      sceneOverrides: {
        'scene-2': { visible: false },
      },
    },
  ];
  const sceneProps: StagePlacement[] = [
    {
      ...makePlacement('s-textile', 'cat-textile'),
      visible: false,
      colorLabel: '#EC4899',
      tag: 'Швидка зміна',
    },
  ];

  // In scene-1 master structure is visible; in scene-2 detached/hidden via sceneOverrides
  const scene1Effective = composeScenePlacements(masterPlacements, sceneProps, 'scene-1');
  const scene2Effective = composeScenePlacements(masterPlacements, sceneProps, 'scene-2');

  const snapshotBeforeLayerToggle = JSON.stringify(scene1Effective);

  // Toggling LayerVisibility must never mutate placements, master sceneOverrides, or colorLabel/tag
  let layers = makeLayers();
  layers = applyLayerVisibilityPatch(layers, { categoryOutlines: false });
  layers = applyLayerVisibilityPatch(layers, toggleCategoryVisibilityInLayers('structure', layers));

  assert.equal(JSON.stringify(scene1Effective), snapshotBeforeLayerToggle);
  assert.equal(scene1Effective.some((p) => p.instanceId === 'm-struct'), true);
  assert.equal(scene2Effective.some((p) => p.instanceId === 'm-struct'), false);
  assert.equal(scene1Effective[0].colorLabel, '#F59E0B');
  assert.equal(scene1Effective[0].tag, 'Портал');
  assert.equal(scene1Effective[0].isLocked, true);
  assert.equal(isCategoryVisibleInLayers('structure', layers), false);

  const summaryScene1 = getCategoryLayerSummary(scene1Effective, catalog, layers);
  assert.equal(summaryScene1.find((r) => r.meta.category === 'structure')?.count, 1);
  assert.equal(summaryScene1.find((r) => r.meta.category === 'textile')?.count, 1);
});

