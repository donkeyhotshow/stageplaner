import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { computeAutoCenteredViewport } from '../hooks/canvas/useCanvasViewport';
import { clampContextMenuPosition } from '../components/canvas/StageContextMenu';
import {
  computeSmartSnap as reexportedSmartSnap,
  computeGroupSmartSnap as reexportedGroupSmartSnap,
  getPlacementBounds as reexportedBounds,
} from '../components/StageCanvas';
import {
  computeSmartSnap,
  computeGroupSmartSnap,
  getPlacementBounds,
} from '../utils/smartAlignment';

function testAutoCenteredViewport() {
  const dims = {
    width: 14,
    depth: 10,
    height: 7,
    apronDepth: 2,
    wingsWidth: 3,
    rearDepth: 2,
    prosceniumWidth: 12,
    gridStep: 0.5,
    snapToGrid: true,
    unit: 'm' as const,
  };

  // Full HD central canvas (~1554x968)
  const fhd = computeAutoCenteredViewport(1554, 968, dims);
  assert.ok(fhd.scale >= 16 && fhd.scale <= 42, `FHD scale clamped in [16,42], got ${fhd.scale}`);
  assert.equal(fhd.pan.x, 0, 'X pan centers stage horizontally');
  assert.ok(fhd.pan.y > 0, `Y pan offsets plaster line downward to center stage (${fhd.pan.y})`);

  // Compact laptop (~914x608)
  const laptop = computeAutoCenteredViewport(914, 608, dims);
  assert.ok(laptop.scale >= 16 && laptop.scale <= 42);
  assert.equal(laptop.pan.x, 0);

  // Mobile viewport (390x732) clamps to safe minimum scale
  const mobile = computeAutoCenteredViewport(390, 732, dims);
  assert.ok(mobile.scale >= 16 && mobile.scale <= 42, `Mobile scale valid (${mobile.scale})`);
  assert.equal(mobile.pan.x, 0);
}

function testClampContextMenuPosition() {
  // Bottom-right overflow on 1280x720 must clamp inside 12px margin
  const clamped = clampContextMenuPosition(1260, 700, 260, 440, 1280, 720);
  assert.equal(clamped.left, 1280 - 260 - 12);
  assert.equal(clamped.top, 720 - 440 - 12);

  // Negative/edge coordinates must clamp to >= 12px
  const topLeft = clampContextMenuPosition(-20, 0, 244, 328, 1024, 768);
  assert.equal(topLeft.left, 12);
  assert.equal(topLeft.top, 12);
}

function testSmartAlignmentReexportsAndArchitecture() {
  assert.equal(reexportedSmartSnap, computeSmartSnap);
  assert.equal(reexportedGroupSmartSnap, computeGroupSmartSnap);
  assert.equal(reexportedBounds, getPlacementBounds);

  const stageCanvasCode = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/StageCanvas.tsx'),
    'utf8'
  );
  const lineCount = stageCanvasCode.split('\n').length;
  assert.ok(lineCount < 3000, `StageCanvas.tsx decomposed below 3000 lines (now ${lineCount})`);

  const expectedModules = [
    'src/utils/smartAlignment.ts',
    'src/hooks/canvas/useCanvasViewport.ts',
    'src/hooks/canvas/useMarqueeSelection.ts',
    'src/hooks/canvas/useRulerTool.ts',
    'src/hooks/canvas/useCanvasDragAndTransform.ts',
    'src/components/canvas/StageBlueprintSvg.tsx',
    'src/components/canvas/StageDiffOverlaySvg.tsx',
    'src/components/canvas/StageSceneryLayerSvg.tsx',
    'src/components/canvas/LightingOverlaySvg.tsx',
    'src/components/canvas/SmartGuidesOverlaySvg.tsx',
    'src/components/canvas/SelectionGizmoSvg.tsx',
    'src/components/canvas/StageContextMenu.tsx',
  ];

  for (const rel of expectedModules) {
    assert.ok(fs.existsSync(path.resolve(process.cwd(), rel)), `Missing Phase 2 module: ${rel}`);
  }

  const contextMenuCode = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/canvas/StageContextMenu.tsx'),
    'utf8'
  );
  assert.ok(contextMenuCode.includes('COMMAND_REGISTRY'), 'StageContextMenu uses COMMAND_REGISTRY');
  assert.ok(contextMenuCode.includes('useEscapeLayer'), 'StageContextMenu binds Escape layer');
  assert.ok(
    !stageCanvasCode.includes('QuickRadialMenu'),
    'StageCanvas should use unified StageContextMenu instead of dual QuickRadialMenu'
  );
}

testAutoCenteredViewport();
testClampContextMenuPosition();
testSmartAlignmentReexportsAndArchitecture();
console.log('✓ phase2Canvas tests passed');
