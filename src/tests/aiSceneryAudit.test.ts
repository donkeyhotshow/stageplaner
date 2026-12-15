import { parseSemanticScenery } from '../utils/aiSceneryParser';
import { canObjectsStack, detectSoftCollisions } from '../utils/CollisionEngine';
import { computeSceneDifference } from '../utils/geometry';
import { SceneryItem, StagePlacement, StageScene } from '../types';

let passedTests = 0;
let totalTests = 0;

function assert(condition: boolean, testName: string, details?: any) {
  totalTests++;
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passedTests++;
  } else {
    console.error(`  ❌ FAIL: ${testName}`);
    if (details) console.error('     Details:', details);
    process.exitCode = 1;
  }
}

console.log('\n======================================================');
console.log('🧪 RUNNING PRODUCTION AUDIT TEST SUITE: StageCraft AI');
console.log('======================================================\n');

// -------------------------------------------------------------------
// TEST GROUP 1: User Scenarios A-E (Semantic Parsing & Engineering Specs)
// -------------------------------------------------------------------
console.log('--- GROUP 1: Real User Scenarios A - E ---');

// Scenario A: "Большой дубовый стол 2.2 × 1 м"
const [itemA] = parseSemanticScenery("Большой дубовый стол 2.2 × 1 м");
assert(itemA.category === 'furniture', 'Scenario A: category must be furniture', itemA);
assert(itemA.width === 2.2, 'Scenario A: width must be exactly 2.2m', itemA.width);
assert(itemA.depth === 1.0, 'Scenario A: depth must be exactly 1.0m', itemA.depth);
assert(itemA.material === 'дуб', 'Scenario A: material must be дуб', itemA.material);
assert(itemA.weight >= 50, 'Scenario A: weight must be heavy (>= 50kg)', itemA.weight);
assert(itemA.isPlatform === false || itemA.isPlatform === undefined, 'Scenario A: table is not a platform');

// Scenario B: "Помост 3 × 2 м высотой 0.8 м"
const [itemB] = parseSemanticScenery("Помост 3 × 2 м высотой 0.8 м для хора");
assert(itemB.category === 'structure', 'Scenario B: category must be structure', itemB);
assert(itemB.isPlatform === true, 'Scenario B: isPlatform must be true', itemB.isPlatform);
assert(itemB.platformHeight === 0.8, 'Scenario B: platformHeight must be 0.8m', itemB.platformHeight);
assert(itemB.width === 3.0, 'Scenario B: width must be 3.0m', itemB.width);
assert(itemB.depth === 2.0, 'Scenario B: depth must be 2.0m', itemB.depth);
assert(itemB.height === 0.8, 'Scenario B: height must be 0.8m', itemB.height);
assert(itemB.zElevation === 0, 'Scenario B: platform rests on stage floor (zElevation = 0)', itemB.zElevation);

// Scenario C: "Стул на помосте высотой 0.8 м"
const [itemC] = parseSemanticScenery("Стул на помосте высотой 0.8 м");
assert(itemC.category === 'furniture', 'Scenario C: chair on platform must be furniture (NOT structure)', itemC.category);
assert(itemC.isPlatform === false || itemC.isPlatform === undefined, 'Scenario C: chair itself is NOT a platform', itemC.isPlatform);
assert(itemC.zElevation === 0.8, 'Scenario C: chair must have zElevation = 0.8m', itemC.zElevation);

// Scenario D: "Красная бархатная кулиса 4 × 1 м"
const [itemD] = parseSemanticScenery("Красная бархатная кулиса 4 × 1 м");
assert(itemD.category === 'textile', 'Scenario D: category must be textile', itemD.category);
assert(itemD.material === 'оксамит', 'Scenario D: material must be velvet/оксамит', itemD.material);
assert(itemD.color === '#991b1b', 'Scenario D: color must be red/crimson velvet hex', itemD.color);
assert(itemD.height === 4.0, 'Scenario D: curtain height must be 4.0m', itemD.height);
assert(itemD.shape === 'line', 'Scenario D: textile shape must be line', itemD.shape);

// Scenario E: "Тяжёлый каменный трон"
const [itemE] = parseSemanticScenery("Тяжёлый каменный трон");
assert(itemE.category === 'furniture', 'Scenario E: throne must be furniture', itemE.category);
assert(itemE.material === 'камінь', 'Scenario E: material must be stone/камінь', itemE.material);
assert(itemE.weight >= 120, 'Scenario E: heavy stone throne must be >= 120kg', itemE.weight);
assert(itemE.color === '#475569', 'Scenario E: stone color must be slate/stone gray', itemE.color);

// -------------------------------------------------------------------
// TEST GROUP 2: Edge Cases & Dimensional Clamping
// -------------------------------------------------------------------
console.log('\n--- GROUP 2: Edge Cases & Clamping ---');

// Extreme dimensions clamped
const [itemExtreme] = parseSemanticScenery("Гігантська стіна 45 × 30 м");
assert(itemExtreme.width <= 12.0, 'Extreme dimensions: width clamped to <= 12m', itemExtreme.width);
assert(itemExtreme.depth <= 12.0, 'Extreme dimensions: depth clamped to <= 12m', itemExtreme.depth);

// Round shape detection
const [itemCircle] = parseSemanticScenery("Круглий обідній стіл діаметром 1.5м");
assert(itemCircle.shape === 'circle', 'Shape: round table detected as circle', itemCircle.shape);

// AI metadata fields
assert(itemA.generatedByAI === true, 'Metadata: generatedByAI flag is set');
assert(typeof itemA.sourcePrompt === 'string' && itemA.sourcePrompt.length > 0, 'Metadata: sourcePrompt is recorded');
assert(itemA.id.startsWith('ai-'), 'ID: unique AI id prefix generated');

// -------------------------------------------------------------------
// TEST GROUP 3: CollisionEngine & Platform Stacking
// -------------------------------------------------------------------
console.log('\n--- GROUP 3: CollisionEngine Platform Stacking ---');

const platformCatalogItem: SceneryItem = {
  id: 'platform-1',
  name: 'Поміст 3х2м',
  category: 'structure',
  width: 3.0,
  depth: 2.0,
  height: 0.8,
  isPlatform: true,
  platformHeight: 0.8,
  weight: 60,
  color: '#475569',
};

const chairCatalogItem: SceneryItem = {
  id: 'chair-1',
  name: 'Стілець',
  category: 'furniture',
  width: 0.6,
  depth: 0.6,
  height: 0.9,
  isPlatform: false,
  weight: 6,
  color: '#92400e',
};

const platformPlacement: StagePlacement = {
  instanceId: 'inst-platform',
  elementId: 'platform-1',
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
};

// Chair placed ON the platform at elevation Z = 0.8m
const chairOnPlatformPlacement: StagePlacement = {
  instanceId: 'inst-chair-on-platform',
  elementId: 'chair-1',
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0.8,
  opacity: 1,
  visible: true,
  zOrder: 2,
};

const canStack = canObjectsStack(
  platformPlacement,
  platformCatalogItem,
  chairOnPlatformPlacement,
  chairCatalogItem
);
assert(canStack === true, 'CollisionEngine: chair on platform canObjectsStack must be TRUE (no collision)');

const catalogMap = new Map<string, SceneryItem>([
  ['platform-1', platformCatalogItem],
  ['chair-1', chairCatalogItem],
]);

const collisionResultStacked = detectSoftCollisions(
  [platformPlacement, chairOnPlatformPlacement],
  catalogMap,
  { triggerHapticsOnNew: false }
);
assert(collisionResultStacked.collidingIds.size === 0, 'CollisionEngine: detectSoftCollisions has 0 colliding objects when stacked on platform');

// Two chairs at same position on floor Z=0 (must collide!)
const chairFloorA: StagePlacement = {
  instanceId: 'chair-a',
  elementId: 'chair-1',
  x: 1.0,
  y: 1.0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
};

const chairFloorB: StagePlacement = {
  instanceId: 'chair-b',
  elementId: 'chair-1',
  x: 1.1,
  y: 1.1,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 2,
};

const collisionResultOverlap = detectSoftCollisions(
  [chairFloorA, chairFloorB],
  catalogMap,
  { triggerHapticsOnNew: false }
);
assert(collisionResultOverlap.collidingIds.has('chair-a') && collisionResultOverlap.collidingIds.has('chair-b'), 'CollisionEngine: overlapping chairs on stage floor detect soft collision');

// -------------------------------------------------------------------
// TEST GROUP 4: Scene Difference with AI-generated object
// -------------------------------------------------------------------
console.log('\n--- GROUP 4: Scene Difference Computation ---');

const scene1: StageScene = {
  id: 'scene-1',
  pictureId: 'pic-1',
  number: 'Сцена 1',
  title: 'Початок',
  description: '',
  durationSec: 10,
  sceneryProps: [platformPlacement],
  actors: [],
};

const scene2: StageScene = {
  id: 'scene-2',
  pictureId: 'pic-1',
  number: 'Сцена 2',
  title: 'Дія',
  description: '',
  durationSec: 15,
  sceneryProps: [platformPlacement, chairOnPlatformPlacement],
  actors: [],
};

const diff = computeSceneDifference(scene1, scene2);
assert(diff.sceneryAdded.length === 1, 'SceneDiff: exactly 1 new scenery item added in scene 2');
assert(diff.sceneryAdded[0].instanceId === 'inst-chair-on-platform', 'SceneDiff: added item is the chair');
assert(diff.sceneryRemoved.length === 0, 'SceneDiff: 0 items removed');
assert(diff.sceneryMoved.length === 0, 'SceneDiff: 0 items moved');

console.log('\n======================================================');
console.log(`📊 SUMMARY: ${passedTests} / ${totalTests} TESTS PASSED!`);
console.log('======================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}
