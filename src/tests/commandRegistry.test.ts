import assert from 'node:assert/strict';
import {
  COMMAND_REGISTRY,
  CommandId,
  getCommandTooltip,
  canExecuteCommand,
  matchKeyboardCommand,
  isEditableKeyboardTarget,
  isInteractiveControlTarget,
} from '../utils/commandRegistry';
import {
  clampInspectorWidth,
  MIN_INSPECTOR_WIDTH,
  MAX_INSPECTOR_WIDTH,
  LEFT_RAIL_WIDTH,
  MIN_CANVAS_WIDTH,
  loadWorkspaceLayoutPreferences,
  saveWorkspaceLayoutPreferences,
  WORKSPACE_LAYOUT_STORAGE_KEY,
} from '../hooks/useWorkspaceLayout';

function runCommandRegistryTests() {
  // 1. Every registered command has non-empty Ukrainian label & description
  const ids = Object.keys(COMMAND_REGISTRY) as CommandId[];
  assert.ok(ids.length >= 25, 'COMMAND_REGISTRY should define all core editor commands');

  for (const id of ids) {
    const cmd = COMMAND_REGISTRY[id];
    assert.equal(cmd.id, id, `Command key matches id for ${id}`);
    assert.ok(cmd.label.trim().length > 0, `Missing label for ${id}`);
    assert.ok(cmd.description.trim().length > 0, `Missing description for ${id}`);
  }

  // 2. getCommandTooltip includes shortcut in parentheses when available
  assert.equal(getCommandTooltip('tool.select'), 'Вибір і переміщення (V)');
  assert.equal(getCommandTooltip('tool.marquee'), 'Виділення рамкою (M)');
  assert.equal(getCommandTooltip('workspace.toggleMaximize'), 'Повний екран (F)');
  assert.equal(getCommandTooltip('edit.rotate90', 'Повернути'), 'Повернути (R)');
  assert.equal(getCommandTooltip('tool.view'), 'Вигляд і візуальні шари');
  assert.equal(getCommandTooltip('view.toggleLightingRadius'), 'Радіус освітлення прожекторів (7)');
  assert.equal(getCommandTooltip('workspace.commandPalette'), 'Палітра команд (Ctrl+K)');

  // 3. canExecuteCommand context guards
  assert.equal(canExecuteCommand('edit.rotate90', { selectedCount: 0 }), false);
  assert.equal(canExecuteCommand('edit.rotate90', { selectedCount: 1, isAllLocked: true }), false);
  assert.equal(canExecuteCommand('edit.rotate90', { selectedCount: 1, isAllLocked: false }), true);
  assert.equal(canExecuteCommand('edit.alignGroup', { selectedCount: 1 }), false);
  assert.equal(canExecuteCommand('edit.alignGroup', { selectedCount: 2 }), true);
  assert.equal(canExecuteCommand('edit.undo', { selectedCount: 0, canUndo: false }), false);
  assert.equal(canExecuteCommand('edit.undo', { selectedCount: 0, canUndo: true }), true);
  assert.equal(canExecuteCommand('edit.redo', { selectedCount: 0, canRedo: true }), true);
  assert.equal(canExecuteCommand('edit.separateCollision', { selectedCount: 1, hasCollision: false }), false);
  assert.equal(canExecuteCommand('edit.separateCollision', { selectedCount: 1, hasCollision: true }), true);

  // 4. matchKeyboardCommand shortcuts and input field safety
  const makeKeyEvent = (
    key: string,
    opts: { ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean; altKey?: boolean; tagName?: string } = {}
  ) =>
    ({
      key,
      ctrlKey: Boolean(opts.ctrlKey),
      metaKey: Boolean(opts.metaKey),
      shiftKey: Boolean(opts.shiftKey),
      altKey: Boolean(opts.altKey),
      target: {
        tagName: opts.tagName ?? 'BODY',
        isContentEditable: false,
      },
    }) as unknown as KeyboardEvent;

  assert.equal(matchKeyboardCommand(makeKeyEvent('v')), 'tool.select');
  assert.equal(matchKeyboardCommand(makeKeyEvent('M')), 'tool.marquee');
  assert.equal(matchKeyboardCommand(makeKeyEvent('h')), 'tool.pan');
  assert.equal(matchKeyboardCommand(makeKeyEvent('u')), 'tool.ruler');
  assert.equal(matchKeyboardCommand(makeKeyEvent('+')), 'tool.add');
  assert.equal(matchKeyboardCommand(makeKeyEvent('r')), 'edit.rotate90');
  assert.equal(matchKeyboardCommand(makeKeyEvent('l')), 'edit.toggleLock');
  assert.equal(matchKeyboardCommand(makeKeyEvent('i')), 'workspace.toggleInspector');
  assert.equal(matchKeyboardCommand(makeKeyEvent('f')), 'workspace.toggleMaximize');
  assert.equal(matchKeyboardCommand(makeKeyEvent('7')), 'view.toggleLightingRadius');
  assert.equal(matchKeyboardCommand(makeKeyEvent('?')), 'workspace.openShortcuts');
  assert.equal(matchKeyboardCommand(makeKeyEvent(' ')), 'scene.playPause');
  assert.equal(matchKeyboardCommand(makeKeyEvent('Delete')), 'edit.delete');
  assert.equal(matchKeyboardCommand(makeKeyEvent('Escape')), 'edit.escape');
  assert.equal(matchKeyboardCommand(makeKeyEvent('ArrowUp')), 'nudge');
  assert.equal(matchKeyboardCommand(makeKeyEvent('z', { ctrlKey: true })), 'edit.undo');
  assert.equal(matchKeyboardCommand(makeKeyEvent('y', { ctrlKey: true })), 'edit.redo');
  assert.equal(matchKeyboardCommand(makeKeyEvent('z', { ctrlKey: true, shiftKey: true })), 'edit.redo');
  assert.equal(matchKeyboardCommand(makeKeyEvent('d', { metaKey: true })), 'edit.duplicate');
  assert.equal(matchKeyboardCommand(makeKeyEvent('k', { ctrlKey: true })), 'workspace.commandPalette');
  assert.equal(matchKeyboardCommand(makeKeyEvent('k', { metaKey: true })), 'workspace.commandPalette');

  // Z-order and lighting shortcuts
  assert.equal(matchKeyboardCommand(makeKeyEvent(']')), 'edit.zOrderUp');
  assert.equal(matchKeyboardCommand(makeKeyEvent('[')), 'edit.zOrderDown');
  assert.equal(matchKeyboardCommand(makeKeyEvent(']', { shiftKey: true })), 'edit.zOrderFront');
  assert.equal(matchKeyboardCommand(makeKeyEvent('[', { shiftKey: true })), 'edit.zOrderBack');
  assert.equal(matchKeyboardCommand(makeKeyEvent(']', { altKey: true })), 'lighting.widenBeam');
  assert.equal(matchKeyboardCommand(makeKeyEvent('[', { altKey: true })), 'lighting.narrowBeam');

  // Typing inside inputs / textareas / selects must not trigger global shortcuts
  assert.equal(matchKeyboardCommand(makeKeyEvent('r', { tagName: 'INPUT' })), null);
  assert.equal(matchKeyboardCommand(makeKeyEvent('f', { tagName: 'TEXTAREA' })), null);
  assert.equal(matchKeyboardCommand(makeKeyEvent('Delete', { tagName: 'SELECT' })), null);
  assert.equal(isEditableKeyboardTarget({ tagName: 'INPUT', isContentEditable: false } as unknown as EventTarget), true);
  assert.equal(isInteractiveControlTarget({ tagName: 'BUTTON', isContentEditable: false } as unknown as EventTarget), true);
  // Space must be ignored when focused on an interactive button
  assert.equal(matchKeyboardCommand(makeKeyEvent(' ', { tagName: 'BUTTON' })), null);
  // Palette / modal suppresses regular shortcuts while preserving Escape
  assert.equal(matchKeyboardCommand(makeKeyEvent('v'), { isPaletteOpen: true }), null);
  assert.equal(matchKeyboardCommand(makeKeyEvent('Escape'), { isPaletteOpen: true }), 'edit.escape');
  assert.equal(matchKeyboardCommand(makeKeyEvent('r'), { isModalOpen: true }), null);

  // 5. Inspector width clamping across 1920x1080, 1366x768, 1280x720, and 1024px tablet viewports
  assert.equal(clampInspectorWidth(200, 1920), MIN_INSPECTOR_WIDTH);
  assert.equal(clampInspectorWidth(600, 1920), MAX_INSPECTOR_WIDTH);
  assert.equal(clampInspectorWidth(340, 1366), 340);
  assert.equal(clampInspectorWidth(340, 1280), 340);
  // At 1024px viewport, max inspector = 1024 - 46 - 520 = 458px
  assert.equal(
    clampInspectorWidth(460, 1024),
    1024 - LEFT_RAIL_WIDTH - MIN_CANVAS_WIDTH
  );
  // At 800px viewport, inspector floors safely at MIN_INSPECTOR_WIDTH
  assert.equal(clampInspectorWidth(400, 800), MIN_INSPECTOR_WIDTH);

  // 6. Workspace layout persistence round-trip with mocked localStorage
  const store = new Map<string, string>();
  (globalThis as unknown as { localStorage: Storage }).localStorage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => {
      store.clear();
    },
    key: () => null,
    length: 0,
  };

  saveWorkspaceLayoutPreferences({
    isInspectorOpen: true,
    inspectorWidth: 380,
    inspectorTab: 'layers',
    isMaximizedWorkspace: false,
  });

  const restored = loadWorkspaceLayoutPreferences();
  assert.equal(restored.isInspectorOpen, true);
  assert.equal(restored.inspectorWidth, 380);
  assert.equal(restored.inspectorTab, 'layers');
  assert.equal(restored.isMaximizedWorkspace, false);

  // Corrupted storage falls back cleanly
  store.set(WORKSPACE_LAYOUT_STORAGE_KEY, '{invalid-json');
  const fallback = loadWorkspaceLayoutPreferences();
  assert.equal(fallback.inspectorTab, 'object');
  assert.equal(fallback.isMaximizedWorkspace, false);

  console.log('✓ commandRegistry & workspaceLayout tests passed');
}

runCommandRegistryTests();
