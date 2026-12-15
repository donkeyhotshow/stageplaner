import { 
  normalizeProjectMasterScenery, 
  composeScenePlacements, 
  detachMasterObjectForScene,
  reconcileProjectWithComposedScene,
  getMasterOverrideStatus,
  applyMasterScopedUpdate,
  resetMasterSceneOverride,
  toggleMasterLayerMembership,
} from '../utils/migration';
import { ProductionProject, StagePlacement, StageScene } from '../types';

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
console.log('🧪 RUNNING MASTER SCENERY AUDIT TEST SUITE (Milestone M1.1)');
console.log('======================================================\n');

// -------------------------------------------------------------------
// TEST 1: Backward Compatibility Migration
// -------------------------------------------------------------------
console.log('--- TEST 1: Legacy Project Migration & Deduplication ---');

const legacyMasterPortal: StagePlacement = {
  instanceId: 'inst-portal-global',
  elementId: 'sc-portal',
  name: 'Головний портал',
  x: 0,
  y: 0,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
  isMaster: true,
  layer: 'master',
};

const legacyChairScene1: StagePlacement = {
  instanceId: 'inst-chair-scene-1',
  elementId: 'sc-chair',
  name: 'Стілець сцени 1',
  x: -2,
  y: 1.5,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 2,
};

const legacyChairScene2: StagePlacement = {
  instanceId: 'inst-chair-scene-2',
  elementId: 'sc-chair',
  name: 'Стілець сцени 2',
  x: 2,
  y: 1.5,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 2,
};

// Legacy project where inst-portal-global was duplicated inside each scene's sceneryProps
const legacyProject: any = {
  version: '1.0.0',
  id: 'legacy-proj-1',
  title: 'Стара вистава',
  scenes: [
    {
      id: 'scene-1',
      number: 'Сцена 1',
      sceneryProps: [legacyMasterPortal, legacyChairScene1],
      actors: [],
    },
    {
      id: 'scene-2',
      number: 'Сцена 2',
      sceneryProps: [{ ...legacyMasterPortal }, legacyChairScene2],
      actors: [],
    },
    {
      id: 'scene-3',
      number: 'Сцена 3',
      sceneryProps: [{ ...legacyMasterPortal }],
      actors: [],
    },
  ],
};

const normalized = normalizeProjectMasterScenery(legacyProject);

assert(
  Array.isArray(normalized.masterScenery) && normalized.masterScenery.length === 1,
  'Root masterScenery has exactly 1 deduplicated master portal',
  normalized.masterScenery
);

assert(
  normalized.masterScenery![0]?.instanceId === 'inst-portal-global',
  'Master portal instanceId preserved in root masterScenery',
  normalized.masterScenery![0]?.instanceId
);

assert(
  normalized.scenes[0].sceneryProps.length === 1 &&
  normalized.scenes[0].sceneryProps[0].instanceId === 'inst-chair-scene-1',
  'Scene 1 sceneryProps contains only dynamic chair (portal removed)',
  normalized.scenes[0].sceneryProps
);

assert(
  normalized.scenes[1].sceneryProps.length === 1 &&
  normalized.scenes[1].sceneryProps[0].instanceId === 'inst-chair-scene-2',
  'Scene 2 sceneryProps contains only dynamic chair (portal removed)',
  normalized.scenes[1].sceneryProps
);

assert(
  normalized.scenes[2].sceneryProps.length === 0,
  'Scene 3 sceneryProps is empty of dynamic props (portal lifted to masterScenery)',
  normalized.scenes[2].sceneryProps
);

// -------------------------------------------------------------------
// TEST 2: Single Source of Truth (Modifying Master in Scene 1 propagates everywhere)
// -------------------------------------------------------------------
console.log('\n--- TEST 2: Single Source of Truth Across Scenes ---');

// Compose Scene 1, Scene 2, Scene 3 initially
const scene1Initial = composeScenePlacements(normalized.masterScenery, normalized.scenes[0].sceneryProps, 'scene-1');
const scene2Initial = composeScenePlacements(normalized.masterScenery, normalized.scenes[1].sceneryProps, 'scene-2');
const scene3Initial = composeScenePlacements(normalized.masterScenery, normalized.scenes[2].sceneryProps, 'scene-3');

assert(
  scene1Initial.find(p => p.instanceId === 'inst-portal-global')?.x === 0 &&
  scene2Initial.find(p => p.instanceId === 'inst-portal-global')?.x === 0 &&
  scene3Initial.find(p => p.instanceId === 'inst-portal-global')?.x === 0,
  'Initial master portal X coordinate is 0.0m across all scenes'
);

// Director moves the Master portal in Scene 1 to X = 3.5m, Y = -1.2m
const updatedMasterPortal: StagePlacement = {
  ...normalized.masterScenery![0],
  x: 3.5,
  y: -1.2,
};

const updatedProject: ProductionProject = {
  ...normalized,
  masterScenery: [updatedMasterPortal],
};

// Now inspect composed placements for Scene 2, Scene 3, and Scene 1 without manual re-syncing
const scene1After = composeScenePlacements(updatedProject.masterScenery, updatedProject.scenes[0].sceneryProps, 'scene-1');
const scene2After = composeScenePlacements(updatedProject.masterScenery, updatedProject.scenes[1].sceneryProps, 'scene-2');
const scene3After = composeScenePlacements(updatedProject.masterScenery, updatedProject.scenes[2].sceneryProps, 'scene-3');

const s1Portal = scene1After.find(p => p.instanceId === 'inst-portal-global');
const s2Portal = scene2After.find(p => p.instanceId === 'inst-portal-global');
const s3Portal = scene3After.find(p => p.instanceId === 'inst-portal-global');

assert(
  s1Portal?.x === 3.5 && s1Portal?.y === -1.2,
  'Scene 1 reflects updated master portal coordinates (X: 3.5, Y: -1.2)'
);

assert(
  s2Portal?.x === 3.5 && s2Portal?.y === -1.2,
  'Scene 2 AUTOMATICALLY reflects updated master portal coordinates without manual sync',
  s2Portal
);

assert(
  s3Portal?.x === 3.5 && s3Portal?.y === -1.2,
  'Scene 3 AUTOMATICALLY reflects updated master portal coordinates without manual sync',
  s3Portal
);

// -------------------------------------------------------------------
// TEST 3: Detach from Master for Scene N
// -------------------------------------------------------------------
console.log('\n--- TEST 3: Detach from Master for Specific Scene ---');

// Director detaches the portal in Scene 2
const { updatedProject: detachedProject, detachedPlacement } = detachMasterObjectForScene(
  updatedProject,
  'inst-portal-global',
  'scene-2'
);

assert(
  detachedPlacement !== null && detachedPlacement.isMaster === false && detachedPlacement.layer === 'scene',
  'Detached placement created with isMaster: false and layer: scene',
  detachedPlacement
);

// Verify Scene 2 now has the detached local clone
const scene2Detached = composeScenePlacements(
  detachedProject.masterScenery,
  detachedProject.scenes[1].sceneryProps,
  'scene-2'
);

const scene2Clones = scene2Detached.filter(p => p.elementId === 'sc-portal');
assert(
  scene2Clones.length === 1 && scene2Clones[0].isMaster === false,
  'Scene 2 renders only the detached local clone (not duplicated)',
  scene2Clones
);

// Verify Scene 1 and Scene 3 are completely untouched and STILL render the master portal!
const scene1Unchanged = composeScenePlacements(
  detachedProject.masterScenery,
  detachedProject.scenes[0].sceneryProps,
  'scene-1'
);

const scene3Unchanged = composeScenePlacements(
  detachedProject.masterScenery,
  detachedProject.scenes[2].sceneryProps,
  'scene-3'
);

const s1MasterPortal = scene1Unchanged.find(p => p.instanceId === 'inst-portal-global');
const s3MasterPortal = scene3Unchanged.find(p => p.instanceId === 'inst-portal-global');

assert(
  s1MasterPortal?.isMaster === true && s1MasterPortal?.x === 3.5,
  'Scene 1 retains global master portal untouched at X: 3.5',
  s1MasterPortal
);

assert(
  s3MasterPortal?.isMaster === true && s3MasterPortal?.x === 3.5,
  'Scene 3 retains global master portal untouched at X: 3.5',
  s3MasterPortal
);

// -------------------------------------------------------------------
// TEST 4: Unique Keys Guarantee (No duplicate instanceIds across Master + Scene Props)
// -------------------------------------------------------------------
console.log('\n--- TEST 4: Unique Keys Guarantee ---');

const masterWithDuplicates: StagePlacement[] = [
  { instanceId: 'inst-back-1', elementId: 'sc-backdrop', x: 0, y: 7.2, rotation: 0, scaleX: 1, scaleY: 1, z: 0, opacity: 1, visible: true, zOrder: 1, isMaster: true, layer: 'master' },
  { instanceId: 'inst-podium-1', elementId: 'sc-podium-large', x: 0, y: 2.0, rotation: 0, scaleX: 1, scaleY: 1, z: 0, opacity: 1, visible: true, zOrder: 2, isMaster: true, layer: 'master' },
];

const scenePropsWithDuplicateMaster: StagePlacement[] = [
  { instanceId: 'inst-back-1', elementId: 'sc-backdrop', x: 0, y: 7.2, rotation: 0, scaleX: 1, scaleY: 1, z: 0, opacity: 1, visible: true, zOrder: 1 },
  { instanceId: 'inst-podium-1', elementId: 'sc-podium-large', x: 0, y: 2.0, rotation: 0, scaleX: 1, scaleY: 1, z: 0, opacity: 1, visible: true, zOrder: 2 },
  { instanceId: 'inst-table-1', elementId: 'sc-table', x: -2, y: 1, rotation: 0, scaleX: 1, scaleY: 1, z: 0, opacity: 1, visible: true, zOrder: 3 },
];

const composed = composeScenePlacements(masterWithDuplicates, scenePropsWithDuplicateMaster, 'scene-test');
const ids = composed.map(p => p.instanceId);
const uniqueIds = new Set(ids);

assert(
  ids.length === uniqueIds.size,
  'composeScenePlacements guarantees strictly unique instanceId keys (no duplicate children)',
  { total: ids.length, unique: uniqueIds.size, ids }
);

assert(
  ids.filter(id => id === 'inst-back-1').length === 1,
  'inst-back-1 is present exactly once in composed placements'
);

assert(
  ids.filter(id => id === 'inst-podium-1').length === 1,
  'inst-podium-1 is present exactly once in composed placements'
);

// -------------------------------------------------------------------
// TEST 5: reconcileProjectWithComposedScene preserves other sceneOverrides on Undo/Redo
// -------------------------------------------------------------------
console.log('\n--- TEST 5: reconcileProjectWithComposedScene & Cross-Scene Overrides ---');

// Suppose scene-2 already detached/hid inst-portal-global (`visible: false` in scene-2).
// Now in scene-1, director deletes inst-portal-global, then presses Undo!
const s1Deleted = reconcileProjectWithComposedScene(
  detachedProject,
  'scene-1',
  scene1Unchanged.filter((p) => p.instanceId !== 'inst-portal-global')
);

const s1AfterDelete = composeScenePlacements(
  s1Deleted.masterScenery,
  s1Deleted.scenes[0].sceneryProps,
  'scene-1'
);
assert(
  !s1AfterDelete.some((p) => p.instanceId === 'inst-portal-global'),
  'Deleting master portal in scene-1 hides it in scene-1 via sceneOverrides'
);
assert(
  s1Deleted.masterScenery![0].sceneOverrides?.['scene-2']?.visible === false,
  'Deleting master portal in scene-1 preserves scene-2 sceneOverrides'
);

// Now press Undo in scene-1 (restore scene1Unchanged):
const s1Undone = reconcileProjectWithComposedScene(s1Deleted, 'scene-1', scene1Unchanged);
const s1AfterUndo = composeScenePlacements(
  s1Undone.masterScenery,
  s1Undone.scenes[0].sceneryProps,
  'scene-1'
);
assert(
  s1AfterUndo.some((p) => p.instanceId === 'inst-portal-global'),
  'Undo in scene-1 restores master portal visibility in scene-1'
);
assert(
  s1Undone.masterScenery![0].sceneOverrides?.['scene-2']?.visible === false,
  'Undo in scene-1 STILL preserves scene-2 hidden override without clobbering'
);

// Verify lock flags stay synchronized across normalizeProjectMasterScenery
const legacyLockedProj = normalizeProjectMasterScenery({
  ...legacyProject,
  masterScenery: [{ ...legacyMasterPortal, isLocked: true }],
});
assert(
  legacyLockedProj.masterScenery![0].isLocked === true &&
  legacyLockedProj.masterScenery![0].lock === true &&
  legacyLockedProj.masterScenery![0].locked === true,
  'normalizeProjectMasterScenery synchronizes isLocked, lock, and locked flags'
);

// -------------------------------------------------------------------
// TEST 6: Scoped Master Editing, Override Reset, Membership Toggle & Visual Hiding
// -------------------------------------------------------------------
console.log('\n--- TEST 6: Scoped Master Editing & Local Visual Hiding ---');

// Reset scene-2 override first or use updatedProject cleanly
const scopedStep1 = applyMasterScopedUpdate(
  updatedProject,
  'inst-portal-global',
  'scene-2',
  { x: -1.5, rotation: 15 },
  'scene'
);
const s2Overridden = composeScenePlacements(
  scopedStep1.masterScenery,
  scopedStep1.scenes[1].sceneryProps,
  'scene-2'
).find((p) => p.instanceId === 'inst-portal-global');
const s1BaseCheck = composeScenePlacements(
  scopedStep1.masterScenery,
  scopedStep1.scenes[0].sceneryProps,
  'scene-1'
).find((p) => p.instanceId === 'inst-portal-global');

assert(
  s2Overridden?.x === -1.5 && s2Overridden?.rotation === 15,
  'Scene-scoped Master update applies X=-1.5, rot=15 in scene-2'
);
assert(
  s1BaseCheck?.x === 3.5 && s1BaseCheck?.rotation === 0,
  'Scene-scoped Master update in scene-2 leaves scene-1 base values untouched'
);

const overrideStatus2 = getMasterOverrideStatus(scopedStep1.masterScenery, 'inst-portal-global', 'scene-2');
assert(
  overrideStatus2.hasSceneOverride === true &&
    overrideStatus2.overriddenKeys.includes('x') &&
    overrideStatus2.overriddenKeys.includes('rotation'),
  'getMasterOverrideStatus detects overridden fields (x, rotation) for scene-2'
);

// Toggling visual hidden (visible: false) in scene-2 keeps item in composed placements and preserves overrides on reconcile
const visuallyHiddenScene2 = composeScenePlacements(
  scopedStep1.masterScenery,
  scopedStep1.scenes[1].sceneryProps,
  'scene-2'
).map((p) => (p.instanceId === 'inst-portal-global' ? { ...p, visible: false } : p));

const afterVisualHide = reconcileProjectWithComposedScene(
  scopedStep1,
  'scene-2',
  visuallyHiddenScene2
);
const recomposedHiddenScene2 = composeScenePlacements(
  afterVisualHide.masterScenery,
  afterVisualHide.scenes[1].sceneryProps,
  'scene-2'
).find((p) => p.instanceId === 'inst-portal-global');

assert(
  recomposedHiddenScene2 !== undefined &&
    recomposedHiddenScene2.visible === false &&
    recomposedHiddenScene2.x === -1.5,
  'Visual eye-toggle (visible: false) keeps object present in scene-2 composed list and preserves local X=-1.5',
  recomposedHiddenScene2
);
assert(
  afterVisualHide.masterScenery![0].x === 3.5 && afterVisualHide.masterScenery![0].visible !== false,
  'Visual eye-toggle in scene-2 does not hide or overwrite base masterScenery for other scenes'
);

// Reset scene-2 override back to base production values
const afterReset = resetMasterSceneOverride(afterVisualHide, 'inst-portal-global', 'scene-2');
const s2AfterReset = composeScenePlacements(
  afterReset.masterScenery,
  afterReset.scenes[1].sceneryProps,
  'scene-2'
).find((p) => p.instanceId === 'inst-portal-global');
assert(
  s2AfterReset?.x === 3.5 && s2AfterReset?.visible === true && getMasterOverrideStatus(afterReset.masterScenery, 'inst-portal-global', 'scene-2').hasSceneOverride === false,
  'resetMasterSceneOverride restores base production X=3.5 and clears local override flag'
);

// Toggle membership: convert local chair in scene-1 into Master, then back to local
const promotedProj = toggleMasterLayerMembership(afterReset, 'inst-chair-scene-1', 'scene-1', true);
assert(
  promotedProj.masterScenery!.some((m) => m.instanceId === 'inst-chair-scene-1' && m.isMaster === true) &&
    !promotedProj.scenes[0].sceneryProps.some((p) => p.instanceId === 'inst-chair-scene-1'),
  'toggleMasterLayerMembership promotes local scene prop to masterScenery'
);

const demotedProj = toggleMasterLayerMembership(promotedProj, 'inst-chair-scene-1', 'scene-1', false);
assert(
  !demotedProj.masterScenery!.some((m) => m.instanceId === 'inst-chair-scene-1') &&
    demotedProj.scenes[0].sceneryProps.some((p) => p.instanceId === 'inst-chair-scene-1' && p.isMaster === false),
  'toggleMasterLayerMembership demotes master item back to local scene sceneryProps'
);

console.log('\n======================================================');
console.log(`📊 MASTER SCENERY TEST RESULTS: ${passedTests} / ${totalTests} PASSED`);
console.log('======================================================\n');

if (passedTests !== totalTests) {
  process.exit(1);
}

