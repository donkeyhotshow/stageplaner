/**
 * StageCraft Pro — 2D Drop Shadow Toggle & Depth Visualization Test Suite
 * Validates per-item and global drop shadow toggling and elevation-aware shadow intensity.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { SceneryItem, StagePlacement, StageScene } from '../types';
import { computePlacementDropShadowFilter, getSceneFingerprint } from '../utils/geometry';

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

const floorRug: SceneryItem = {
  id: 'sc-rug',
  name: 'Килим',
  category: 'textile',
  width: 3,
  depth: 2,
  height: 0.05,
  weight: 8,
  color: '#991B1B',
};

const tallWall: SceneryItem = {
  id: 'sc-wall',
  name: 'Стіна',
  category: 'scenery',
  width: 4,
  depth: 0.4,
  height: 3.0,
  weight: 45,
  color: '#64748B',
};

function parseFirstShadowOffsets(filterStr: string): { offsetX: number; offsetY: number; blur: number } {
  const match = filterStr.match(/drop-shadow\(([\d.]+)px\s+([\d.]+)px\s+([\d.]+)px/);
  assert.ok(match, `Expected drop-shadow pixel values in "${filterStr}"`);
  return {
    offsetX: parseFloat(match[1]),
    offsetY: parseFloat(match[2]),
    blur: parseFloat(match[3]),
  };
}

test('Drop Shadow: enabled by default and disabled cleanly when placement.dropShadow is false', () => {
  const defaultPlacement = makePlacement();
  const defaultFilter = computePlacementDropShadowFilter(defaultPlacement, tallWall, {
    isSelected: false,
    isLight: true,
    globalDropShadowsEnabled: true,
  });
  assert.ok(defaultFilter.includes('drop-shadow('));
  assert.notEqual(defaultFilter, 'none');

  const disabledPlacement = makePlacement({ dropShadow: false });
  const disabledFilter = computePlacementDropShadowFilter(disabledPlacement, tallWall, {
    isSelected: false,
    isLight: true,
    globalDropShadowsEnabled: true,
  });
  assert.equal(disabledFilter, 'none');
});

test('Drop Shadow: selected item with dropShadow=false keeps selection halo without depth cast shadow', () => {
  const disabledSelected = computePlacementDropShadowFilter(
    makePlacement({ dropShadow: false }),
    tallWall,
    { isSelected: true, isLight: true, globalDropShadowsEnabled: true }
  );

  // Should contain amber selection halo only (245,158,11), no dark depth shadow (28,25,23)
  assert.ok(disabledSelected.includes('rgba(245,158,11'));
  assert.ok(!disabledSelected.includes('rgba(28,25,23'));
});

test('Drop Shadow: globalDropShadowsEnabled=false suppresses cast shadows for all items', () => {
  const explicitlyEnabled = makePlacement({ dropShadow: true });
  const unselectedFilter = computePlacementDropShadowFilter(explicitlyEnabled, tallWall, {
    isSelected: false,
    isLight: true,
    globalDropShadowsEnabled: false,
  });
  assert.equal(unselectedFilter, 'none');

  const darkSelectedFilter = computePlacementDropShadowFilter(explicitlyEnabled, tallWall, {
    isSelected: true,
    isLight: false,
    globalDropShadowsEnabled: false,
  });
  assert.ok(darkSelectedFilter.includes('rgba(245,158,11'));
  assert.ok(!darkSelectedFilter.includes('rgba(0,0,0'));
});

test('Drop Shadow: higher elevation (z) and taller items produce deeper 2D shadows', () => {
  const lowFlatFilter = computePlacementDropShadowFilter(
    makePlacement({ z: 0 }),
    floorRug,
    { isLight: true, globalDropShadowsEnabled: true }
  );
  const elevatedTallFilter = computePlacementDropShadowFilter(
    makePlacement({ z: 0.8 }),
    tallWall,
    { isLight: true, globalDropShadowsEnabled: true }
  );

  const lowMetrics = parseFirstShadowOffsets(lowFlatFilter);
  const highMetrics = parseFirstShadowOffsets(elevatedTallFilter);

  assert.ok(highMetrics.offsetY > lowMetrics.offsetY, `Expected high Y offset (${highMetrics.offsetY}) > low (${lowMetrics.offsetY})`);
  assert.ok(highMetrics.blur > lowMetrics.blur, `Expected high blur (${highMetrics.blur}) > low (${lowMetrics.blur})`);
});

test('Drop Shadow: subdued unselected master placement omits shadow; selected master shows shadow when enabled', () => {
  const master = makePlacement({ isMaster: true, dropShadow: true });
  assert.equal(
    computePlacementDropShadowFilter(master, tallWall, {
      isSelected: false,
      isMasterSubdued: true,
      globalDropShadowsEnabled: true,
    }),
    'none'
  );

  const selectedMaster = computePlacementDropShadowFilter(master, tallWall, {
    isSelected: true,
    isMasterSubdued: true,
    globalDropShadowsEnabled: true,
  });
  assert.ok(selectedMaster.includes('rgba(245,158,11'));
  assert.ok(selectedMaster.includes('rgba(28,25,23'));
});

test('Drop Shadow: getSceneFingerprint changes when placement.dropShadow is toggled', () => {
  const sceneOn: StageScene = {
    id: 'scene-shadow',
    pictureId: 'pic-1',
    number: '1',
    title: 'Shadow Test',
    description: '',
    durationSec: 10,
    sceneryProps: [makePlacement({ instanceId: 'p1', dropShadow: true })],
    actors: [],
  };
  const sceneOff: StageScene = {
    ...sceneOn,
    sceneryProps: [makePlacement({ instanceId: 'p1', dropShadow: false })],
  };

  assert.notEqual(getSceneFingerprint(sceneOn), getSceneFingerprint(sceneOff));
});
