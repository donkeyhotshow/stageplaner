import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  HEADER_HEIGHT,
  LEFT_RAIL_WIDTH,
  TIMELINE_HEIGHT,
  STATUS_BAR_HEIGHT,
  MIN_INSPECTOR_WIDTH,
  MAX_INSPECTOR_WIDTH,
  DEFAULT_INSPECTOR_WIDTH,
  MIN_CANVAS_WIDTH,
  MOBILE_BREAKPOINT,
  MOBILE_HEADER_HEIGHT,
  MOBILE_DOCK_HEIGHT,
  MOBILE_SCENE_STRIP_HEIGHT,
  MOBILE_SAFE_BOTTOM,
  TOUCH_TARGET_MIN,
  computeAvailableCanvasBounds,
  loadWorkspaceLayoutPreferences,
  saveWorkspaceLayoutPreferences,
  WorkspaceLayoutPreferences,
} from '../hooks/useWorkspaceLayout';
import {
  COMMAND_REGISTRY,
  getCommandTooltip,
  matchKeyboardCommand,
} from '../utils/commandRegistry';
import {
  computeTimelineEdgeScrollSpeed,
  reorderSceneListItem,
} from '../components/TimelineCueManager';

function runAppShellLayoutTests() {
  // 1. Fixed AppShell zone dimensions satisfy Stage 4 specification
  assert.equal(HEADER_HEIGHT, 56);
  assert.ok(LEFT_RAIL_WIDTH >= 46 && LEFT_RAIL_WIDTH <= 72);
  assert.equal(TIMELINE_HEIGHT, 64);
  assert.equal(STATUS_BAR_HEIGHT, 36);
  assert.equal(MIN_INSPECTOR_WIDTH, 300);
  assert.equal(MAX_INSPECTOR_WIDTH, 480);
  assert.equal(DEFAULT_INSPECTOR_WIDTH, 340);
  assert.equal(MOBILE_BREAKPOINT, 1024);
  assert.equal(MOBILE_HEADER_HEIGHT, 48);
  assert.equal(MOBILE_DOCK_HEIGHT, 64);
  assert.equal(MOBILE_SCENE_STRIP_HEIGHT, 56);
  assert.equal(MOBILE_SAFE_BOTTOM, 12);
  assert.equal(TOUCH_TARGET_MIN, 44);

  // 2. Canvas dominance & zero overflow across all 6 target viewports
  const viewports: Array<{ name: string; width: number; height: number; isDesktop: boolean }> = [
    { name: 'Desktop FHD', width: 1920, height: 1080, isDesktop: true },
    { name: 'Target Laptop', width: 1366, height: 768, isDesktop: true },
    { name: 'Compact Laptop', width: 1280, height: 720, isDesktop: true },
    { name: 'Tablet Landscape', width: 1024, height: 768, isDesktop: true },
    { name: 'Tablet Portrait 768', width: 768, height: 1024, isDesktop: false },
    { name: 'iPad Portrait', width: 834, height: 1194, isDesktop: false },
    { name: 'Mobile Portrait', width: 390, height: 844, isDesktop: false },
  ];

  const openPrefs: WorkspaceLayoutPreferences = {
    isInspectorOpen: true,
    inspectorWidth: 320,
    inspectorTab: 'object',
    isMaximizedWorkspace: false,
    isTimelineCollapsed: false,
    workspaceMode: 'stage',
  };

  for (const vp of viewports) {
    const withInspector = computeAvailableCanvasBounds(vp.width, vp.height, openPrefs);
    assert.ok(withInspector.canvasWidth > 0, `${vp.name}: canvasWidth must be positive`);
    assert.ok(withInspector.canvasHeight > 0, `${vp.name}: canvasHeight must be positive`);

    if (vp.isDesktop) {
      assert.ok(
        withInspector.canvasWidth >= MIN_CANVAS_WIDTH,
        `${vp.name}: desktop canvasWidth (${withInspector.canvasWidth}) >= ${MIN_CANVAS_WIDTH}`
      );
      assert.ok(
        withInspector.inspectorW >= MIN_INSPECTOR_WIDTH &&
          withInspector.inspectorW <= MAX_INSPECTOR_WIDTH,
        `${vp.name}: inspector width clamped to 300-480px`
      );
    }

    const collapsedPrefs: WorkspaceLayoutPreferences = {
      ...openPrefs,
      isInspectorOpen: false,
      isTimelineCollapsed: true,
    };
    const collapsed = computeAvailableCanvasBounds(vp.width, vp.height, collapsedPrefs);
    assert.ok(
      collapsed.canvasAreaRatio >= 0.80,
      `${vp.name}: collapsed layout canvas ratio (${collapsed.canvasAreaRatio.toFixed(2)}) >= 0.80`
    );

    const focus = computeAvailableCanvasBounds(vp.width, vp.height, {
      ...openPrefs,
      isMaximizedWorkspace: true,
    });
    assert.equal(focus.canvasAreaRatio, 1, `${vp.name}: Focus mode occupies 100% viewport`);
    assert.equal(focus.headerH, 0);
    assert.equal(focus.railW, 0);
    assert.equal(focus.inspectorW, 0);
    assert.equal(focus.timelineH, 0);
    assert.equal(focus.statusH, 0);
  }

  // Specific 1366x768 laptop check: dominant canvas even with all panels open (>= 55%)
  const laptopOpen = computeAvailableCanvasBounds(1366, 768, openPrefs);
  assert.equal(laptopOpen.canvasWidth, 1366 - 68 - 320); // 978px
  assert.equal(laptopOpen.canvasHeight, 768 - 56 - 64 - 36); // 612px
  assert.ok(laptopOpen.canvasAreaRatio > 0.55, '1366x768 open layout canvas share > 55%');

  const laptopDefault = computeAvailableCanvasBounds(1366, 768, {
    ...openPrefs,
    isInspectorOpen: false,
  });
  assert.equal(laptopDefault.canvasWidth, 1366 - 68); // 1298px
  assert.ok(laptopDefault.canvasAreaRatio > 0.75, '1366x768 default layout canvas share > 75%');

  const mobileBounds = computeAvailableCanvasBounds(390, 844, openPrefs);
  assert.equal(mobileBounds.isMobile, true);
  assert.equal(mobileBounds.headerH, MOBILE_HEADER_HEIGHT);
  assert.equal(mobileBounds.timelineH, MOBILE_SCENE_STRIP_HEIGHT);
  assert.equal(mobileBounds.statusH, 0);
  assert.equal(mobileBounds.dockReserve, MOBILE_DOCK_HEIGHT + MOBILE_SAFE_BOTTOM);
  assert.equal(mobileBounds.canvasHeight, 844 - 48 - 56 - 76);
  const tabletBounds = computeAvailableCanvasBounds(834, 1194, openPrefs);
  assert.equal(tabletBounds.isMobile, true, 'iPad portrait uses the compact touch workspace');
  assert.equal(tabletBounds.dockReserve, MOBILE_DOCK_HEIGHT + MOBILE_SAFE_BOTTOM);
  const tabletLandscapeBounds = computeAvailableCanvasBounds(1180, 820, openPrefs);
  assert.equal(tabletLandscapeBounds.isMobile, false, 'iPad landscape uses the desktop workspace');
  assert.equal(tabletLandscapeBounds.dockReserve, 0);
  assert.equal(computeAvailableCanvasBounds(1023, 768, openPrefs).isMobile, true);
  assert.equal(computeAvailableCanvasBounds(1024, 768, openPrefs).isMobile, false);

  // 3. Persistence round-trip for workspaceMode & isTimelineCollapsed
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
    isInspectorOpen: false,
    inspectorWidth: 360,
    inspectorTab: 'layers',
    isMaximizedWorkspace: false,
    isTimelineCollapsed: true,
    workspaceMode: 'changeover',
  });

  const restored = loadWorkspaceLayoutPreferences();
  assert.equal(restored.isTimelineCollapsed, true);
  assert.equal(restored.workspaceMode, 'changeover');
  assert.equal(restored.inspectorWidth, 360);

  // 4. Command registry Stage 2 commands & T shortcut
  assert.equal(getCommandTooltip('workspace.toggleTimeline'), 'Стрічка сцен (T)');
  assert.ok(COMMAND_REGISTRY['mode.stage'].label.includes('Планшет'));
  assert.ok(COMMAND_REGISTRY['mode.changeover'].label.includes('Переміни'));
  const tEvent = {
    key: 't',
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
    altKey: false,
    target: { tagName: 'BODY', isContentEditable: false },
  } as unknown as KeyboardEvent;
  assert.equal(matchKeyboardCommand(tEvent), 'workspace.toggleTimeline');

  // 5. Structural guard: zero forbidden permanent tabs in AppHeader & PropertyInspector
  const inspectorSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/PropertyInspector.tsx'),
    'utf8'
  );
  const headerSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/AppHeader.tsx'),
    'utf8'
  );
  const stageCanvasSrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/StageCanvas.tsx'),
    'utf8'
  );
  const mobileSafetySrc = fs.readFileSync(
    path.resolve(process.cwd(), 'src/components/MobileSafetyIndicator.tsx'),
    'utf8'
  );
  assert.ok(
    stageCanvasSrc.includes("touchStateRef.current.mode === 'group_transform'") &&
      stageCanvasSrc.includes('setDraggingTarget(null)'),
    'two-finger touch cancels active object/group drag before pinch'
  );

  // PropertyInspector only exposes 4 contextual tabs: object/group/scene, layers, library, history
  assert.ok(inspectorSrc.includes("{ id: 'layers', label: 'Шари' }"));
  assert.ok(inspectorSrc.includes("{ id: 'library', label: 'Бібліотека' }"));
  assert.ok(inspectorSrc.includes("{ id: 'history', label: 'Історія' }"));
  const forbiddenTabLabels = [
    'Безпека',
    'Документи',
    'Фізика',
    'Навантаження',
    'Технічний райдер',
    'Партитура',
    'Налаштування',
  ];
  const tablistStart = headerSrc.indexOf('role="tablist"');
  const tablistEnd = headerSrc.indexOf('{/* Right Zone', tablistStart);
  const tablistSlice = headerSrc.slice(
    tablistStart,
    tablistEnd > tablistStart ? tablistEnd : tablistStart + 1800
  );

  for (const label of forbiddenTabLabels) {
    assert.ok(
      !inspectorSrc.includes(`label: '${label}'`),
      `PropertyInspector must not register forbidden permanent tab: ${label}`
    );
    assert.ok(
      !tablistSlice.includes(`>${label}<`),
      `AppHeader tablist must not contain forbidden permanent tab: ${label}`
    );
  }

  // AppHeader top-level mode tabs are strictly Планшет and Переміни
  assert.ok(headerSrc.includes('id="header-mode-stage"'));
  assert.ok(headerSrc.includes('id="header-mode-changeover"'));
  assert.ok(headerSrc.includes('Планшет'));
  assert.ok(headerSrc.includes('Переміни'));
  assert.ok(headerSrc.includes('id="menu-profile-director"'));
  assert.ok(headerSrc.includes('id="menu-profile-technician"'));

  // 6. Stage 5 & 6 guards: Mobile critical safety indicator & Timeline pointer DnD helpers
  assert.ok(
    mobileSafetySrc.includes('id="canvas-mobile-safety-alert"'),
    'MobileSafetyIndicator must expose a persistent safety control when StatusBar is hidden'
  );
  assert.ok(
    stageCanvasSrc.includes('!isMobile && mobileCriticalAlertCount > 0'),
    'StageCanvas legacy safety control stays hidden when the App mobile safety indicator is active'
  );
  assert.ok(
    stageCanvasSrc.includes('handleContainerPointerDown'),
    'StageCanvas must handle pen/Apple Pencil pointer events'
  );
  assert.equal(computeTimelineEdgeScrollSpeed(105, 100, 600, 48, 12) < 0, true);
  assert.equal(computeTimelineEdgeScrollSpeed(595, 100, 600, 48, 12) > 0, true);
  assert.equal(computeTimelineEdgeScrollSpeed(350, 100, 600, 48, 12), 0);
  assert.deepEqual(reorderSceneListItem(['a', 'b', 'c', 'd'], 0, 2), ['b', 'c', 'a', 'd']);
  assert.deepEqual(reorderSceneListItem(['a', 'b', 'c'], 1, 1), ['a', 'b', 'c']);

  console.log('✓ appShellLayout Stage 2-6 verification tests passed');
}

runAppShellLayoutTests();
