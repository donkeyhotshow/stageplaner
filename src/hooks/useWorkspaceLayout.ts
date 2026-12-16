import { useState, useCallback, useEffect } from 'react';

export type InspectorTabId = 'object' | 'layers' | 'library' | 'history';
export type WorkspaceMode = 'stage' | 'changeover';

export interface WorkspaceLayoutPreferences {
  isInspectorOpen: boolean;
  inspectorWidth: number;
  inspectorTab: InspectorTabId;
  isMaximizedWorkspace: boolean;
  isTimelineCollapsed: boolean;
  workspaceMode: WorkspaceMode;
}

export type WorkspaceLayoutInput = Omit<
  WorkspaceLayoutPreferences,
  'isTimelineCollapsed' | 'workspaceMode'
> & {
  isTimelineCollapsed?: boolean;
  workspaceMode?: WorkspaceMode;
};

export const WORKSPACE_LAYOUT_STORAGE_KEY = 'stagecraft_workspace_layout_v1';
export const MIN_INSPECTOR_WIDTH = 300;
export const MAX_INSPECTOR_WIDTH = 480;
export const DEFAULT_INSPECTOR_WIDTH = 340;
export const HEADER_HEIGHT = 56;
export const LEFT_RAIL_WIDTH = 68;
export const TIMELINE_HEIGHT = 64;
export const STATUS_BAR_HEIGHT = 36;
export const MIN_CANVAS_WIDTH = 520;
export const MOBILE_BREAKPOINT = 1024;
export const MOBILE_HEADER_HEIGHT = 48;
export const MOBILE_DOCK_HEIGHT = 64;
export const MOBILE_SCENE_STRIP_HEIGHT = 56;
export const MOBILE_SAFE_BOTTOM = 12;
export const TOUCH_TARGET_MIN = 44;

export function clampInspectorWidth(
  requestedWidth: number,
  viewportWidth: number = typeof window !== 'undefined' ? window.innerWidth : 1440
): number {
  const safeViewport = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 1440;
  const maxAllowedForViewport = Math.max(
    MIN_INSPECTOR_WIDTH,
    Math.min(MAX_INSPECTOR_WIDTH, safeViewport - LEFT_RAIL_WIDTH - MIN_CANVAS_WIDTH)
  );
  const numeric = Number.isFinite(requestedWidth) ? requestedWidth : DEFAULT_INSPECTOR_WIDTH;
  return Math.round(Math.max(MIN_INSPECTOR_WIDTH, Math.min(maxAllowedForViewport, numeric)));
}

export function computeAvailableCanvasBounds(viewportWidth: number, viewportHeight: number, prefs: WorkspaceLayoutPreferences) {
  const isDesktop = viewportWidth >= 1024;
  const isMobile = viewportWidth < MOBILE_BREAKPOINT;
  const headerH = prefs.isMaximizedWorkspace
    ? 0
    : isMobile
      ? MOBILE_HEADER_HEIGHT
      : HEADER_HEIGHT;
  const railW = isDesktop && !prefs.isMaximizedWorkspace ? LEFT_RAIL_WIDTH : 0;
  const inspectorW =
    isDesktop && prefs.isInspectorOpen && !prefs.isMaximizedWorkspace
      ? clampInspectorWidth(prefs.inspectorWidth, viewportWidth)
      : 0;
  const timelineH =
    prefs.isMaximizedWorkspace || prefs.isTimelineCollapsed
      ? 0
      : isMobile
        ? MOBILE_SCENE_STRIP_HEIGHT
        : TIMELINE_HEIGHT;
  const statusH = prefs.isMaximizedWorkspace || isMobile ? 0 : STATUS_BAR_HEIGHT;
  const dockReserve =
    isMobile && !prefs.isMaximizedWorkspace ? MOBILE_DOCK_HEIGHT + MOBILE_SAFE_BOTTOM : 0;

  const canvasWidth = Math.max(0, viewportWidth - railW - inspectorW);
  const canvasHeight = Math.max(0, viewportHeight - headerH - timelineH - statusH - dockReserve);
  const canvasAreaRatio =
    viewportWidth > 0 && viewportHeight > 0
      ? (canvasWidth * canvasHeight) / (viewportWidth * viewportHeight)
      : 1;

  return {
    canvasWidth,
    canvasHeight,
    railW,
    inspectorW,
    headerH,
    timelineH,
    statusH,
    dockReserve,
    isMobile,
    canvasAreaRatio,
  };
}

const DEFAULT_LAYOUT: WorkspaceLayoutPreferences = {
  isInspectorOpen: true,
  inspectorWidth: DEFAULT_INSPECTOR_WIDTH,
  inspectorTab: 'object',
  isMaximizedWorkspace: false,
  isTimelineCollapsed: false,
  workspaceMode: 'stage',
};

export function loadWorkspaceLayoutPreferences(): WorkspaceLayoutPreferences {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_LAYOUT;
    const raw = localStorage.getItem(WORKSPACE_LAYOUT_STORAGE_KEY);
    if (!raw) return DEFAULT_LAYOUT;
    const parsed = JSON.parse(raw) as Partial<WorkspaceLayoutPreferences>;
    const validTab: InspectorTabId =
      parsed.inspectorTab === 'object' ||
      parsed.inspectorTab === 'layers' ||
      parsed.inspectorTab === 'library' ||
      parsed.inspectorTab === 'history'
        ? parsed.inspectorTab
        : 'object';
    const validMode: WorkspaceMode =
      parsed.workspaceMode === 'changeover' ? 'changeover' : 'stage';

    return {
      isInspectorOpen: Boolean(parsed.isInspectorOpen),
      inspectorWidth: clampInspectorWidth(parsed.inspectorWidth ?? DEFAULT_INSPECTOR_WIDTH),
      inspectorTab: validTab,
      isMaximizedWorkspace: Boolean(parsed.isMaximizedWorkspace),
      isTimelineCollapsed: Boolean(parsed.isTimelineCollapsed),
      workspaceMode: validMode,
    };
  } catch {
    return DEFAULT_LAYOUT;
  }
}

export function saveWorkspaceLayoutPreferences(prefs: WorkspaceLayoutInput): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const normalized: WorkspaceLayoutPreferences = {
      ...DEFAULT_LAYOUT,
      ...prefs,
      inspectorWidth: clampInspectorWidth(prefs.inspectorWidth),
    };
    localStorage.setItem(WORKSPACE_LAYOUT_STORAGE_KEY, JSON.stringify(normalized));
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Isolated workspace layout state hook with localStorage persistence.
 * Keeps panel sizing, collapse state, workspace mode, and maximized workspace decoupled from StageCanvas scene state.
 */
export function useWorkspaceLayout() {
  const [layout, setLayout] = useState<WorkspaceLayoutPreferences>(() =>
    loadWorkspaceLayoutPreferences()
  );

  useEffect(() => {
    saveWorkspaceLayoutPreferences(layout);
  }, [layout]);

  // Re-clamp inspector width on window resize so 1280x720 / 1366x768 / tablet never clip canvas
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleResize = () => {
      setLayout((prev) => {
        const clamped = clampInspectorWidth(prev.inspectorWidth, window.innerWidth);
        if (clamped === prev.inspectorWidth) return prev;
        return { ...prev, inspectorWidth: clamped };
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const setInspectorOpen = useCallback((open: boolean | ((prev: boolean) => boolean)) => {
    setLayout((prev) => {
      const nextOpen = typeof open === 'function' ? open(prev.isInspectorOpen) : open;
      if (nextOpen === prev.isInspectorOpen) return prev;
      return { ...prev, isInspectorOpen: nextOpen };
    });
  }, []);

  const setInspectorTab = useCallback((tab: InspectorTabId) => {
    setLayout((prev) => (prev.inspectorTab === tab ? prev : { ...prev, inspectorTab: tab }));
  }, []);

  const setInspectorWidth = useCallback((width: number) => {
    const clamped = clampInspectorWidth(width);
    setLayout((prev) =>
      prev.inspectorWidth === clamped ? prev : { ...prev, inspectorWidth: clamped }
    );
  }, []);

  const setMaximizedWorkspace = useCallback((maximized: boolean | ((prev: boolean) => boolean)) => {
    setLayout((prev) => {
      const next = typeof maximized === 'function' ? maximized(prev.isMaximizedWorkspace) : maximized;
      if (next === prev.isMaximizedWorkspace) return prev;
      return { ...prev, isMaximizedWorkspace: next };
    });
  }, []);

  const setTimelineCollapsed = useCallback((collapsed: boolean | ((prev: boolean) => boolean)) => {
    setLayout((prev) => {
      const next = typeof collapsed === 'function' ? collapsed(prev.isTimelineCollapsed) : collapsed;
      if (next === prev.isTimelineCollapsed) return prev;
      return { ...prev, isTimelineCollapsed: next };
    });
  }, []);

  const setWorkspaceMode = useCallback((mode: WorkspaceMode | ((prev: WorkspaceMode) => WorkspaceMode)) => {
    setLayout((prev) => {
      const next = typeof mode === 'function' ? mode(prev.workspaceMode) : mode;
      if (next === prev.workspaceMode) return prev;
      return { ...prev, workspaceMode: next };
    });
  }, []);

  return {
    layout,
    isInspectorOpen: layout.isInspectorOpen,
    inspectorWidth: layout.inspectorWidth,
    inspectorTab: layout.inspectorTab,
    isMaximizedWorkspace: layout.isMaximizedWorkspace,
    isTimelineCollapsed: layout.isTimelineCollapsed,
    workspaceMode: layout.workspaceMode,
    setInspectorOpen,
    setInspectorTab,
    setInspectorWidth,
    setMaximizedWorkspace,
    setTimelineCollapsed,
    setWorkspaceMode,
  };
}
