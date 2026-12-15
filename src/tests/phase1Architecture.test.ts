import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ESCAPE_PRIORITY,
  registerEscapeLayer,
  dispatchTopEscapeLayer,
  getTopEscapeLayer,
  clearEscapeLayersForTest,
  routeEditorKeyDown,
} from '../utils/editorShortcutRouter';
import { buildShortcutCategoriesFromRegistry } from '../components/KeyboardShortcutsModal';
import { ALL_COMMANDS } from '../utils/commandRegistry';

function testDynamicShortcutsMirrorRegistry() {
  const categories = buildShortcutCategoriesFromRegistry();
  const flatIds = new Set(categories.flatMap((cat) => cat.shortcuts.map((item) => item.id)));

  for (const cmd of ALL_COMMANDS) {
    if (cmd.keys && cmd.keys.length > 0) {
      assert.ok(
        flatIds.has(cmd.id),
        `KeyboardShortcutsModal should include registered shortcut command ${cmd.id}`
      );
    }
  }
  assert.ok(flatIds.has('edit.escape'), 'Includes Escape stack documentation');
  assert.ok(flatIds.has('nudge.fine'), 'Includes tablet precision nudging');
}

function testEscapePriorityStack() {
  clearEscapeLayersForTest();
  const dismissed: string[] = [];

  const unsubSelection = registerEscapeLayer('selection', ESCAPE_PRIORITY.SELECTION, () =>
    dismissed.push('selection')
  );
  const unsubFocus = registerEscapeLayer('focus', ESCAPE_PRIORITY.FOCUS_MODE, () =>
    dismissed.push('focus')
  );
  const unsubTool = registerEscapeLayer('tool', ESCAPE_PRIORITY.ACTIVE_TOOL, () =>
    dismissed.push('tool')
  );
  const unsubPopover = registerEscapeLayer('popover', ESCAPE_PRIORITY.POPOVER, () =>
    dismissed.push('popover')
  );
  const unsubPalette = registerEscapeLayer('palette', ESCAPE_PRIORITY.PALETTE, () =>
    dismissed.push('palette')
  );
  const unsubModal = registerEscapeLayer('modal', ESCAPE_PRIORITY.MODAL, () =>
    dismissed.push('modal')
  );

  assert.equal(getTopEscapeLayer()?.id, 'modal');
  assert.equal(dispatchTopEscapeLayer(), true);
  assert.deepEqual(dismissed, ['modal']);

  unsubModal();
  assert.equal(getTopEscapeLayer()?.id, 'palette');
  dispatchTopEscapeLayer();
  assert.deepEqual(dismissed, ['modal', 'palette']);

  unsubPalette();
  assert.equal(getTopEscapeLayer()?.id, 'popover');
  dispatchTopEscapeLayer();
  assert.deepEqual(dismissed, ['modal', 'palette', 'popover']);

  unsubPopover();
  assert.equal(getTopEscapeLayer()?.id, 'tool');
  dispatchTopEscapeLayer();
  assert.deepEqual(dismissed, ['modal', 'palette', 'popover', 'tool']);

  unsubTool();
  assert.equal(getTopEscapeLayer()?.id, 'focus');
  dispatchTopEscapeLayer();
  assert.deepEqual(dismissed, ['modal', 'palette', 'popover', 'tool', 'focus']);

  unsubFocus();
  assert.equal(getTopEscapeLayer()?.id, 'selection');
  dispatchTopEscapeLayer();
  assert.deepEqual(dismissed, ['modal', 'palette', 'popover', 'tool', 'focus', 'selection']);

  unsubSelection();
  assert.equal(getTopEscapeLayer(), null);
  assert.equal(dispatchTopEscapeLayer(), false);

  // Same-priority LIFO ordering check
  const samePriorityLog: string[] = [];
  const u1 = registerEscapeLayer('popover-a', ESCAPE_PRIORITY.POPOVER, () =>
    samePriorityLog.push('popover-a')
  );
  const u2 = registerEscapeLayer('popover-b', ESCAPE_PRIORITY.POPOVER, () =>
    samePriorityLog.push('popover-b')
  );
  assert.equal(getTopEscapeLayer()?.id, 'popover-b');
  dispatchTopEscapeLayer();
  assert.deepEqual(samePriorityLog, ['popover-b']);
  u2();
  u1();
  clearEscapeLayersForTest();
}

function testRouteEditorKeyDown() {
  let activeTool: string = 'select';
  let rotated = 0;
  let prevented = false;

  const makeKeyEvent = (
    key: string,
    tagName = 'BODY',
    opts: { ctrlKey?: boolean; shiftKey?: boolean } = {}
  ) =>
    ({
      key,
      ctrlKey: Boolean(opts.ctrlKey),
      metaKey: false,
      shiftKey: Boolean(opts.shiftKey),
      altKey: false,
      target: { tagName, isContentEditable: false },
      preventDefault: () => {
        prevented = true;
      },
    }) as unknown as KeyboardEvent;

  const resTool = routeEditorKeyDown(makeKeyEvent('m'), {
    isModalOpen: false,
    isPaletteOpen: false,
    commandHandlers: {
      setTool: (t) => {
        activeTool = t;
      },
    },
    availabilityCtx: { selectedCount: 0 },
  });
  assert.equal(resTool, 'tool.marquee');
  assert.equal(activeTool, 'marquee');
  assert.equal(prevented, true);

  const resRotate = routeEditorKeyDown(makeKeyEvent('r'), {
    isModalOpen: false,
    isPaletteOpen: false,
    commandHandlers: {
      rotateSelected: (deg) => {
        rotated += deg;
      },
    },
    availabilityCtx: { selectedCount: 1, isAllLocked: false },
  });
  assert.equal(resRotate, 'edit.rotate90');
  assert.equal(rotated, 90);

  // Must ignore shortcuts while focus sits in input fields
  const resInput = routeEditorKeyDown(makeKeyEvent('r', 'INPUT'), {
    isModalOpen: false,
    isPaletteOpen: false,
    commandHandlers: {
      rotateSelected: (deg) => {
        rotated += deg;
      },
    },
    availabilityCtx: { selectedCount: 1, isAllLocked: false },
  });
  assert.equal(resInput, null);
  assert.equal(rotated, 90);
}

function testTokenizedModalsAndSingleToolState() {
  const modalFiles = [
    'src/components/AiSceneryPromptModal.tsx',
    'src/components/QuickShiftModal.tsx',
    'src/components/ChangeoverScheduleModal.tsx',
    'src/components/ScenePassportModal.tsx',
    'src/components/TechnicalRiderModal.tsx',
    'src/components/StageResizeModal.tsx',
    'src/components/KeyboardShortcutsModal.tsx',
    'src/components/TimelineCueManager.tsx',
  ];

  const legacyDarkPatterns = [
    'bg-slate-900',
    'bg-slate-950',
    'bg-[#161A21]',
    'bg-[#1C212B]',
    'bg-[#141720]',
    'bg-[#12151C]',
  ];

  for (const rel of modalFiles) {
    const abs = path.resolve(process.cwd(), rel);
    const content = fs.readFileSync(abs, 'utf8');
    for (const pattern of legacyDarkPatterns) {
      assert.equal(
        content.includes(pattern),
        false,
        `${rel} should use --sc-* tokens instead of legacy hardcoded dark class "${pattern}"`
      );
    }
  }

  const appContent = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.equal(
    appContent.includes('canvasToolMode'),
    false,
    'App.tsx should use single unified activeTool instead of dual canvasToolMode state'
  );
  assert.ok(
    appContent.includes('WorkspaceUiProvider'),
    'App.tsx should provide WorkspaceUiContext'
  );
}

testDynamicShortcutsMirrorRegistry();
testEscapePriorityStack();
testRouteEditorKeyDown();
testTokenizedModalsAndSingleToolState();
console.log('✓ phase1Architecture tests passed');
