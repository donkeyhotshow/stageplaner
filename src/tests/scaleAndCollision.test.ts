/**
 * StageCraft Pro — Scale & Collision Protection Test Suite
 * Validates scaleX and scaleY modifications, proportional scaling,
 * and collision detection prevention in accordance with CAD/Apple HIG standards.
 */

import { StagePlacement, SceneryItem } from '../types';
import { detectSoftCollisions } from '../utils/CollisionEngine';

console.log('======================================================');
console.log('🧪 RUNNING SCALE CONTROLS & COLLISION TEST SUITE');
console.log('======================================================');

const mockCatalog: SceneryItem[] = [
  {
    id: 'sc-table',
    name: 'Круглий стіл',
    category: 'furniture',
    width: 1.8,
    depth: 1.8,
    height: 0.8,
    weight: 25,
    color: '#B68453',
  },
  {
    id: 'sc-chair',
    name: 'Стілець',
    category: 'furniture',
    width: 0.6,
    depth: 0.6,
    height: 0.9,
    weight: 6,
    color: '#8C5C2E',
  },
  {
    id: 'sc-platform',
    name: 'Поміст 2х1',
    category: 'structure',
    isPlatform: true,
    platformHeight: 0.4,
    width: 2.0,
    depth: 1.0,
    height: 0.4,
    weight: 40,
    color: '#334155',
  },
];

const catalogMap = new Map<string, SceneryItem>();
mockCatalog.forEach((c) => catalogMap.set(c.id, c));

let passed = 0;
let failed = 0;

function assert(condition: boolean, desc: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${desc}`);
    passed++;
  } else {
    console.error(`  ❌ FAIL: ${desc}`);
    failed++;
  }
}

// -----------------------------------------------------------------
// GROUP 1: Scale Proportions (Ratio Lock)
// -----------------------------------------------------------------
console.log('\n--- GROUP 1: Proportional Scaling Logic ---');

// Case 1.1: 1:1 initial ratio
const initialPlacement: StagePlacement = {
  instanceId: 'inst-table',
  elementId: 'sc-table',
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1.0,
  scaleY: 1.0,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
};

// Simulate scaleX modification with lockRatio = true
const targetScaleX = 1.5;
const ratio1 = (initialPlacement.scaleY || 1) / (initialPlacement.scaleX || 1);
const computedScaleY = Number((targetScaleX * ratio1).toFixed(2));
assert(computedScaleY === 1.5, `Modifying scaleX from 1.0 -> 1.5 maintains 1:1 ratio: scaleY is ${computedScaleY}`);

// Case 1.2: Anisotropic non-square object (e.g. scaleX = 1.0, scaleY = 2.0)
const asymmetricPlacement: StagePlacement = {
  ...initialPlacement,
  scaleX: 1.0,
  scaleY: 2.0,
};
const ratioAsym = (asymmetricPlacement.scaleY || 1) / (asymmetricPlacement.scaleX || 1); // 2.0
const newScaleX = 0.5;
const asymScaleY = Number((newScaleX * ratioAsym).toFixed(2));
assert(asymScaleY === 1.0, `Anisotropic ratio 1:2 preserved when scaleX=0.5: scaleY is ${asymScaleY}`);

// Case 1.3: Reverse calculation when editing scaleY with lockRatio = true
const targetScaleY = 3.0;
const invRatio = (asymmetricPlacement.scaleX || 1) / (asymmetricPlacement.scaleY || 1); // 0.5
const computedScaleX = Number((targetScaleY * invRatio).toFixed(2));
assert(computedScaleX === 1.5, `Editing scaleY to 3.0 updates scaleX to ${computedScaleX} (preserving 2:1 ratio)`);

// -----------------------------------------------------------------
// GROUP 2: Collision Detection on Scale Modification
// -----------------------------------------------------------------
console.log('\n--- GROUP 2: Collision Engine Scale Awareness ---');

// Place table at (0, 0) and chair at (1.5, 0).
// At scale 1.0: table width is 1.8 (half-extent 0.9m), chair is at 1.5m (half-extent 0.3m -> edge at 1.2m).
// Distance between centers is 1.5m. Distance between edges is 1.5 - (0.9 + 0.3) = 0.3m gap. No collision!
const tablePlacement: StagePlacement = {
  instanceId: 'inst-table-1',
  elementId: 'sc-table',
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1.0,
  scaleY: 1.0,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
};

const chairPlacement: StagePlacement = {
  instanceId: 'inst-chair-1',
  elementId: 'sc-chair',
  x: 1.5,
  y: 0,
  rotation: 0,
  scaleX: 1.0,
  scaleY: 1.0,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 2,
};

const initialStage = [tablePlacement, chairPlacement];
const initialCollision = detectSoftCollisions(initialStage, catalogMap, { triggerHapticsOnNew: false });
assert(
  !initialCollision.collidingIds.has(tablePlacement.instanceId),
  'At scale 1.0x, table and chair do not collide (0.3m clear gap)'
);

// Scale up table to 1.5x:
// Table width becomes 1.8 * 1.5 = 2.7m (half-extent 1.35m).
// Chair edge is at 1.5 - 0.3 = 1.2m.
// Table edge (1.35m) overlaps chair edge (1.2m) by 0.15m!
const scaledUpTable: StagePlacement = {
  ...tablePlacement,
  scaleX: 1.5,
  scaleY: 1.5,
};

const collidingStage = [scaledUpTable, chairPlacement];
const scaledCollision = detectSoftCollisions(collidingStage, catalogMap, { triggerHapticsOnNew: false });
assert(
  scaledCollision.collidingIds.has(tablePlacement.instanceId),
  'Scaling table up to 1.5x correctly triggers collision detection with adjacent chair'
);
assert(
  scaledCollision.collidingIds.has(chairPlacement.instanceId),
  'Adjacent chair is also flagged in the collision result'
);

// Group 3: Shrinking down escapes collision
console.log('\n--- GROUP 3: Shrinking Down Escapes Collision ---');

const shrunkTable: StagePlacement = {
  ...tablePlacement,
  scaleX: 0.8,
  scaleY: 0.8,
};
const shrunkStage = [shrunkTable, chairPlacement];
const shrunkCollision = detectSoftCollisions(shrunkStage, catalogMap, { triggerHapticsOnNew: false });
assert(
  !shrunkCollision.collidingIds.has(tablePlacement.instanceId),
  'Scaling table down to 0.8x leaves ample clearance and eliminates collision'
);

// Group 4: Platform vertical stacking exemption with scale
console.log('\n--- GROUP 4: Vertical Stacking with Scale ---');

// Object placed on top of platform at z = 0.4
const platformPlacement: StagePlacement = {
  instanceId: 'inst-plat-1',
  elementId: 'sc-platform',
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1.0,
  scaleY: 1.0,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
};

const tableOnPlatform: StagePlacement = {
  instanceId: 'inst-table-plat',
  elementId: 'sc-table',
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1.2,
  scaleY: 1.2,
  z: 0.4, // resting on top of platform
  opacity: 1,
  visible: true,
  zOrder: 2,
};

const stackedStage = [platformPlacement, tableOnPlatform];
const stackedCollision = detectSoftCollisions(stackedStage, catalogMap, { triggerHapticsOnNew: false });
assert(
  !stackedCollision.collidingIds.has(tableOnPlatform.instanceId),
  'Scaled object resting on platform respects vertical stacking rule (no false collision)'
);

console.log('\n======================================================');
console.log(`📊 RESULTS: ${passed} / ${passed + failed} TESTS PASSED`);
console.log('======================================================');

if (failed > 0) {
  process.exit(1);
} else {
  process.exit(0);
}
