import assert from 'node:assert/strict';
import test from 'node:test';
import { SceneryItem, StageDimensions, StagePlacement } from '../types';
import { DEFAULT_STAGECRAFT_SETTINGS } from '../types/settings';
import {
  clearSafetyReportCache,
  computeStageSafetyReport,
  guardPlacementLimit,
} from '../utils/PhysicsSafetyEngine';

const dimensions: StageDimensions = {
  width: 12,
  depth: 8,
  apronDepth: 2,
  wingsWidth: 3,
  rearDepth: 1.5,
  prosceniumWidth: 10,
  gridStep: 0.5,
  snapToGrid: true,
  maxTotalWeightKg: 600,
  maxHeightZ: 3.5,
};

const catalog: SceneryItem[] = [
  {
    id: 'riser-2x1',
    name: 'Станок 2×1',
    category: 'structure',
    width: 2,
    depth: 1,
    height: 0.8,
    platformHeight: 0.8,
    isPlatform: true,
    isLoadBearing: true,
    maxLoadKg: 150,
    weight: 45,
    color: '#334155',
  },
  {
    id: 'heavy-piano',
    name: 'Рояль',
    category: 'furniture',
    width: 1.5,
    depth: 1.0,
    height: 1.1,
    weight: 220,
    color: '#1e293b',
  },
  {
    id: 'chair',
    name: 'Стілець',
    category: 'furniture',
    width: 0.5,
    depth: 0.5,
    height: 0.9,
    weight: 8,
    color: '#92400e',
  },
  {
    id: 'tall-arch',
    name: 'Арка висока',
    category: 'scenery',
    width: 2.0,
    depth: 0.6,
    height: 3.2,
    weight: 90,
    color: '#64748b',
  },
];

const catalogMap = new Map(catalog.map((c) => [c.id, c]));

const makePlacement = (overrides: Partial<StagePlacement> = {}): StagePlacement => ({
  instanceId: 'inst-1',
  elementId: 'chair',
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

test('PhysicsSafetyEngine: detects platform overload, tracks supported objects, and respects ignore flag', () => {
  clearSafetyReportCache();
  const riser = makePlacement({ instanceId: 'plat-1', elementId: 'riser-2x1', x: 0, y: 3, z: 0 });
  const pianoOnTop = makePlacement({ instanceId: 'piano-1', elementId: 'heavy-piano', x: 0, y: 3, z: 0.8 });
  const chairBeside = makePlacement({ instanceId: 'chair-1', elementId: 'chair', x: 4, y: 3, z: 0 });

  const report = computeStageSafetyReport(
    [riser, pianoOnTop, chairBeside],
    catalogMap,
    dimensions,
    DEFAULT_STAGECRAFT_SETTINGS.physicsSafety
  );

  const platReport = report.platformLoadsById['plat-1'];
  assert.ok(platReport);
  assert.equal(platReport.currentLoadKg, 220);
  assert.equal(platReport.maxLoadKg, 150);
  assert.equal(platReport.isOverloaded, true);
  assert.equal(platReport.isIgnored, false);
  assert.deepEqual(platReport.supportedInstanceIds, ['piano-1']);

  // Ignoring overload saves cleanly in state and marks report as ignored
  const ignoredRiser = { ...riser, ignoredSafetyFlags: { overload: true } };
  const reportAfterIgnore = computeStageSafetyReport(
    [ignoredRiser, pianoOnTop, chairBeside],
    catalogMap,
    dimensions,
    DEFAULT_STAGECRAFT_SETTINGS.physicsSafety
  );
  assert.equal(reportAfterIgnore.platformLoadsById['plat-1'].isIgnored, true);
});

test('PhysicsSafetyEngine: caches identical state reports and invalidates on position change', () => {
  clearSafetyReportCache();
  const settings = { ...DEFAULT_STAGECRAFT_SETTINGS.physicsSafety };
  const p1 = makePlacement({ instanceId: 'c1', elementId: 'chair', x: 1, y: 2 });

  const first = computeStageSafetyReport([p1], catalogMap, dimensions, settings);
  const second = computeStageSafetyReport([p1], catalogMap, dimensions, settings);
  assert.strictEqual(first, second, 'Repeated evaluation with unchanged scene must hit cache');

  const moved = { ...p1, x: 1.5 };
  const third = computeStageSafetyReport([moved], catalogMap, dimensions, settings);
  assert.notStrictEqual(first, third, 'Moving an object must invalidate the cache');
});

test('PhysicsSafetyEngine: guards stage maxTotalWeightKg and maxHeightZ limits', () => {
  const existing = [
    makePlacement({ instanceId: 'p1', elementId: 'heavy-piano', x: -2, y: 3, z: 0 }),
    makePlacement({ instanceId: 'p2', elementId: 'heavy-piano', x: 2, y: 3, z: 0 }),
  ]; // 440 kg total, limit 600 kg

  // Adding another 220kg piano => 660 > 600 => blocked
  const weightGuard = guardPlacementLimit(
    catalogMap.get('heavy-piano'),
    0,
    existing,
    catalogMap,
    dimensions,
    DEFAULT_STAGECRAFT_SETTINGS.physicsSafety
  );
  assert.equal(weightGuard.allowed, false);
  assert.equal(weightGuard.code, 'stage-weight-exceeded');

  // Elevating 3.2m tall arch onto 0.8m riser => 4.0m > 3.5m => blocked
  const heightGuard = guardPlacementLimit(
    catalogMap.get('tall-arch'),
    0.8,
    existing,
    catalogMap,
    dimensions,
    DEFAULT_STAGECRAFT_SETTINGS.physicsSafety,
    'arch-1'
  );
  assert.equal(heightGuard.allowed, false);
  assert.equal(heightGuard.code, 'stage-height-exceeded');
});

test('PhysicsSafetyEngine: ClearanceCheck detects narrow passages below minClearanceMeters', () => {
  clearSafetyReportCache();
  // Place two items blocking Center Line (X=0) leaving only a 0.4m gap (< 0.9m required)
  const leftBlock = makePlacement({ instanceId: 'l1', elementId: 'riser-2x1', x: -1.2, y: 3, z: 0 });
  const rightBlock = makePlacement({ instanceId: 'r1', elementId: 'riser-2x1', x: 1.2, y: 3, z: 0 });
  // left maxX = -0.2, right minX = +0.2 => gap = 0.4m

  const report = computeStageSafetyReport(
    [leftBlock, rightBlock],
    catalogMap,
    dimensions,
    { ...DEFAULT_STAGECRAFT_SETTINGS.physicsSafety, clearanceCheckEnabled: true, minClearanceMeters: 0.9 }
  );

  const clCorridor = report.clearanceCorridors.find((c) => c.axis === 'center-line');
  assert.ok(clCorridor);
  assert.equal(clCorridor.isBlocked, true);
  assert.equal(clCorridor.actualMinWidthMeters, 0.4);
  assert.ok(clCorridor.blockingInstanceIds.includes('l1'));
  assert.ok(clCorridor.blockingInstanceIds.includes('r1'));
});

test('PhysicsSafetyEngine: masterEnabled=false disables all safety checks cleanly', () => {
  clearSafetyReportCache();
  const riser = makePlacement({ instanceId: 'plat-1', elementId: 'riser-2x1', x: 0, y: 3, z: 0 });
  const piano = makePlacement({ instanceId: 'piano-1', elementId: 'heavy-piano', x: 0, y: 3, z: 0.8 });

  const disabledSettings = { ...DEFAULT_STAGECRAFT_SETTINGS.physicsSafety, masterEnabled: false };
  const report = computeStageSafetyReport([riser, piano], catalogMap, dimensions, disabledSettings);
  assert.equal(report.overloadedPlatforms.length, 0);
  assert.equal(report.hasBlockingViolation, false);

  const guard = guardPlacementLimit(
    catalogMap.get('tall-arch'),
    10,
    [riser, piano],
    catalogMap,
    dimensions,
    disabledSettings
  );
  assert.equal(guard.allowed, true);
});

test('PhysicsSafetyEngine: visual layer hiding (visible: false) never bypasses physical weight, load, or clearance checks', () => {
  clearSafetyReportCache();
  const hiddenRiser = makePlacement({ instanceId: 'plat-hidden', elementId: 'riser-2x1', x: 0, y: 3, z: 0, visible: false });
  const hiddenPiano = makePlacement({ instanceId: 'piano-hidden', elementId: 'heavy-piano', x: 0, y: 3, z: 0.8, visible: false });
  const hiddenPiano2 = makePlacement({ instanceId: 'piano-hidden-2', elementId: 'heavy-piano', x: -2, y: 3, z: 0, visible: false });

  // Hidden pianos (220+220=440kg) + hidden riser (45kg) = 485kg must STILL count toward maxTotalWeightKg (600kg)
  const report = computeStageSafetyReport(
    [hiddenRiser, hiddenPiano, hiddenPiano2],
    catalogMap,
    dimensions,
    { ...DEFAULT_STAGECRAFT_SETTINGS.physicsSafety, clearanceCheckEnabled: true, minClearanceMeters: 0.9 }
  );

  assert.equal(report.totalStageWeightKg, 485);
  const platReport = report.platformLoadsById['plat-hidden'];
  assert.ok(platReport);
  assert.equal(platReport.currentLoadKg, 220);
  assert.equal(platReport.isOverloaded, true);

  // guardPlacementLimit adding another 220kg piano => 485 + 220 = 705 > 600 => MUST still be blocked
  const limitGuard = guardPlacementLimit(
    catalogMap.get('heavy-piano'),
    0,
    [hiddenRiser, hiddenPiano, hiddenPiano2],
    catalogMap,
    dimensions,
    DEFAULT_STAGECRAFT_SETTINGS.physicsSafety
  );
  assert.equal(limitGuard.allowed, false);
  assert.equal(limitGuard.code, 'stage-weight-exceeded');
});
