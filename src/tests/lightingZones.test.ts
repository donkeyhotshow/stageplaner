import { LayerVisibility, SceneryItem, StageDimensions, StagePlacement } from '../types';
import { STANDARD_CATALOG } from '../data/defaultCatalog';
import { detectSoftCollisions } from '../utils/CollisionEngine';
import { findCollidingInstances } from '../utils/geometry';
import { computeStageSafetyReport, guardPlacementLimit } from '../utils/PhysicsSafetyEngine';
import { DEFAULT_STAGECRAFT_SETTINGS } from '../types/settings';
import {
  applyLayerVisibilityPatch,
  CATEGORY_OUTLINE_CONFIG,
  isCategoryVisibleInLayers,
  toggleCategoryVisibilityInLayers,
} from '../utils/layerVisibility';
import {
  computeCircleIntersectionArea,
  computeLightingIntersections,
  computeLightingRadiusOverlaps,
  getPlacementFootprintPolygon,
  getSpotlightRadiusSpec,
  intersectConvexPolygons,
  isLightingRadiusVisible,
} from '../utils/lightingZones';

let passed = 0;
let total = 0;

function assert(condition: boolean, msg: string) {
  total++;
  if (condition) {
    console.log(`  ✅ PASS: ${msg}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${msg}`);
    process.exitCode = 1;
  }
}

console.log('\n--- LIGHTING ZONES & PROP INTERSECTION REGRESSION TESTS ---');

const propTable: SceneryItem = {
  id: 'prop-table',
  name: 'Стіл тестовий',
  category: 'furniture',
  shape: 'rectangle',
  width: 2.0,
  depth: 1.0,
  height: 0.75,
  color: '#B45309',
  weight: 25,
};

const propChair: SceneryItem = {
  id: 'prop-chair',
  name: 'Стілець тестовий',
  category: 'furniture',
  shape: 'rectangle',
  width: 0.6,
  depth: 0.6,
  height: 0.85,
  color: '#78350F',
  weight: 6,
};

const lightWash: SceneryItem = {
  id: 'light-wash-test',
  name: 'Світлова заливка',
  category: 'lighting',
  shape: 'rectangle',
  width: 2.0,
  depth: 2.0,
  height: 0.1,
  color: '#FDE047',
  weight: 0,
};

const lightCircle: SceneryItem = {
  id: 'light-spot-test',
  name: 'Прожектор (пляма)',
  category: 'lighting',
  shape: 'circle',
  width: 2.0,
  depth: 2.0,
  height: 0.1,
  color: '#FACC15',
  weight: 0,
};

const catalogMap = new Map<string, SceneryItem>([
  [propTable.id, propTable],
  [propChair.id, propChair],
  [lightWash.id, lightWash],
  [lightCircle.id, lightCircle],
]);

// 1. Standard catalog contains dedicated lighting zone presets
const catalogLightingItems = STANDARD_CATALOG.filter((item) => item.category === 'lighting');
assert(catalogLightingItems.length >= 4, 'STANDARD_CATALOG contains 4+ lighting presets');
assert(
  catalogLightingItems.every((item) => item.weight === 0),
  'All catalog lighting presets carry zero physical stage weight'
);

// 2. Exact rectangle-rectangle overlap area calculation via Sutherland-Hodgman
const polyA = getPlacementFootprintPolygon(
  { instanceId: 'a', elementId: propTable.id, x: 0, y: 2, z: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1, visible: true, zOrder: 1 },
  propTable
);
const polyB = getPlacementFootprintPolygon(
  { instanceId: 'b', elementId: lightWash.id, x: 1.0, y: 2, z: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1, visible: true, zOrder: 2 },
  lightWash
);
const clippedRect = intersectConvexPolygons(polyA, polyB);
assert(clippedRect.length === 4, 'Intersecting axis-aligned rectangles produce 4-vertex overlap polygon');

// Table x in [-1, 1], y in [1.5, 2.5]; Light x in [0, 2], y in [1, 3] => overlap x in [0, 1], y in [1.5, 2.5] = 1.0 m²
const baseLayers: LayerVisibility = {
  scenery: true,
  furniture: true,
  lighting: true,
  coordinates: false,
  grid: true,
  snapToGrid: true,
  showChanges: false,
  categoryOutlines: true,
};

const placementsOverlap: StagePlacement[] = [
  { instanceId: 'table-1', elementId: propTable.id, x: 0, y: 2, z: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1, visible: true, zOrder: 1 },
  { instanceId: 'chair-1', elementId: propChair.id, x: 4.5, y: 4, z: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1, visible: true, zOrder: 2 },
  { instanceId: 'wash-1', elementId: lightWash.id, x: 1.0, y: 2, z: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1, visible: true, zOrder: 3 },
];

const analysis1 = computeLightingIntersections(placementsOverlap, catalogMap, baseLayers);
assert(analysis1.intersections.length === 1, 'Detects exact single intersection between wash-1 and table-1 (ignores distant chair-1)');
assert(
  Math.abs(analysis1.intersections[0].overlapAreaSqM - 1.0) < 0.02,
  `Overlap area matches geometry (expected ~1.00 m², got ${analysis1.intersections[0].overlapAreaSqM})`
);
assert(analysis1.illuminatedPropIds.has('table-1'), 'table-1 is marked as illuminated');
assert(!analysis1.illuminatedPropIds.has('chair-1'), 'chair-1 outside beam is not marked as illuminated');
assert(
  analysis1.illuminatedPropsByLightId.get('wash-1')?.[0]?.propId === 'table-1',
  'illuminatedPropsByLightId indexes table-1 under wash-1'
);
assert(
  analysis1.lightsByPropId.get('table-1')?.[0]?.lightId === 'wash-1',
  'lightsByPropId indexes wash-1 under table-1'
);

// 3. Circular spotlight & rotated prop intersection
const placementsCircle: StagePlacement[] = [
  { instanceId: 'table-rot', elementId: propTable.id, x: 0, y: 2, z: 0, rotation: 45, scaleX: 1, scaleY: 1, opacity: 1, visible: true, zOrder: 1 },
  { instanceId: 'spot-1', elementId: lightCircle.id, x: 0.4, y: 2.2, z: 0, rotation: 0, scaleX: 1, scaleY: 1, opacity: 1, visible: true, zOrder: 2 },
];
const analysisCircle = computeLightingIntersections(placementsCircle, catalogMap, baseLayers);
assert(analysisCircle.intersections.length === 1, 'Circular spotlight intersects rotated prop cleanly');
assert(analysisCircle.intersections[0].polygon.length >= 4, 'Circular intersection polygon has >= 4 vertices');
assert(analysisCircle.intersections[0].overlapAreaSqM > 0.5, 'Circular intersection has positive overlap area');

// 4. Layer visibility hides lighting intersections when lighting layer is toggled off
const hiddenLightLayers = applyLayerVisibilityPatch(
  baseLayers,
  toggleCategoryVisibilityInLayers('lighting', baseLayers)
);
assert(!isCategoryVisibleInLayers('lighting', hiddenLightLayers), 'toggleCategoryVisibilityInLayers disables lighting visibility');
const analysisHidden = computeLightingIntersections(placementsOverlap, catalogMap, hiddenLightLayers);
assert(analysisHidden.intersections.length === 0, 'Hidden lighting layer yields zero visible intersections');

// 5. Category outline color configuration exists for lighting
assert(
  CATEGORY_OUTLINE_CONFIG.lighting.color === '#EAB308' && CATEGORY_OUTLINE_CONFIG.lighting.shortLabel === 'Світло',
  'CATEGORY_OUTLINE_CONFIG includes lighting category metadata'
);

// 6. Lighting zones never cause physical collisions or stage safety weight/boundary errors
const softCollisions = detectSoftCollisions(placementsOverlap, catalogMap);
assert(softCollisions.collidingIds.size === 0, 'detectSoftCollisions ignores lighting zones overlapping physical props');

const geomCollisions = findCollidingInstances(placementsOverlap, catalogMap);
assert(geomCollisions.size === 0, 'findCollidingInstances ignores lighting zones overlapping physical props');

const tightStage: StageDimensions = {
  width: 6,
  depth: 5,
  prosceniumWidth: 5,
  wingsWidth: 1,
  apronDepth: 1,
  rearDepth: 1,
  gridStep: 0.5,
  snapToGrid: true,
  maxTotalWeightKg: 50,
  maxHeightZ: 3,
};

const heavyOutsideSpot: StagePlacement = {
  instanceId: 'wash-edge',
  elementId: lightWash.id,
  x: 10, // way outside wings
  y: 2,
  z: 8, // above maxHeightZ
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  visible: true,
  zOrder: 4,
};

const safetyReport = computeStageSafetyReport(
  [...placementsOverlap, heavyOutsideSpot],
  catalogMap,
  tightStage,
  DEFAULT_STAGECRAFT_SETTINGS.physicsSafety
);
assert(
  safetyReport.boundaryViolations.every((v) => v.instanceId !== 'wash-edge'),
  'computeStageSafetyReport skips boundary warnings for lighting zones'
);
assert(!safetyReport.heightLimitExceeded, 'computeStageSafetyReport skips height limit checks for lighting zones');

const guardResult = guardPlacementLimit(
  lightWash,
  8,
  placementsOverlap,
  catalogMap,
  tightStage,
  DEFAULT_STAGECRAFT_SETTINGS.physicsSafety
);
assert(guardResult.allowed, 'guardPlacementLimit allows lighting zones regardless of stage height/weight limits');

// 7. Spotlight illumination radius circles & rotation throw calculations
const directedSpot: SceneryItem = {
  id: 'light-directed-test',
  name: 'Направлений прожектор тест',
  category: 'lighting',
  shape: 'circle',
  width: 2.0,
  depth: 2.0,
  height: 0.1,
  color: '#FBBF24',
  weight: 0,
  defaultLightRadius: 1.5,
  defaultBeamOffset: 2.0,
};

const radiusCatalogMap = new Map<string, SceneryItem>([
  ...catalogMap.entries(),
  [directedSpot.id, directedSpot],
]);

const directed0: StagePlacement = {
  instanceId: 'dir-1',
  elementId: directedSpot.id,
  x: 1,
  y: 2,
  z: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  visible: true,
  zOrder: 10,
};

const spec0 = getSpotlightRadiusSpec(directed0, directedSpot);
assert(
  Math.abs(spec0.radius - 1.5) < 1e-4 &&
    Math.abs(spec0.centerX - 1) < 1e-4 &&
    Math.abs(spec0.centerY - 4) < 1e-4,
  'getSpotlightRadiusSpec projects beam center +2m along +Y at rotation 0°'
);

const spec90 = getSpotlightRadiusSpec({ ...directed0, rotation: 90 }, directedSpot);
assert(
  Math.abs(spec90.centerX - 3) < 1e-4 && Math.abs(spec90.centerY - 2) < 1e-4,
  'getSpotlightRadiusSpec projects beam center +2m along +X at rotation 90°'
);

const spec180 = getSpotlightRadiusSpec({ ...directed0, rotation: 180 }, directedSpot);
assert(
  Math.abs(spec180.centerX - 1) < 1e-4 && Math.abs(spec180.centerY - 0) < 1e-4,
  'getSpotlightRadiusSpec projects beam center -2m along Y at rotation 180°'
);

const spec270 = getSpotlightRadiusSpec({ ...directed0, rotation: 270 }, directedSpot);
assert(
  Math.abs(spec270.centerX - -1) < 1e-4 && Math.abs(spec270.centerY - 2) < 1e-4,
  'getSpotlightRadiusSpec projects beam center -2m along X at rotation 270°'
);

const specCustom = getSpotlightRadiusSpec(
  { ...directed0, lightRadius: 0.05, lightBeamOffset: -1 },
  directedSpot
);
assert(
  specCustom.radius === 0.2 && specCustom.beamOffset === 0,
  'getSpotlightRadiusSpec clamps minimum radius (0.2m) and non-negative beam offset'
);

// 8. Exact analytical circle-circle intersection area checks
assert(computeCircleIntersectionArea(1.5, 1.5, 4.0) === 0, 'Disjoint circles have 0 overlap area');
assert(
  Math.abs(computeCircleIntersectionArea(2.0, 1.0, 0.5) - Math.PI * 1.0) < 1e-4,
  'Contained smaller circle returns exact π·r² area'
);
const unitLensExpected = (2 * Math.PI) / 3 - Math.sqrt(3) / 2;
assert(
  Math.abs(computeCircleIntersectionArea(1.0, 1.0, 1.0) - unitLensExpected) < 1e-4,
  'Partially overlapping unit circles match analytical Vesica Piscis lens area'
);

// 9. Spotlight-to-spotlight overlap reacts live to coordinate and rotation changes
const spotA: StagePlacement = {
  instanceId: 'spot-a',
  elementId: lightCircle.id,
  x: 0,
  y: 2,
  z: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  visible: true,
  zOrder: 1,
  lightRadius: 1.5,
};
const spotB: StagePlacement = {
  instanceId: 'spot-b',
  elementId: lightCircle.id,
  x: 2.0,
  y: 2,
  z: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  visible: true,
  zOrder: 2,
  lightRadius: 1.5,
};
const radiusOverlapClose = computeLightingRadiusOverlaps([spotA, spotB], radiusCatalogMap, baseLayers);
assert(
  radiusOverlapClose.circles.length === 2 && radiusOverlapClose.lightOverlaps.length === 1,
  'Two overlapping spotlight radius circles produce a single spotlight overlap zone'
);
assert(
  radiusOverlapClose.overlapsByLightId.get('spot-a')?.[0]?.otherLightId === 'spot-b' &&
    radiusOverlapClose.overlapsByLightId.get('spot-b')?.[0]?.otherLightId === 'spot-a',
  'overlapsByLightId bidirectionally links both overlapping spotlights'
);

// Move spotB far away -> overlap vanishes
const radiusOverlapMovedAway = computeLightingRadiusOverlaps(
  [spotA, { ...spotB, x: 5.5 }],
  radiusCatalogMap,
  baseLayers
);
assert(
  radiusOverlapMovedAway.lightOverlaps.length === 0,
  'Moving spotlight coordinates apart clears radius overlap automatically'
);

// Rotate offset beam spotlight from 0° (+Y) to 90° (+X) onto distant target spot & prop
const swivelingLight: StagePlacement = {
  instanceId: 'swivel-spot',
  elementId: directedSpot.id,
  x: 0,
  y: 2,
  z: 0,
  rotation: 0, // beam center at (0, 4)
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  visible: true,
  zOrder: 3,
  lightRadius: 1.4,
  lightBeamOffset: 2.0,
};
const targetSpotRight: StagePlacement = {
  instanceId: 'right-spot',
  elementId: lightCircle.id,
  x: 3.8,
  y: 2,
  z: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  visible: true,
  zOrder: 4,
  lightRadius: 1.0,
};
const propRight: StagePlacement = {
  instanceId: 'chair-right',
  elementId: propChair.id,
  x: 1.8,
  y: 2,
  z: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  opacity: 1,
  visible: true,
  zOrder: 1,
};

const beforeRotate = computeLightingRadiusOverlaps(
  [swivelingLight, targetSpotRight, propRight],
  radiusCatalogMap,
  baseLayers
);
assert(
  beforeRotate.lightOverlaps.length === 0 && beforeRotate.propOverlaps.length === 0,
  'Before rotating swivel spotlight, its forward circle avoids target spot and chair'
);

const afterRotate = computeLightingRadiusOverlaps(
  [{ ...swivelingLight, rotation: 90 }, targetSpotRight, propRight],
  radiusCatalogMap,
  baseLayers
);
assert(
  afterRotate.lightOverlaps.length === 1 &&
    afterRotate.propHitsByLightId.get('swivel-spot')?.[0]?.propId === 'chair-right' &&
    Boolean(afterRotate.lightsByPropId.get('chair-right')?.some((l) => l.lightId === 'swivel-spot')),
  'Rotating spotlight to 90° moves its radius circle onto neighbor spotlight and prop'
);

// 10. Dedicated lightingRadius toggle hides radius circles while preserving lighting visibility
const disabledRadiusLayers: LayerVisibility = { ...baseLayers, lightingRadius: false };
assert(!isLightingRadiusVisible(disabledRadiusLayers), 'isLightingRadiusVisible returns false when lightingRadius is disabled');
assert(!isLightingRadiusVisible(hiddenLightLayers), 'isLightingRadiusVisible returns false when lighting layer itself is disabled');
const suppressedRadius = computeLightingRadiusOverlaps([spotA, spotB], radiusCatalogMap, disabledRadiusLayers);
assert(
  suppressedRadius.circles.length === 0 && suppressedRadius.lightOverlaps.length === 0,
  'computeLightingRadiusOverlaps returns empty results when lightingRadius layer is off'
);

console.log(`\nLighting Zones Test Results: ${passed} / ${total} Passed!\n`);
