import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { 
  ProductionProject, 
  StageScene, 
  StagePlacement, 
  SceneryItem,
  LayerVisibility,
  EasingType,
  UserProfile,
  StageDimensions,
  ActorPlacement,
  Point,
} from './types';
import { INITIAL_PRODUCTION, STANDARD_CATALOG } from './data/defaultCatalog';
import { 
  findCollidingInstances, 
  computeSceneDifference, 
  getCachedSceneDifference,
  calculatePhysicalZ,
  findNearestFreePosition,
  rotatePlacementsGroup,
  alignPlacementsGroup,
  distributePlacementsGroup,
  AlignmentType,
  DistributionType,
  isPlacementLocked,
  withNormalizedLock,
  adjustPlacementZOrder,
  lerp, 
  lerpAngle, 
  easeInOutCubic,
  applyEasing
} from './utils/geometry';
import { 
  detectSoftCollisions,
  triggerHaptic
} from './utils/CollisionEngine';
import { applyLayerVisibilityPatch } from './utils/layerVisibility';
import { getSpotlightRadiusSpec, isLightingItem } from './utils/lightingZones';
import { StageCanvas, StageCanvasZoomController } from './components/StageCanvas';
import { FEATURES } from './featureFlags';
import { ActorsDialog } from './components/ActorsDialog';
import { LeftToolbar } from './components/LeftToolbar';
import { TimelineCueManager } from './components/TimelineCueManager';
import { QuickSceneSwitcher } from './components/QuickSceneSwitcher';
import { AppHeader } from './components/AppHeader';
import { StatusBar } from './components/StatusBar';
import { MobileFloatingDock } from './components/MobileFloatingDock';
import { MobileSafetyIndicator, SafetyAlertItem, SafetyLevel } from './components/MobileSafetyIndicator';
import { MobileSceneStrip } from './components/MobileSceneStrip';
import { MobileObjectHUD } from './components/MobileObjectHUD';
import { 
  normalizeProjectMasterScenery, 
  composeScenePlacements, 
  detachMasterObjectForScene,
  reconcileProjectWithComposedScene,
  applyMasterScopedUpdate,
  resetMasterSceneOverride,
  toggleMasterLayerMembership,
} from './utils/migration';
import { useHistory } from './hooks/useHistory';
import { useCrashRecovery } from './hooks/useCrashRecovery';
import {
  useWorkspaceLayout,
  clampInspectorWidth,
  WorkspaceMode,
  MOBILE_DOCK_HEIGHT,
  MOBILE_SAFE_BOTTOM,
  MOBILE_SCENE_STRIP_HEIGHT,
  MOBILE_BREAKPOINT,
  TIMELINE_HEIGHT,
} from './hooks/useWorkspaceLayout';
import { WorkspaceUiProvider, useWorkspaceUi } from './contexts/WorkspaceUiContext';
import { useEditorShortcutRouter } from './hooks/useEditorShortcutRouter';
import {
  CommandAvailabilityContext,
  CommandHandlerMap,
  getCommandTooltip,
} from './utils/commandRegistry';
import {
  createSceneWithAutoNumbering,
  duplicateSceneWithAutoNumbering,
  deleteSceneWithAutoNumbering,
  reorderScenesWithAutoNumbering,
} from './utils/sceneNumbering';
import { pushProjectToServer } from './storage/remoteWorkspaceSync';
import { upsertProjectInLocalLibrary } from './storage/projectLibrary';
import {
  deriveProjectSyncStatus,
  getSyncStatusMeta,
  havePlacementsDiverged,
} from './utils/syncStatus';
import {
  computeStageSafetyReport,
  guardPlacementLimit,
  resolveSafeCollisionSeparation,
} from './utils/PhysicsSafetyEngine';
import { mergeSettingsWithDefaults, PhysicsSafetySettings } from './types/settings';
import { PlanUnderlayConfig, ImportedVectorEntity } from './types/importPlan';
import {
  appendSceneChangeLog,
  buildSceneChangeLogsFromDiff,
  createPlacementChangeLogEntry,
  revertPlacementWithLog,
} from './utils/changeLog';
import { 
  Plus,
  Check,
  AlertTriangle,
  Minimize2,
  Play,
  Pause,
} from 'lucide-react';
import { Button, Dialog } from './design-system';

const PropertyInspector = React.lazy(() =>
  import('./components/PropertyInspector').then((m) => ({ default: m.PropertyInspector }))
);
const DesignSystemShowcase = React.lazy(() =>
  import('./components/DesignSystemShowcase').then((m) => ({ default: m.DesignSystemShowcase }))
);
const QuickAddPopover = React.lazy(() =>
  import('./components/QuickAddPopover').then((m) => ({ default: m.QuickAddPopover }))
);
const BottomSheetDrawer = React.lazy(() =>
  import('./components/BottomSheetDrawer').then((m) => ({ default: m.BottomSheetDrawer }))
);
const TechnicalRiderModal = React.lazy(() =>
  import('./components/TechnicalRiderModal').then((m) => ({ default: m.TechnicalRiderModal }))
);
const ProductionWizardModal = React.lazy(() =>
  import('./components/ProductionWizardModal').then((m) => ({ default: m.ProductionWizardModal }))
);
const QuickShiftModal = React.lazy(() =>
  import('./components/QuickShiftModal').then((m) => ({ default: m.QuickShiftModal }))
);
const ScenePassportModal = React.lazy(() =>
  import('./components/ScenePassportModal').then((m) => ({ default: m.ScenePassportModal }))
);
const ChangeoverScheduleModal = React.lazy(() =>
  import('./components/ChangeoverScheduleModal').then((m) => ({
    default: m.ChangeoverScheduleModal,
  }))
);
const KeyboardShortcutsModal = React.lazy(() =>
  import('./components/KeyboardShortcutsModal').then((m) => ({
    default: m.KeyboardShortcutsModal,
  }))
);
const AiSceneryPromptModal = React.lazy(() =>
  import('./components/AiSceneryPromptModal').then((m) => ({ default: m.AiSceneryPromptModal }))
);
const StageResizeModal = React.lazy(() =>
  import('./components/StageResizeModal').then((m) => ({ default: m.StageResizeModal }))
);
const RecoveryPromptModal = React.lazy(() =>
  import('./components/RecoveryPromptModal').then((m) => ({ default: m.RecoveryPromptModal }))
);
const ImportPlanWizardModal = React.lazy(() =>
  import('./components/ImportPlanWizardModal').then((m) => ({ default: m.ImportPlanWizardModal }))
);
const CommandPalette = React.lazy(() =>
  import('./components/CommandPalette').then((m) => ({ default: m.CommandPalette }))
);

export default function App() {
  return (
    <WorkspaceUiProvider>
      <AppWorkspace />
    </WorkspaceUiProvider>
  );
}

function AppWorkspace() {
  const {
    activeTool,
    leftToolbarTool,
    setActiveTool,
    selectToolbarTool,
    isQuickAddOpen,
    setIsQuickAddOpen,
    toggleQuickAdd,
    isBottomSheetOpen,
    bottomSheetTab,
    bottomSheetSnap,
    setIsBottomSheetOpen,
    setBottomSheetTab,
    setBottomSheetSnap,
    openCatalogSheet: handleOpenCatalog,
    openInspectorSheet: handleOpenInspector,
    isWizardOpen,
    setIsWizardOpen,
    isTechnicalRiderOpen,
    setIsTechnicalRiderOpen,
    isQuickShiftOpen,
    setIsQuickShiftOpen,
    isScenePassportOpen,
    setIsScenePassportOpen,
    isChangeoverScheduleOpen,
    setIsChangeoverScheduleOpen,
    isShortcutsOpen,
    setIsShortcutsOpen,
    isResetConfirmOpen,
    setIsResetConfirmOpen,
    isAiGeneratorOpen,
    setIsAiGeneratorOpen,
    isResizeModalOpen,
    setIsResizeModalOpen,
    isImportPlanOpen,
    setIsImportPlanOpen,
    isCommandPaletteOpen,
    setIsCommandPaletteOpen,
    pendingDeleteIds,
    setPendingDeleteIds,
    isUiKitOpen,
    setIsUiKitOpen,
    isAnyModalOpen: isUiContextModalOpen,
    saveToast,
    showSaveToast,
  } = useWorkspaceUi();

  // Main Production Project State (saved in localStorage)
  const [project, setProject] = useState<ProductionProject>(() => {
    try {
      const saved = localStorage.getItem('stagecraft_production_v2');
      if (saved) {
        const parsed = JSON.parse(saved);
        // Auto-merge any newly added standard catalog items into the saved catalog
        const existingIds = new Set((parsed.catalog || []).map((c: SceneryItem) => c.id));
        const mergedCatalog = [
          ...(parsed.catalog || []),
          ...STANDARD_CATALOG.filter((item) => !existingIds.has(item.id)),
        ];
        return normalizeProjectMasterScenery({
          ...parsed,
          catalog: mergedCatalog,
        });
      }
    } catch (e) {
      console.warn('Could not load saved production from localStorage', e);
    }
    return normalizeProjectMasterScenery(INITIAL_PRODUCTION);
  });

  // Current Scene selection (defaults to Scene 4 for instant demonstration of Scene 4 -> Scene 5 transition)
  const [currentSceneId, setCurrentSceneId] = useState<string>(() => {
    return project.scenes[3]?.id || project.scenes[0]?.id || 'scene-1';
  });

  // Active Stage State with 10-step Undo/Redo history stack via useHistory hook
  const {
    state: activeScenery,
    set: setActiveScenery,
    push: recordHistory,
    beginAction: beginHistoryAction,
    commitAction: commitHistoryAction,
    undo,
    redo,
    canUndo,
    canRedo,
    reset: resetHistory,
    switchContext: switchHistoryContext,
    pastCount: historyLength,
  } = useHistory<StagePlacement[]>([], { maxHistory: 10 });

  // Multi-Selection support
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedId = selectedIds.length > 0 ? selectedIds[selectedIds.length - 1] : null;

  // Desktop workspace layout preferences (decoupled from canvas state)
  const {
    isInspectorOpen: isDesktopInspectorOpen,
    inspectorWidth,
    inspectorTab,
    isMaximizedWorkspace: isFocusMode,
    isTimelineCollapsed,
    workspaceMode,
    setInspectorOpen: setIsDesktopInspectorOpen,
    setInspectorTab,
    setInspectorWidth,
    setMaximizedWorkspace: setIsFocusMode,
    setTimelineCollapsed,
    setWorkspaceMode,
  } = useWorkspaceLayout();
  const [isResizingInspector, setIsResizingInspector] = useState<boolean>(false);
  const inspectorAsideRef = useRef<HTMLElement | null>(null);
  const zoomControllerRef = useRef<StageCanvasZoomController | null>(null);
  const [zoomPercent, setZoomPercent] = useState<number>(100);
  const interactionStartSnapshotRef = useRef<StagePlacement[] | null>(null);

  const [selectedActorId, setSelectedActorId] = useState<string | null>(null);
  const [isActorsOpen, setIsActorsOpen] = useState(false);

  const handleSelect = useCallback((id: string | null, multi: boolean = false) => {
    setSelectedActorId(null);
    if (!id) {
      setSelectedIds([]);
      return;
    }
    setInspectorTab('object');
    if (multi) {
      setSelectedIds((prev) =>
        prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
      );
    } else {
      setSelectedIds([id]);
    }
  }, []);

  const handleSelectIds = useCallback((ids: string[]) => {
    const uniqueIds = Array.from(new Set(ids));
    setSelectedIds(uniqueIds);
    if (uniqueIds.length > 0) {
      setInspectorTab('object');
    }
  }, []);

  // User Profile: 'director' (minimalist, clean) vs 'technician' (all coordinates, labels, collisions, full layers)
  const [profile, setProfile] = useState<UserProfile>(() => {
    try {
      const saved = localStorage.getItem('stagecraft_user_profile');
      if (saved === 'technician' || saved === 'director') return saved;
    } catch (e) {
      // ignore
    }
    return 'director';
  });

  // Layers Visibility (Only scenery and layout layers)
  const [layers, setLayers] = useState<LayerVisibility>(() => {
    try {
      const saved = localStorage.getItem('stagecraft_user_profile');
      const isTech = saved === 'technician';
      return {
        scenery: true,
        furniture: true,
        lighting: true,
        lightingRadius: true,
        coordinates: false,
        grid: isTech,
        showChanges: workspaceMode === 'changeover',
        snapToGrid: true,   // Привязка к сетке (шаг 0.5 м)
        smartGuides: true,  // Розумні магнітні напрямні (CL, PL, краї об'єктів)
        sceneryLabels: isTech, // Автоматичні підписи назв реквізиту в профілі Технік
        dropShadows: true,  // Тіні декорацій для глибини у 2D-вигляді
        categoryOutlines: true, // Кольорові контури об'єктів за їх категорією
      };
    } catch (e) {
      return {
        scenery: true,
        furniture: true,
        lighting: true,
        lightingRadius: true,
        coordinates: false,
        grid: false,
        showChanges: false,
        snapToGrid: true,
        smartGuides: true,
        sceneryLabels: false,
        dropShadows: true,
        categoryOutlines: true,
      };
    }
  });

  // Playback / Transition Animation State
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [playbackProgress, setPlaybackProgress] = useState<number>(0);
  const [timelineEasing, setTimelineEasing] = useState<EasingType>('ease-in-out');
  const playbackRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number | null>(null);

  // Edge-Peek Overlay State for Hidden Panels (Header, Timeline, ToolRail, Inspector)

  // Edge-Peek Overlay State for Hidden Panels (Header, Timeline, ToolRail, Inspector)
  const [isHeaderPeeked, setIsHeaderPeeked] = useState<boolean>(false);
  const [isFooterPeeked, setIsFooterPeeked] = useState<boolean>(false);
  const [isRailPeeked, setIsRailPeeked] = useState<boolean>(false);
  const [isInspectorPeeked, setIsInspectorPeeked] = useState<boolean>(false);
  const headerPeekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const footerPeekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const railPeekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inspectorPeekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const peekHeader = useCallback(() => {
    if (!isFocusMode) return;
    setIsHeaderPeeked(true);
    if (headerPeekTimerRef.current) clearTimeout(headerPeekTimerRef.current);
    headerPeekTimerRef.current = setTimeout(() => setIsHeaderPeeked(false), 2400);
  }, [isFocusMode]);

  const peekFooter = useCallback(() => {
    if (!isFocusMode && !isTimelineCollapsed) return;
    setIsFooterPeeked(true);
    if (footerPeekTimerRef.current) clearTimeout(footerPeekTimerRef.current);
    footerPeekTimerRef.current = setTimeout(() => setIsFooterPeeked(false), 2400);
  }, [isFocusMode, isTimelineCollapsed]);

  const peekRail = useCallback(() => {
    if (!isFocusMode) return;
    setIsRailPeeked(true);
    if (railPeekTimerRef.current) clearTimeout(railPeekTimerRef.current);
    railPeekTimerRef.current = setTimeout(() => setIsRailPeeked(false), 2400);
  }, [isFocusMode]);

  const peekInspector = useCallback(() => {
    if (!isFocusMode && isDesktopInspectorOpen) return;
    setIsInspectorPeeked(true);
    if (inspectorPeekTimerRef.current) clearTimeout(inspectorPeekTimerRef.current);
    inspectorPeekTimerRef.current = setTimeout(() => setIsInspectorPeeked(false), 2600);
  }, [isFocusMode, isDesktopInspectorOpen]);

  const handleToggleFocusMode = useCallback(() => {
    setIsFocusMode((prev) => {
      const next = !prev;
      triggerHaptic(15);
      setIsHeaderPeeked(false);
      setIsFooterPeeked(false);
      setIsRailPeeked(false);
      setIsInspectorPeeked(false);
      showSaveToast(next ? 'Максимальний робочий простір (Esc / F для виходу)' : 'Звичайний режим сцени');
      return next;
    });
  }, [setIsFocusMode, showSaveToast]);

  // Smooth DOM-direct drag-to-resize right inspector (commits final width on mouseup -> 0 StageCanvas re-renders)
  const handleStartResizeInspector = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsResizingInspector(true);
      let latestWidth = inspectorWidth;
      const handleMove = (moveEvent: MouseEvent) => {
        const nextWidth = clampInspectorWidth(window.innerWidth - moveEvent.clientX, window.innerWidth);
        latestWidth = nextWidth;
        if (inspectorAsideRef.current) {
          inspectorAsideRef.current.style.width = `${nextWidth}px`;
        }
      };
      const handleUp = () => {
        setIsResizingInspector(false);
        setInspectorWidth(latestWidth);
        window.removeEventListener('mousemove', handleMove);
        window.removeEventListener('mouseup', handleUp);
      };
      window.addEventListener('mousemove', handleMove);
      window.addEventListener('mouseup', handleUp);
    },
    [inspectorWidth, setInspectorWidth]
  );

  // Theme: Professional Light Architectural Studio vs Dark Theatre Mode
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('stagecraft_theme');
      return (saved === 'dark' || saved === 'light') ? saved : 'light';
    } catch {
      return 'light';
    }
  });

  useEffect(() => {
    if (typeof document === 'undefined') return;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#16191E' : '#F4F5F7');
    }
  }, [theme]);

  const handleToggleTheme = useCallback(() => {
    setTheme((curr) => {
      const next = curr === 'light' ? 'dark' : 'light';
      try {
        localStorage.setItem('stagecraft_theme', next);
      } catch {}
      triggerHaptic(15);
      return next;
    });
  }, []);

  // Compact touch workspace for phones and portrait tablets (< 1024px).
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return (document.documentElement.clientWidth || window.innerWidth) < MOBILE_BREAKPOINT;
    }
    return false;
  });

  useEffect(() => {
    const syncViewport = () => {
      const viewportWidth = document.documentElement.clientWidth || window.innerWidth;
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      setIsMobile(viewportWidth < MOBILE_BREAKPOINT);
      document.documentElement.style.setProperty(
        '--sc-visual-viewport-height',
        `${Math.round(viewportHeight)}px`
      );
      if (viewportWidth >= MOBILE_BREAKPOINT && viewportWidth < 1200 && isQuickAddOpen && isDesktopInspectorOpen) {
        setIsQuickAddOpen(false);
      }
    };

    syncViewport();
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);
    window.visualViewport?.addEventListener('resize', syncViewport);

    return () => {
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      window.visualViewport?.removeEventListener('resize', syncViewport);
      document.documentElement.style.removeProperty('--sc-visual-viewport-height');
    };
  }, [isQuickAddOpen, isDesktopInspectorOpen, setIsQuickAddOpen]);

  // Current scene lookup
  const currentSceneIndex = useMemo(() => {
    const idx = project.scenes.findIndex((s) => s.id === currentSceneId);
    return idx >= 0 ? idx : 0;
  }, [project.scenes, currentSceneId]);

  const currentScene = project.scenes[currentSceneIndex];
  const prevScene = currentSceneIndex > 0 ? project.scenes[currentSceneIndex - 1] : null;
  const nextScene = currentSceneIndex < project.scenes.length - 1 ? project.scenes[currentSceneIndex + 1] : null;

  // Catalog quick map
  const catalogMap = useMemo(() => new Map(project.catalog.map((c) => [c.id, c])), [project.catalog]);

  // Persist project to localStorage with explicit unsaved -> saving -> synced lifecycle
  const [savePhase, setSavePhase] = useState<{
    isSavingToStorage: boolean;
    hasPendingSave: boolean;
    hasSaveError: boolean;
    lastSavedAt: string | null;
    saveRevision: number;
  }>(() => ({
    isSavingToStorage: false,
    hasPendingSave: false,
    hasSaveError: false,
    lastSavedAt: new Date().toLocaleTimeString('uk-UA', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }),
    saveRevision: 0,
  }));

  const isInitialProjectMountRef = useRef<boolean>(true);
  const saveDebounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const savingDisplayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestProjectRef = useRef(project);
  latestProjectRef.current = project;

  const flushSaveToLocalStorage = useCallback((projectToSave: ProductionProject): boolean => {
    if (saveDebounceTimerRef.current) {
      clearTimeout(saveDebounceTimerRef.current);
      saveDebounceTimerRef.current = null;
    }
    if (savingDisplayTimerRef.current) {
      clearTimeout(savingDisplayTimerRef.current);
      savingDisplayTimerRef.current = null;
    }

    setSavePhase((prev) => ({
      ...prev,
      isSavingToStorage: true,
      hasPendingSave: false,
      hasSaveError: false,
    }));

    try {
      localStorage.setItem('stagecraft_production_v2', JSON.stringify(projectToSave));
      upsertProjectInLocalLibrary(projectToSave);
      const savedTime = new Date().toLocaleTimeString('uk-UA', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      savingDisplayTimerRef.current = setTimeout(() => {
        setSavePhase((prev) => ({
          ...prev,
          isSavingToStorage: false,
          hasPendingSave: false,
          hasSaveError: false,
          lastSavedAt: savedTime,
          saveRevision: prev.saveRevision + 1,
        }));
      }, 320);
      return true;
    } catch (e) {
      console.warn('Failed saving to localStorage', e);
      setSavePhase((prev) => ({
        ...prev,
        isSavingToStorage: false,
        hasPendingSave: false,
        hasSaveError: true,
      }));
      return false;
    }
  }, []);

  useEffect(() => {
    if (isInitialProjectMountRef.current) {
      isInitialProjectMountRef.current = false;
      try {
        if (!localStorage.getItem('stagecraft_production_v2')) {
          localStorage.setItem('stagecraft_production_v2', JSON.stringify(project));
        }
      } catch (e) {
        console.warn('Failed initial localStorage sync', e);
      }
      return;
    }

    setSavePhase((prev) => ({
      ...prev,
      hasPendingSave: true,
      hasSaveError: false,
    }));

    if (saveDebounceTimerRef.current) {
      clearTimeout(saveDebounceTimerRef.current);
    }
    saveDebounceTimerRef.current = setTimeout(() => {
      flushSaveToLocalStorage(project);
    }, 240);

    return () => {
      if (saveDebounceTimerRef.current) {
        clearTimeout(saveDebounceTimerRef.current);
      }
    };
  }, [project, flushSaveToLocalStorage]);

  useEffect(() => {
    return () => {
      if (saveDebounceTimerRef.current) clearTimeout(saveDebounceTimerRef.current);
      if (savingDisplayTimerRef.current) clearTimeout(savingDisplayTimerRef.current);
    };
  }, []);

  // Unified StageCraft settings with explicit defaults & reset support
  const appSettings = useMemo(
    () => mergeSettingsWithDefaults(project.settings),
    [project.settings]
  );

  // Composed effective scenery for the current scene (Single Source of Truth: Master Scenery + Scene Props)
  const effectiveScenePlacements = useMemo(() => {
    if (!currentScene) return [];
    return composeScenePlacements(
      project.masterScenery || [],
      currentScene.sceneryProps || [],
      currentScene.id
    );
  }, [project.masterScenery, currentScene]);

  const lastLoadedSceneIdRef = useRef<string | null>(null);

  const hasUnsavedStageForRecovery = useMemo(() => {
    if (!currentScene || isPlaying || playbackProgress !== 0) return false;
    if (lastLoadedSceneIdRef.current !== currentScene.id) return false;
    return havePlacementsDiverged(activeScenery, effectiveScenePlacements);
  }, [currentScene, isPlaying, playbackProgress, activeScenery, effectiveScenePlacements]);

  const latestSceneIdRef = useRef(currentSceneId);
  latestSceneIdRef.current = currentSceneId;
  const latestActiveSceneryRef = useRef(activeScenery);
  latestActiveSceneryRef.current = activeScenery;
  const latestStageDivergedRef = useRef(hasUnsavedStageForRecovery);
  latestStageDivergedRef.current = hasUnsavedStageForRecovery;

  const handleFlushBeforeUnload = useCallback((): boolean => {
    const baseProject = latestProjectRef.current;
    const projectToFlush = latestStageDivergedRef.current
      ? reconcileProjectWithComposedScene(
          baseProject,
          latestSceneIdRef.current,
          latestActiveSceneryRef.current
        )
      : baseProject;
    return flushSaveToLocalStorage(projectToFlush);
  }, [flushSaveToLocalStorage]);

  const {
    pendingRecovery,
    isRecoveryReady,
    restoreRecoveredSession,
    discardRecovery,
    persistProjectNow,
    offlineSyncState,
  } = useCrashRecovery({
    project,
    currentSceneId,
    persistenceSettings: appSettings.persistence,
    hasUnsavedChanges: hasUnsavedStageForRecovery || savePhase.hasPendingSave,
    onFlushBeforeUnload: handleFlushBeforeUnload,
    onRestoreProject: useCallback((recovered: ProductionProject, sceneId?: string) => {
      const normalized = normalizeProjectMasterScenery(recovered);
      const targetSceneId =
        sceneId && normalized.scenes.some((s) => s.id === sceneId)
          ? sceneId
          : normalized.scenes[0]?.id || currentSceneId;
      const targetScene = normalized.scenes.find((s) => s.id === targetSceneId);
      const restoredScenery = composeScenePlacements(
        normalized.masterScenery || [],
        targetScene?.sceneryProps || [],
        targetSceneId
      );
      lastLoadedSceneIdRef.current = targetSceneId;
      setProject(normalized);
      setCurrentSceneId(targetSceneId);
      resetHistory(restoredScenery, true);
      setSelectedIds([]);
      showSaveToast('Сесію успішно відновлено');
    }, [currentSceneId, resetHistory, showSaveToast]),
  });

  // Sync IndexedDB primary store & optional /api/v1 backend alongside real localStorage flushes (skip initial mount so crash recovery isn't wiped)
  const initialSaveRevisionRef = useRef(savePhase.saveRevision);
  const serverUpdatedAtRef = useRef<string | null>(null);
  const hasShownServerConflictRef = useRef<boolean>(false);
  const [serverConflict, setServerConflict] = useState<{
    localProject: ProductionProject;
    serverProject: ProductionProject;
    serverUpdatedAt: string;
  } | null>(null);
  const [isResolvingServerConflict, setIsResolvingServerConflict] = useState(false);

  useEffect(() => {
    if (serverConflict) return;
    if (
      savePhase.saveRevision !== initialSaveRevisionRef.current &&
      isRecoveryReady &&
      !pendingRecovery &&
      !savePhase.isSavingToStorage &&
      !savePhase.hasPendingSave &&
      !savePhase.hasSaveError
    ) {
      const snapshotToPersist = latestProjectRef.current;
      persistProjectNow(snapshotToPersist).catch(() => {});

      if (offlineSyncState.isOnline) {
        pushProjectToServer(snapshotToPersist, serverUpdatedAtRef.current)
          .then((res) => {
            if (res.ok && res.serverUpdatedAt) {
              serverUpdatedAtRef.current = res.serverUpdatedAt;
              hasShownServerConflictRef.current = false;
            } else if (res.conflict) {
              // Keep the last acknowledged revision unchanged. Advancing it on
              // conflict would let the next autosave overwrite remote changes.
              if (res.serverProject && res.serverUpdatedAt) {
                hasShownServerConflictRef.current = true;
                setServerConflict({
                  localProject: snapshotToPersist,
                  serverProject: res.serverProject,
                  serverUpdatedAt: res.serverUpdatedAt,
                });
              } else if (!hasShownServerConflictRef.current) {
                hasShownServerConflictRef.current = true;
                showSaveToast('Конфлікт синхронізації: серверна версія потребує перевірки');
              }
            }
          })
          .catch(() => {});
      }
    }
  }, [
    savePhase.saveRevision,
    isRecoveryReady,
    pendingRecovery,
    savePhase.isSavingToStorage,
    savePhase.hasPendingSave,
    savePhase.hasSaveError,
    offlineSyncState.isOnline,
    persistProjectNow,
    showSaveToast,
  ]);

  // Synchronize active stage placements when user changes scene manually (when not playing animation)

  useEffect(() => {
    if (!isPlaying && currentScene) {
      if (lastLoadedSceneIdRef.current !== currentScene.id) {
        lastLoadedSceneIdRef.current = currentScene.id;
        switchHistoryContext(currentScene.id, JSON.parse(JSON.stringify(effectiveScenePlacements)));
        setSelectedIds([]);
        setPlaybackProgress(0);
      }
    }
  }, [currentSceneId, currentScene, isPlaying, effectiveScenePlacements, switchHistoryContext]);

  // Effective scene representation reflecting activeScenery for reactive live diffs & Undo/Redo
  const effectiveCurrentScene = useMemo(() => {
    if (!currentScene) return currentScene;
    return {
      ...currentScene,
      sceneryProps: activeScenery,
    };
  }, [currentScene, activeScenery]);

  const handleToggleProfile = useCallback((newProfile: UserProfile) => {
    setProfile(newProfile);
    try {
      localStorage.setItem('stagecraft_user_profile', newProfile);
    } catch (e) {
      // ignore
    }
    if (newProfile === 'director') {
      setLayers((prev) => ({
        ...prev,
        grid: false,
        coordinates: false,
        sceneryLabels: false,
      }));
    } else {
      setLayers((prev) => ({
        ...prev,
        grid: true,
        coordinates: false,
        sceneryLabels: true,
      }));
    }
  }, []);

  // Arbitrary scenes comparison (Diff Scene A -> Scene B)
  const [compareSceneId, setCompareSceneId] = useState<string | null>(null);

  // Compute Scene Differences (between compared scene / previous scene and current scene) with caching for high performance
  const sceneDiff = useMemo(() => {
    const rawBaseScene = compareSceneId ? project.scenes.find((s) => s.id === compareSceneId) : prevScene;
    if (!rawBaseScene) return getCachedSceneDifference(null, effectiveCurrentScene);

    const baseComposedProps = composeScenePlacements(
      project.masterScenery || [],
      rawBaseScene.sceneryProps || [],
      rawBaseScene.id
    );
    const baseScene: StageScene = {
      ...rawBaseScene,
      sceneryProps: baseComposedProps,
    };

    return getCachedSceneDifference(baseScene, effectiveCurrentScene);
  }, [compareSceneId, project.scenes, project.masterScenery, prevScene, effectiveCurrentScene]);

  // Transient 2-second highlight for Scene Diff hover (Requirement 3)
  const [highlightedDiff, setHighlightedDiff] = useState<{
    instanceId: string;
    type: 'added' | 'removed' | 'moved';
  } | null>(null);
  const highlightTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const handleHighlightDiffItem = useCallback((instanceId: string, type: 'added' | 'removed' | 'moved') => {
    if (highlightTimeoutRef.current) {
      clearTimeout(highlightTimeoutRef.current);
    }
    if (!instanceId) {
      setHighlightedDiff(null);
      return;
    }
    setHighlightedDiff({ instanceId, type });
    highlightTimeoutRef.current = setTimeout(() => {
      setHighlightedDiff((curr) => (curr?.instanceId === instanceId ? null : curr));
    }, 2000);
  }, []);

  useEffect(() => {
    return () => {
      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
    };
  }, []);

  // Real-time Soft Warning Collision Detection with vertical platform stacking & haptic feedback
  const collisionResult = useMemo(() => {
    return detectSoftCollisions(activeScenery, catalogMap, { triggerHapticsOnNew: true });
  }, [activeScenery, catalogMap]);
  const collidingIds = collisionResult.collidingIds;

  // Lazy & Cached PhysicsSafetyEngine report (evaluates on committed placements, not on every drag frame)
  const [isClearanceManualActive, setIsClearanceManualActive] = useState<boolean>(false);
  const safetyReport = useMemo(() => {
    return computeStageSafetyReport(
      effectiveScenePlacements,
      catalogMap,
      project.dimensions,
      appSettings.physicsSafety,
      { forceClearanceCheck: isClearanceManualActive }
    );
  }, [effectiveScenePlacements, catalogMap, project.dimensions, appSettings.physicsSafety, isClearanceManualActive]);
  const mobileSafety = useMemo(() => {
    const alerts: SafetyAlertItem[] = [];
    if (safetyReport.weightLimitExceeded) {
      alerts.push({
        id: 'weight-limit',
        level: 'critical',
        title: 'Перевищено допустиме навантаження',
        detail: `${safetyReport.totalStageWeightKg.toFixed(0)} кг із ${safetyReport.maxTotalWeightKg ?? '—'} кг`,
      });
    }
    if (safetyReport.heightLimitExceeded) {
      alerts.push({
        id: 'height-limit',
        level: 'critical',
        title: 'Перевищено допустиму висоту',
        detail: `${safetyReport.maxStageElevationZ.toFixed(1).replace(/\.0$/, "")} м із ${safetyReport.maxHeightZ ?? '—'} м`,
      });
    }
    safetyReport.overloadedPlatforms
      .filter((platform) => platform.isOverloaded && !platform.isIgnored)
      .forEach((platform) => {
        alerts.push({
          id: `platform-${platform.platformInstanceId}`,
          level: 'warning',
          title: `Перевантажено: ${platform.platformName}`,
          detail: `${platform.currentLoadKg.toFixed(0)} кг із ${platform.maxLoadKg} кг`,
        });
      });
    safetyReport.boundaryViolations.forEach((violation) => {
      alerts.push({
        id: `boundary-${violation.instanceId}`,
        level: 'warning',
        title: `Порушено межі сцени: ${violation.itemName}`,
        detail: `Вихід за межі ${violation.overflowMeters.toFixed(2)} м`,
      });
    });
    safetyReport.clearanceCorridors
      .filter((corridor) => corridor.isBlocked)
      .forEach((corridor) => {
        alerts.push({
          id: `clearance-${corridor.id}`,
          level: 'warning',
          title: `Перекрито прохід: ${corridor.label}`,
          detail: `Вільно ${corridor.actualMinWidthMeters.toFixed(2)} м, потрібно ${corridor.requiredWidthMeters.toFixed(2)} м`,
        });
      });

    const level: SafetyLevel = safetyReport.hasBlockingViolation
      ? 'critical'
      : alerts.length > 0
        ? 'warning'
        : 'ok';
    return { alerts, level };
  }, [safetyReport]);

  // Selected item lookup
  const selectedSceneryPlacement = useMemo(() => {
    if (!selectedId) return null;
    return activeScenery.find((p) => p.instanceId === selectedId) || null;
  }, [activeScenery, selectedId]);

  const selectedSceneryItem = useMemo(() => {
    if (!selectedSceneryPlacement) return null;
    return catalogMap.get(selectedSceneryPlacement.elementId) || null;
  }, [selectedSceneryPlacement, catalogMap]);

  // --- TRANSITION ANIMATION PLAYBACK LOOP ---
  useEffect(() => {
    if (!isPlaying) {
      if (playbackRef.current) cancelAnimationFrame(playbackRef.current);
      lastTimeRef.current = null;
      return;
    }

    if (!nextScene) {
      setIsPlaying(false);
      return;
    }

    const durationMs = (currentScene.durationSec || 10) * 1000;

    const animate = (time: number) => {
      if (lastTimeRef.current === null) {
        lastTimeRef.current = time;
      }
      const delta = time - lastTimeRef.current;
      lastTimeRef.current = time;

      setPlaybackProgress((prev) => {
        const nextP = prev + delta / durationMs;
        if (nextP >= 1) {
          // Reached destination scene!
          setCurrentSceneId(nextScene.id);
          setIsPlaying(false);
          return 0;
        }
        return nextP;
      });

      playbackRef.current = requestAnimationFrame(animate);
    };

    playbackRef.current = requestAnimationFrame(animate);

    return () => {
      if (playbackRef.current) cancelAnimationFrame(playbackRef.current);
    };
  }, [isPlaying, currentScene, nextScene]);

  // Interpolate stage scenery during playback scrubbing
  useEffect(() => {
    if (playbackProgress > 0 && playbackProgress < 1 && nextScene) {
      const activeEasing = currentScene?.easing || timelineEasing || 'ease-in-out';
      const t = applyEasing(playbackProgress, activeEasing);

      // Interpolate Scenery
      const currAll = composeScenePlacements(project.masterScenery || [], currentScene.sceneryProps, currentScene.id);
      const nextAll = composeScenePlacements(project.masterScenery || [], nextScene.sceneryProps, nextScene.id);
      const currMap = new Map(currAll.map((p) => [p.instanceId, p]));
      const nextMap = new Map(nextAll.map((p) => [p.instanceId, p]));

      const interpolatedScenery: StagePlacement[] = [];

      for (const [id, nextP] of nextMap.entries()) {
        const currP = currMap.get(id);
        if (currP) {
          interpolatedScenery.push({
            ...currP,
            x: Number(lerp(currP.x, nextP.x, t).toFixed(2)),
            y: Number(lerp(currP.y, nextP.y, t).toFixed(2)),
            rotation: Math.round(lerpAngle(currP.rotation, nextP.rotation, t)),
            opacity: lerp(currP.opacity, nextP.opacity, t),
          });
        } else {
          // Newly introduced prop fading in
          interpolatedScenery.push({
            ...nextP,
            opacity: t,
          });
        }
      }

      // Struck props fading out
      for (const [id, currP] of currMap.entries()) {
        if (!nextMap.has(id)) {
          interpolatedScenery.push({
            ...currP,
            opacity: 1 - t,
          });
        }
      }

      setActiveScenery(interpolatedScenery);
    }
  }, [playbackProgress, currentScene, nextScene, timelineEasing]);

  // --- ACTIONS & MUTATIONS ---

  // Interaction handlers for smooth drag & rotate with 10-step history tracking + changeLog snapshot
  const handleInteractionStart = useCallback(() => {
    interactionStartSnapshotRef.current = activeScenery;
    beginHistoryAction();
  }, [beginHistoryAction, activeScenery]);

  const handleInteractionEnd = useCallback(() => {
    // Auto-calculate stacked Z elevation for items resting on platforms!
    let hasZChanges = false;
    let stackedPlatformName: string | undefined = undefined;
    let stackedHeight = 0;

    const resolvedScenery = activeScenery.map((placement) => {
      const catItem = catalogMap.get(placement.elementId);
      // Only auto-stack non-platform physical furniture/scenery (never lighting zones)
      if (catItem && !catItem.isPlatform && catItem.category !== 'lighting') {
        const { z: physicalZ, platformName } = calculatePhysicalZ(
          placement.x,
          placement.y,
          activeScenery,
          catalogMap,
          {
            width: (catItem.width || 1) * (placement.scaleX || 1),
            depth: (catItem.depth || 1) * (placement.scaleY || 1),
            rotation: placement.rotation || 0,
          }
        );
        if (placement.z !== physicalZ) {
          hasZChanges = true;
          if (physicalZ > 0 && platformName) {
            stackedPlatformName = platformName;
            stackedHeight = physicalZ;
          }
          return { ...placement, z: physicalZ };
        }
      }
      return placement;
    });

    const finalScenery = hasZChanges ? resolvedScenery : activeScenery;
    if (hasZChanges) {
      setActiveScenery(finalScenery, false);
      if (stackedPlatformName) {
        triggerHaptic(15);
        showSaveToast(`Об'єкт на помості «${stackedPlatformName}» (+${stackedHeight}м)`);
      }
    }

    const committed = commitHistoryAction(finalScenery);
    const startSnap = interactionStartSnapshotRef.current;
    interactionStartSnapshotRef.current = null;

    if (committed || hasZChanges) {
      setProject((prev) => {
        const targetScene = prev.scenes.find((s) => s.id === currentSceneId);
        const updatedLogs = startSnap
          ? buildSceneChangeLogsFromDiff(startSnap, finalScenery, targetScene?.objectChangeLogs)
          : targetScene?.objectChangeLogs;
        return reconcileProjectWithComposedScene(prev, currentSceneId, finalScenery, {
          objectChangeLogs: updatedLogs,
        });
      });
    }
  }, [commitHistoryAction, activeScenery, currentSceneId, catalogMap, setActiveScenery, showSaveToast]);

  // Undo last action on stage
  const handleUndo = useCallback(() => {
    const previousState = undo();
    if (previousState) {
      setProject((prev) => reconcileProjectWithComposedScene(prev, currentSceneId, previousState));

      setSelectedIds((curr) => curr.filter((id) => previousState.some((p) => p.instanceId === id)));
      showSaveToast('Дію скасовано (Undo)');
    }
  }, [undo, currentSceneId, showSaveToast]);

  // Redo undone action on stage
  const handleRedo = useCallback(() => {
    const nextState = redo();
    if (nextState) {
      setProject((prev) => reconcileProjectWithComposedScene(prev, currentSceneId, nextState));

      setSelectedIds((curr) => curr.filter((id) => nextState.some((p) => p.instanceId === id)));
      showSaveToast('Дію повторено (Redo)');
    }
  }, [redo, currentSceneId, showSaveToast]);

  // Apply updated stage dimensions
  const handleApplyDimensions = useCallback((newDims: StageDimensions) => {
    setProject((prev) => ({
      ...prev,
      dimensions: newDims,
      updatedAt: new Date().toISOString(),
    }));
    setIsResizeModalOpen(false);
    showSaveToast(`Розміри планшета оновлено: ${newDims.width}×${newDims.depth}м`);
  }, [showSaveToast]);

  // Update placed scenery (respecting lock state unless toggling lock, and stage height Z guard)
  const handleUpdateScenery = useCallback(
    (instanceId: string, updated: Partial<StagePlacement>, commitToHistory = true) => {
      if (updated.z !== undefined) {
        const targetPlacement = activeScenery.find((p) => p.instanceId === instanceId);
        const catItem = targetPlacement ? catalogMap.get(targetPlacement.elementId) : undefined;
        const guard = guardPlacementLimit(
          catItem,
          updated.z,
          activeScenery,
          catalogMap,
          project.dimensions,
          appSettings.physicsSafety,
          instanceId
        );
        if (!guard.allowed) {
          showSaveToast(guard.reason || 'Перевищено ліміт висоти сцени');
          triggerHaptic(20);
          return;
        }
      }

      const isTogglingLock = 'isLocked' in updated || 'lock' in updated || 'locked' in updated;
      const nextScenery = activeScenery.map((p) => {
        if (p.instanceId !== instanceId) return p;
        const isLocked = isPlacementLocked(p);
        if (isLocked && !isTogglingLock) return p;
        const merged = { ...p, ...updated };
        return isTogglingLock ? withNormalizedLock(merged) : merged;
      });

      if (commitToHistory) {
        recordHistory(nextScenery);
        const prevPlacement = activeScenery.find((p) => p.instanceId === instanceId) ?? null;
        const nextPlacement = nextScenery.find((p) => p.instanceId === instanceId);
        const logEntry = nextPlacement
          ? createPlacementChangeLogEntry(prevPlacement, nextPlacement)
          : null;

        setProject((prev) => {
          const activeScene = prev.scenes.find((s) => s.id === currentSceneId);
          const nextLogs = logEntry
            ? appendSceneChangeLog(activeScene?.objectChangeLogs, instanceId, logEntry)
            : activeScene?.objectChangeLogs;
          return reconcileProjectWithComposedScene(prev, currentSceneId, nextScenery, {
            objectChangeLogs: nextLogs,
          });
        });
      } else {
        setActiveScenery(nextScenery, false);
      }
    },
    [activeScenery, recordHistory, setActiveScenery, currentSceneId, catalogMap, project.dimensions, appSettings.physicsSafety, showSaveToast]
  );

  // Atomic batch update for multi-selected scenery during group drag
  const handleUpdateSceneryBatch = useCallback(
    (updates: Record<string, Partial<StagePlacement>>, commitToHistory = false) => {
      const nextScenery = activeScenery.map((p) => {
        const updated = updates[p.instanceId];
        if (!updated) return p;
        const isLocked = isPlacementLocked(p);
        const isTogglingLock = 'isLocked' in updated || 'lock' in updated || 'locked' in updated;
        if (isLocked && !isTogglingLock) return p;
        const merged = { ...p, ...updated };
        return isTogglingLock ? withNormalizedLock(merged) : merged;
      });

      if (commitToHistory) {
        recordHistory(nextScenery);

        setProject((prev) => {
          const activeScene = prev.scenes.find((s) => s.id === currentSceneId);
          const nextLogs = buildSceneChangeLogsFromDiff(
            activeScenery,
            nextScenery,
            activeScene?.objectChangeLogs
          );
          return reconcileProjectWithComposedScene(prev, currentSceneId, nextScenery, {
            objectChangeLogs: nextLogs,
          });
        });
      } else {
        setActiveScenery(nextScenery, false);
      }
    },
    [activeScenery, recordHistory, setActiveScenery, currentSceneId]
  );

  // Atomic global Z-order reordering from Layer Management drag-and-drop
  const handleReorderLayers = useCallback(
    (zOrderUpdates: Record<string, number>) => {
      const nextScenery = activeScenery.map((p) => {
        if (!(p.instanceId in zOrderUpdates)) return p;
        return { ...p, zOrder: zOrderUpdates[p.instanceId] };
      });

      recordHistory(nextScenery);

      setProject((prev) => {
        const nextMaster = (prev.masterScenery || []).map((m) => {
          if (!(m.instanceId in zOrderUpdates)) return m;
          return { ...m, zOrder: zOrderUpdates[m.instanceId], isMaster: true, layer: 'master' as const };
        });

        const nextScenes = prev.scenes.map((s) => {
          if (s.id !== currentSceneId) return s;
          return {
            ...s,
            sceneryProps: s.sceneryProps.map((p) => {
              if (!(p.instanceId in zOrderUpdates)) return p;
              return { ...p, zOrder: zOrderUpdates[p.instanceId] };
            }),
            objectChangeLogs: buildSceneChangeLogsFromDiff(activeScenery, nextScenery, s.objectChangeLogs, {
              actionOverride: 'z-order',
            }),
          };
        });

        return {
          ...prev,
          masterScenery: nextMaster,
          scenes: nextScenes,
          updatedAt: new Date().toISOString(),
        };
      });

      showSaveToast('Порядок шарів оновлено');
    },
    [activeScenery, recordHistory, currentSceneId, showSaveToast]
  );

  // Revert a single placement using an entry from objectChangeLogs
  const handleRevertChangeLog = useCallback(
    (instanceId: string, entryId: string) => {
      const currentPlacement = activeScenery.find((p) => p.instanceId === instanceId);
      const entry = currentScene?.objectChangeLogs?.[instanceId]?.find((e) => e.id === entryId);
      if (!currentPlacement || !entry) return;

      const { nextPlacement, nextLogs, changed } = revertPlacementWithLog(
        currentPlacement,
        entry,
        currentScene?.objectChangeLogs
      );
      if (!changed) return;

      const nextScenery = activeScenery.map((p) =>
        p.instanceId === instanceId ? nextPlacement : p
      );
      recordHistory(nextScenery);

      setProject((prev) => {
        const isMaster = (prev.masterScenery || []).some((m) => m.instanceId === instanceId);
        return {
          ...prev,
          masterScenery: isMaster
            ? (prev.masterScenery || []).map((m) =>
                m.instanceId === instanceId ? { ...nextPlacement, isMaster: true, layer: 'master' as const } : m
              )
            : prev.masterScenery,
          scenes: prev.scenes.map((s) =>
            s.id !== currentSceneId
              ? s
              : {
                  ...s,
                  sceneryProps: isMaster
                    ? s.sceneryProps
                    : s.sceneryProps.map((p) => (p.instanceId === instanceId ? nextPlacement : p)),
                  objectChangeLogs: nextLogs,
                }
          ),
          updatedAt: new Date().toISOString(),
        };
      });

      showSaveToast('Відкат зміни виконано');
    },
    [activeScenery, currentScene, currentSceneId, recordHistory, showSaveToast]
  );

  // Apply calibrated SVG/PDF/DXF/Image floorplan underlay and optionally import entities
  const handleApplyPlanUnderlay = useCallback(
    (underlay: PlanUnderlayConfig | undefined) => {
      setProject((prev) => ({
        ...prev,
        planUnderlay: underlay,
        updatedAt: new Date().toISOString(),
      }));
      showSaveToast(underlay ? `Підкладку «${underlay.name}» застосовано` : 'Підкладку плану видалено');
    },
    [showSaveToast]
  );

  const handleImportPlanEntities = useCallback(
    (entities: ImportedVectorEntity[], underlay: PlanUnderlayConfig) => {
      const createdCatalogItems: SceneryItem[] = [];
      const createdPlacements: StagePlacement[] = [];
      let workingScenery = [...activeScenery];
      const workingCatalogMap = new Map(catalogMap);
      let skippedCount = 0;

      entities.forEach((ent, idx) => {
        const catId = `cat-imp-${Date.now()}-${idx}`;
        const newCatItem: SceneryItem = {
          id: catId,
          name: ent.name,
          category: ent.category,
          width: ent.width,
          depth: ent.depth,
          height: ent.height,
          isPlatform: ent.isPlatform,
          platformHeight: ent.isPlatform ? ent.height : undefined,
          weight: ent.isPlatform ? 45 : 15,
          color: ent.color,
          shape: ent.shape,
          isImported: true,
        };

        const limit = guardPlacementLimit(
          newCatItem,
          0,
          workingScenery,
          workingCatalogMap,
          project.dimensions,
          appSettings.physicsSafety
        );
        if (!limit.allowed) {
          skippedCount++;
          return;
        }

        const placement: StagePlacement = {
          instanceId: `inst-imp-${Date.now()}-${idx}`,
          elementId: catId,
          name: ent.name,
          x: ent.x,
          y: ent.y,
          rotation: ent.rotation,
          scaleX: 1,
          scaleY: 1,
          z: 0,
          opacity: 1,
          visible: true,
          zOrder: workingScenery.length + 1,
          isImported: true,
        };

        workingCatalogMap.set(catId, newCatItem);
        workingScenery = [...workingScenery, placement];
        createdCatalogItems.push(newCatItem);
        createdPlacements.push(placement);
      });

      if (createdPlacements.length > 0) {
        recordHistory(workingScenery);
      }

      setProject((prev) => ({
        ...prev,
        planUnderlay: underlay,
        catalog: [...prev.catalog, ...createdCatalogItems],
        scenes: prev.scenes.map((s) =>
          s.id !== currentSceneId
            ? s
            : {
                ...s,
                sceneryProps: [...s.sceneryProps, ...createdPlacements],
                objectChangeLogs: buildSceneChangeLogsFromDiff(
                  activeScenery,
                  workingScenery,
                  s.objectChangeLogs,
                  { actionOverride: 'create' }
                ),
              }
        ),
        updatedAt: new Date().toISOString(),
      }));

      showSaveToast(
        skippedCount > 0
          ? `Імпортовано ${createdPlacements.length} об’єктів (${skippedCount} пропущено через ліміт)`
          : `Імпортовано підкладку та ${createdPlacements.length} об’єктів`
      );
    },
    [activeScenery, catalogMap, project.dimensions, appSettings.physicsSafety, recordHistory, currentSceneId, showSaveToast]
  );

  // Drop new scenery onto stage
  const handleDropNewScenery = useCallback((elementId: string, x: number, y: number, itemOverride?: SceneryItem) => {
    const item = itemOverride || catalogMap.get(elementId);
    if (!item) return;

    const isLighting = item.category === 'lighting';

    // Lighting spots sit as an optical overlay above props and never get pushed away by physical collisions
    let freeX = Number(x.toFixed(2));
    let freeY = Number(y.toFixed(2));
    if (!isLighting) {
      const freePos = findNearestFreePosition(
        {
          width: item.width || 1,
          depth: item.depth || 1,
          rotation: 0,
          isPlatform: Boolean(item.isPlatform),
        },
        x,
        y,
        activeScenery,
        catalogMap,
        project.dimensions.width,
        project.dimensions.depth
      );
      freeX = freePos.x;
      freeY = freePos.y;

      if (freePos.wasAdjusted && freePos.collidingWith) {
        showSaveToast(`📍 Точка зайнята (${freePos.collidingWith.name || 'об\'єктом'}). Розміщено поруч (X: ${freeX}м, Y: ${freeY}м)`);
        triggerHaptic(15);
      }
    }

    // Detect if there is a platform at (freeX, freeY) so non-platform items auto-stack!
    let initialZ = item.zElevation !== undefined ? item.zElevation : 0;
    if (!isLighting && !item.isPlatform && initialZ === 0) {
      const { z: physicalZ } = calculatePhysicalZ(
        freeX,
        freeY,
        activeScenery,
        catalogMap,
        {
          width: item.width || 1,
          depth: item.depth || 1,
          rotation: 0,
        }
      );
      if (physicalZ > 0) {
        initialZ = physicalZ;
        triggerHaptic(15);
      }
    }

    // PhysicsSafetyEngine stage weight & height limit guard
    const limitGuard = guardPlacementLimit(
      item,
      initialZ,
      activeScenery,
      catalogMap,
      project.dimensions,
      appSettings.physicsSafety
    );
    if (!limitGuard.allowed) {
      showSaveToast(limitGuard.reason || 'Об’єкт перевищує ліміти безпеки сцени');
      triggerHaptic(25);
      return;
    }

    const newPlacement: StagePlacement = {
      instanceId: `inst-${Date.now()}-${Math.random().toString(36).substr(2, 4)}`,
      elementId: item.id,
      name: item.name,
      x: freeX,
      y: freeY,
      rotation: 0,
      scaleX: 1,
      scaleY: 1,
      z: initialZ,
      opacity: 1,
      visible: true,
      zOrder: activeScenery.length + 1,
      generatedByAI: item.generatedByAI,
      sourcePrompt: item.sourcePrompt,
    };

    const nextScenery = [...activeScenery, newPlacement];
    recordHistory(nextScenery);
    setSelectedIds([newPlacement.instanceId]);
    setInspectorTab('object');

    const createEntry = createPlacementChangeLogEntry(null, newPlacement, {
      actionOverride: 'create',
      itemName: item.name,
    });

    setProject((prev) => {
      // Ensure catalog has the item if itemOverride is provided
      const hasItem = prev.catalog.some((c) => c.id === item.id);
      const updatedCatalog = hasItem ? prev.catalog : [...prev.catalog, item];
      return {
        ...prev,
        catalog: updatedCatalog,
        scenes: prev.scenes.map((s) =>
          s.id === currentSceneId
            ? {
                ...s,
                sceneryProps: [...s.sceneryProps, newPlacement],
                objectChangeLogs: createEntry
                  ? appendSceneChangeLog(s.objectChangeLogs, newPlacement.instanceId, createEntry)
                  : s.objectChangeLogs,
              }
            : s
        ),
        updatedAt: new Date().toISOString(),
      };
    });

    // Auto-enable scenery / furniture / lighting layer so newly placed item is visible
    setLayers((l) => {
      const nextCategoryVisibility =
        l.categoryVisibility?.[item.category] === false
          ? { ...l.categoryVisibility, [item.category]: true }
          : l.categoryVisibility;
      if (item.category === 'lighting' && (l.lighting === false || nextCategoryVisibility !== l.categoryVisibility)) {
        return { ...l, lighting: true, categoryVisibility: nextCategoryVisibility };
      }
      if (item.category === 'furniture' && (!l.furniture || nextCategoryVisibility !== l.categoryVisibility)) {
        return { ...l, furniture: true, categoryVisibility: nextCategoryVisibility };
      }
      if (item.category !== 'furniture' && item.category !== 'lighting' && (!l.scenery || nextCategoryVisibility !== l.categoryVisibility)) {
        return { ...l, scenery: true, categoryVisibility: nextCategoryVisibility };
      }
      return l;
    });

    showSaveToast(`Об'єкт «${item.name}» додано`);
  }, [
    catalogMap, 
    activeScenery, 
    recordHistory, 
    setInspectorTab,
    currentSceneId, 
    project.dimensions.width, 
    project.dimensions.depth, 
    appSettings.physicsSafety,
    showSaveToast
  ]);

  // Admissible collision separation helper (respects lock, safety limits & bounds)
  const handleSeparateCollision = useCallback((instanceId: string) => {
    const result = resolveSafeCollisionSeparation(
      instanceId,
      activeScenery,
      catalogMap,
      project.dimensions,
      appSettings.physicsSafety
    );
    if (!result.ok || result.x === undefined || result.y === undefined) {
      triggerHaptic(24);
      showSaveToast(result.message);
      return;
    }

    handleUpdateScenery(
      instanceId,
      {
        x: result.x,
        y: result.y,
        ...(result.z !== undefined ? { z: result.z } : {}),
      },
      true
    );
    triggerHaptic(18);
    showSaveToast(result.message);
  }, [activeScenery, catalogMap, project.dimensions, appSettings.physicsSafety, handleUpdateScenery, showSaveToast]);

  // Save Scene Snapshot: fixes current live positions into the current scene!
  const handleSaveSceneSnapshot = useCallback(() => {
    setProject((prev) => {
      const masterIds = new Set((prev.masterScenery || []).map((m) => m.instanceId));
      const nextMaster = (prev.masterScenery || []).map((m) => {
        const live = activeScenery.find((p) => p.instanceId === m.instanceId);
        return live ? { ...m, ...live, isMaster: true, layer: 'master' as const } : m;
      });
      const sceneOnlyProps = activeScenery.filter((p) => !masterIds.has(p.instanceId));

      const updatedScenes = prev.scenes.map((s) => {
        if (s.id === currentSceneId) {
          return {
            ...s,
            sceneryProps: JSON.parse(JSON.stringify(sceneOnlyProps)),
          };
        }
        return s;
      });
      return {
        ...prev,
        masterScenery: nextMaster,
        scenes: updatedScenes,
        updatedAt: new Date().toISOString(),
      };
    });
    showSaveToast('Стан сцени зафіксовано');
  }, [currentSceneId, activeScenery, showSaveToast]);

  // Create new scene: inherits dynamic props while master props remain globally attached, and auto-numbers scenes sequentially
  const handleCreateScene = useCallback((pictureId?: string) => {
    const newSceneId = `scene-${Date.now()}`;

    setProject((prev) => {
      const masterIds = new Set((prev.masterScenery || []).map((m) => m.instanceId));
      const sceneOnlyProps = activeScenery.filter((p) => !masterIds.has(p.instanceId));
      const { scenes, pictures } = createSceneWithAutoNumbering(prev.scenes, prev.pictures, {
        newSceneId,
        pictureId,
        inheritedSceneryProps: sceneOnlyProps,
      });

      return {
        ...prev,
        pictures,
        scenes,
        updatedAt: new Date().toISOString(),
      };
    });

    setCurrentSceneId(newSceneId);
    showSaveToast('Створено нову сцену');
  }, [activeScenery, showSaveToast]);

  const handleDuplicateScene = useCallback((sceneId: string) => {
    const exists = project.scenes.some((s) => s.id === sceneId);
    if (!exists) return;

    const copyId = `scene-${Date.now()}`;
    setProject((prev) => {
      const { scenes, pictures } = duplicateSceneWithAutoNumbering(
        prev.scenes,
        prev.pictures,
        sceneId,
        copyId
      );
      return {
        ...prev,
        pictures,
        scenes,
        updatedAt: new Date().toISOString(),
      };
    });

    setCurrentSceneId(copyId);
    showSaveToast('Сцену продубльовано');
  }, [project.scenes, showSaveToast]);

  const handleDeleteScene = useCallback((sceneId: string) => {
    if (project.scenes.length <= 1) return;

    const { fallbackSceneId } = deleteSceneWithAutoNumbering(
      project.scenes,
      project.pictures,
      sceneId
    );

    setProject((prev) => {
      const { scenes, pictures } = deleteSceneWithAutoNumbering(
        prev.scenes,
        prev.pictures,
        sceneId
      );
      return {
        ...prev,
        pictures,
        scenes,
        updatedAt: new Date().toISOString(),
      };
    });

    if (currentSceneId === sceneId && fallbackSceneId) {
      setCurrentSceneId(fallbackSceneId);
    }
    showSaveToast('Сцену видалено');
  }, [project.scenes, project.pictures, currentSceneId, showSaveToast]);

  const handleUpdateScene = useCallback((sceneId: string, updated: Partial<StageScene>) => {
    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, ...updated } : s)),
      updatedAt: new Date().toISOString(),
    }));
  }, []);

  const updateSceneActors = useCallback(
    (sceneId: string, mutate: (actors: ActorPlacement[]) => ActorPlacement[]) => {
      setProject((prev) => ({
        ...prev,
        scenes: prev.scenes.map((s) => (s.id === sceneId ? { ...s, actors: mutate(s.actors ?? []) } : s)),
        updatedAt: new Date().toISOString(),
      }));
    },
    []
  );

  const handleMoveActor = useCallback(
    (actorId: string, point: Point) => {
      updateSceneActors(currentSceneId, (list) =>
        list.map((a) => (a.actorId === actorId ? { ...a, x: point.x, y: point.y } : a))
      );
    },
    [currentSceneId, updateSceneActors]
  );

  const handleChangeActorPath = useCallback(
    (actorId: string, waypoints: Point[]) => {
      updateSceneActors(currentSceneId, (list) =>
        list.map((a) => (a.actorId === actorId ? { ...a, waypoints } : a))
      );
    },
    [currentSceneId, updateSceneActors]
  );

  const handleToggleActor = useCallback(
    (actorId: string) => {
      updateSceneActors(currentSceneId, (list) => {
        const existing = list.find((a) => a.actorId === actorId);
        if (existing) {
          return list.map((a) => (a.actorId === actorId ? { ...a, visible: !a.visible, waypoints: [] } : a));
        }
        // нова поява: де актор був у попередній сцені, або перед сценою біля CL
        const before = prevScene?.actors?.find((a) => a.actorId === actorId && a.visible);
        return [
          ...list,
          {
            actorId,
            instanceId: `${actorId}-${currentSceneId}`,
            x: before?.x ?? 0,
            y: before?.y ?? Math.min(3, project.dimensions.depth / 2),
            rotation: 0,
            z: 0,
            visible: true,
          },
        ];
      });
    },
    [currentSceneId, prevScene, project.dimensions.depth, updateSceneActors]
  );

  const handleReorderScenes = useCallback((newScenes: StageScene[]) => {
    setProject((prev) => {
      const { scenes, pictures } = reorderScenesWithAutoNumbering(newScenes, prev.pictures);
      return {
        ...prev,
        pictures,
        scenes,
        updatedAt: new Date().toISOString(),
      };
    });
    showSaveToast('Порядок та нумерацію сцен оновлено');
  }, [showSaveToast]);

  const handleDetachFromMaster = useCallback((instanceId: string) => {
    const { updatedProject, detachedPlacement } = detachMasterObjectForScene(project, instanceId, currentSceneId);
    if (detachedPlacement) {
      setProject(updatedProject);
      const nextScenery = activeScenery.map((p) => (p.instanceId === instanceId ? detachedPlacement : p));
      recordHistory(nextScenery);
      setSelectedIds([detachedPlacement.instanceId]);
      showSaveToast('Декорацію відʼєднано від Master для цієї картини (локальна копія)');
      triggerHaptic(15);
    }
  }, [project, currentSceneId, activeScenery, recordHistory, showSaveToast]);

  const performConfirmedDelete = useCallback(
    (idsToDelete: string[]) => {
      const deletableIds = idsToDelete.filter((id) => {
        const item = activeScenery.find((p) => p.instanceId === id);
        return item && !isPlacementLocked(item);
      });
      if (deletableIds.length === 0) return;

      const deleteSet = new Set(deletableIds);
      const nextScenery = activeScenery.filter((p) => !deleteSet.has(p.instanceId));
      recordHistory(nextScenery);
      setProject((prev) => reconcileProjectWithComposedScene(prev, currentSceneId, nextScenery));
      setSelectedIds((prev) => prev.filter((id) => !deleteSet.has(id)));
      setPendingDeleteIds(null);
      showSaveToast(
        deletableIds.length > 1
          ? `Видалено ${deletableIds.length} об’єктів`
          : 'Об’єкт знято зі сцени'
      );
      triggerHaptic(12);
    },
    [activeScenery, recordHistory, currentSceneId, showSaveToast]
  );

  // Hard lock protection + in-app confirmation Dialog (zero window.confirm)
  const handleDeleteSelected = useCallback(() => {
    const idsToDelete = selectedIds.length > 0 ? selectedIds : (selectedId ? [selectedId] : []);
    if (idsToDelete.length === 0) return;

    const itemsToDelete = activeScenery.filter((p) => idsToDelete.includes(p.instanceId));
    if (itemsToDelete.length === 0) return;

    const unlockedItems = itemsToDelete.filter((p) => !isPlacementLocked(p));
    if (unlockedItems.length === 0) {
      triggerHaptic(22);
      showSaveToast('Зафіксований об’єкт не можна видалити — спершу зніміть фіксацію (L)');
      return;
    }

    const lockedSkipped = itemsToDelete.length - unlockedItems.length;
    if (lockedSkipped > 0) {
      showSaveToast(`Пропущено ${lockedSkipped} зафіксованих об’єктів`);
    }

    const unlockedIds = unlockedItems.map((p) => p.instanceId);
    const hasMaster = unlockedItems.some((p) => p.isMaster || p.layer === 'master');
    if (unlockedIds.length > 1 || hasMaster) {
      setPendingDeleteIds(unlockedIds);
      return;
    }

    performConfirmedDelete(unlockedIds);
  }, [selectedIds, selectedId, activeScenery, showSaveToast, performConfirmedDelete]);

  // Delete specific scenery item by ID with hard lock protection + in-app confirm for Master items
  const handleDeletePlacement = useCallback((instanceId: string) => {
    const item = activeScenery.find((p) => p.instanceId === instanceId);
    if (!item) return;

    if (isPlacementLocked(item)) {
      triggerHaptic(22);
      showSaveToast('Зафіксований об’єкт не можна видалити — спершу зніміть фіксацію (L)');
      return;
    }

    if (item.isMaster || item.layer === 'master') {
      setPendingDeleteIds([instanceId]);
      return;
    }

    performConfirmedDelete([instanceId]);
  }, [activeScenery, showSaveToast, performConfirmedDelete]);

  // Toggle lock state for all selected placements (or single placement)
  const handleToggleLockSelected = useCallback((targetId?: string) => {
    const idsToToggle = targetId 
      ? [targetId] 
      : (selectedIds.length > 0 ? selectedIds : (selectedId ? [selectedId] : []));
    if (idsToToggle.length === 0) return;

    const targetItems = activeScenery.filter((p) => idsToToggle.includes(p.instanceId));
    if (targetItems.length === 0) return;

    // If any item is unlocked, lock all; if all are already locked, unlock all
    const anyUnlocked = targetItems.some((p) => !isPlacementLocked(p));
    const nextLockState = anyUnlocked;

    const nextScenery = activeScenery.map((p) => {
      if (!idsToToggle.includes(p.instanceId)) return p;
      return withNormalizedLock(p, nextLockState);
    });

    recordHistory(nextScenery);

    const masterIds = new Set((project.masterScenery || []).map((m) => m.instanceId));

    setProject((prev) => {
      const nextMaster = (prev.masterScenery || []).map((m) => {
        if (!idsToToggle.includes(m.instanceId)) return m;
        return {
          ...m,
          isLocked: nextLockState,
          lock: nextLockState,
          locked: nextLockState,
        };
      });

      const nextScenes = prev.scenes.map((s) => {
        if (s.id !== currentSceneId) return s;
        return {
          ...s,
          sceneryProps: s.sceneryProps.map((p) => {
            if (!idsToToggle.includes(p.instanceId)) return p;
            return {
              ...p,
              isLocked: nextLockState,
              lock: nextLockState,
              locked: nextLockState,
            };
          }),
        };
      });

      return {
        ...prev,
        masterScenery: nextMaster,
        scenes: nextScenes,
        updatedAt: new Date().toISOString(),
      };
    });

    const count = idsToToggle.length;
    showSaveToast(
      nextLockState
        ? count > 1
          ? `Заблоковано ${count} об'єктів`
          : `Об'єкт заблоковано`
        : count > 1
        ? `Розблоковано ${count} об'єктів`
        : `Об'єкт розблоковано`
    );
    triggerHaptic(12);
  }, [selectedIds, selectedId, activeScenery, recordHistory, project.masterScenery, currentSceneId, showSaveToast]);

  // Quick duplication of selected object(s) with small offset (+0.4m on X, -0.4m on Y)
  const handleDuplicateSelected = useCallback((targetId?: string) => {
    const idsToDuplicate = targetId 
      ? [targetId] 
      : (selectedIds.length > 0 ? selectedIds : (selectedId ? [selectedId] : []));
    if (idsToDuplicate.length === 0) return;

    const itemsToDuplicate = activeScenery.filter((p) => idsToDuplicate.includes(p.instanceId));
    if (itemsToDuplicate.length === 0) return;

    const halfW = project.dimensions.width / 2;
    const wings = project.dimensions.wingsWidth || 3;
    const maxDepth = project.dimensions.depth;
    const apron = project.dimensions.apronDepth || 1.5;

    const offsetX = 0.4;
    const offsetY = -0.4;
    const timestamp = Date.now();

    const duplicatedPlacements: StagePlacement[] = itemsToDuplicate.map((orig, idx) => {
      let nextX = orig.x + offsetX;
      let nextY = orig.y + offsetY;

      // Keep within stage and apron bounds
      if (nextX > halfW + wings - 0.5) nextX = orig.x - offsetX;
      if (nextY < -apron + 0.3) nextY = orig.y - offsetY;
      if (nextY > maxDepth + 1.0) nextY = orig.y - offsetY;

      nextX = Number(nextX.toFixed(2));
      nextY = Number(nextY.toFixed(2));

      // Use existing collision logic (findNearestFreePosition) to find non-colliding location if target is obstructed
      const catItem = catalogMap.get(orig.elementId);
      const freePos = findNearestFreePosition(
        {
          width: (catItem?.width || 1) * (orig.scaleX || 1),
          depth: (catItem?.depth || 1) * (orig.scaleY || 1),
          rotation: orig.rotation || 0,
          isPlatform: Boolean(catItem?.isPlatform),
        },
        nextX,
        nextY,
        activeScenery,
        catalogMap,
        project.dimensions.width,
        project.dimensions.depth
      );

      const finalX = freePos.wasAdjusted ? freePos.x : nextX;
      const finalY = freePos.wasAdjusted ? freePos.y : nextY;

      return {
        ...orig,
        instanceId: `inst-${timestamp}-${idx}-${Math.random().toString(36).substr(2, 4)}`,
        name: itemsToDuplicate.length === 1 ? `${orig.name || 'Декорація'} (копія)` : orig.name,
        x: finalX,
        y: finalY,
        isMaster: false,
        layer: 'scene' as const,
        isLocked: false,
        lock: false,
        locked: false,
        sceneOverrides: undefined,
      };
    });

    const nextScenery = [...activeScenery, ...duplicatedPlacements];
    recordHistory(nextScenery);

    const newIds = duplicatedPlacements.map((p) => p.instanceId);
    setSelectedIds(newIds);

    setProject((prev) => ({
      ...prev,
      scenes: prev.scenes.map((s) =>
        s.id === currentSceneId
          ? { ...s, sceneryProps: [...s.sceneryProps, ...duplicatedPlacements] }
          : s
      ),
      updatedAt: new Date().toISOString(),
    }));

    const count = duplicatedPlacements.length;
    showSaveToast(
      count > 1 
        ? `Продубльовано ${count} об'єктів (+0.4м)` 
        : `Декорацію продубльовано (+0.4м, -0.4м)`
    );
    triggerHaptic(15);
  }, [selectedIds, selectedId, activeScenery, project.dimensions, recordHistory, currentSceneId, showSaveToast]);

  // Backward-compatible alias for single item duplication
  const handleDuplicatePlacement = useCallback((targetId?: string) => {
    handleDuplicateSelected(targetId);
  }, [handleDuplicateSelected]);

  // Rotate selected item(s): if 1 item, rotates in place; if 2+ items, rotates around common group center
  const handleRotateSelected = useCallback((deltaAngle: number = 90) => {
    if (selectedIds.length === 0) return;
    const nextScenery = rotatePlacementsGroup(activeScenery, selectedIds, deltaAngle, catalogMap);
    recordHistory(nextScenery);

    setProject((prev) => reconcileProjectWithComposedScene(prev, currentSceneId, nextScenery));

    showSaveToast(selectedIds.length > 1 ? `Груповий поворот +${deltaAngle}°` : `Поворот +${deltaAngle}°`);
    triggerHaptic(10);
  }, [selectedIds, activeScenery, catalogMap, recordHistory, currentSceneId, showSaveToast]);

  // Group Alignment (Left, Center H, Right, Top/Upstage, Center V, Bottom/Downstage)
  const handleAlignSelected = useCallback((alignment: AlignmentType) => {
    if (selectedIds.length < 2) return;
    const nextScenery = alignPlacementsGroup(activeScenery, selectedIds, alignment, catalogMap);
    recordHistory(nextScenery);

    setProject((prev) => reconcileProjectWithComposedScene(prev, currentSceneId, nextScenery));

    const alignLabels: Record<AlignmentType, string> = {
      'left': 'Вирівняно по лівому краю',
      'center-h': 'Вирівняно по центру сцени (X)',
      'right': 'Вирівняно по правому краю',
      'top': 'Вирівняно по задньому плану (Upstage)',
      'center-v': 'Вирівняно по глибині сцени (Y)',
      'bottom': 'Вирівняно по передньому краю (Downstage)',
    };
    showSaveToast(alignLabels[alignment] || 'Групу вирівняно');
    triggerHaptic(12);
  }, [selectedIds, activeScenery, catalogMap, recordHistory, currentSceneId, showSaveToast]);

  // Group Distribution (Horizontal equidistant spacing, Vertical equidistant depth)
  const handleDistributeSelected = useCallback((distribution: DistributionType) => {
    if (selectedIds.length < 3) return;
    const nextScenery = distributePlacementsGroup(activeScenery, selectedIds, distribution, catalogMap);
    recordHistory(nextScenery);

    setProject((prev) => reconcileProjectWithComposedScene(prev, currentSceneId, nextScenery));

    showSaveToast(
      distribution === 'horizontal'
        ? 'Рівномірно розподілено по ширині сцени'
        : 'Рівномірно розподілено по глибині сцени'
    );
    triggerHaptic(12);
  }, [selectedIds, activeScenery, catalogMap, recordHistory, currentSceneId, showSaveToast]);

  // Reset to default production demo (in-app modal confirmed)
  const handleConfirmReset = useCallback(() => {
    localStorage.removeItem('stagecraft_production_v2');
    const fresh = normalizeProjectMasterScenery(INITIAL_PRODUCTION);
    setProject(fresh);
    const initialSceneId = fresh.scenes[3]?.id || fresh.scenes[0]?.id || 'scene-1';
    lastLoadedSceneIdRef.current = initialSceneId;
    setCurrentSceneId(initialSceneId);
    const initialProps = composeScenePlacements(
      fresh.masterScenery || [],
      fresh.scenes.find((s) => s.id === initialSceneId)?.sceneryProps || [],
      initialSceneId
    );
    resetHistory(initialProps, true);
    setSelectedIds([]);
    setIsResetConfirmOpen(false);
    showSaveToast('Проєкт скинуто до початкової вистави');
  }, [resetHistory, showSaveToast]);

  // Stable callbacks for child components (prevents StageCanvas re-renders on UI chrome changes)
  const handleSelectScene = useCallback((id: string) => {
    setIsPlaying(false);
    setPlaybackProgress(0);
    setCurrentSceneId(id);
  }, []);

  const handleChangeLayers = useCallback((updated: Partial<LayerVisibility>) => {
    setLayers((prev) => applyLayerVisibilityPatch(prev, updated));
    if (updated.snapToGrid !== undefined) {
      setProject((prev) => ({
        ...prev,
        dimensions: { ...prev.dimensions, snapToGrid: updated.snapToGrid! },
      }));
    }
  }, []);

  const handleLeftToolbarChange = selectToolbarTool;

  const handleLeftToolbarOpenAdd = useCallback(() => {
    if (isMobile) {
      handleOpenCatalog();
    } else {
      const nextOpen = !isQuickAddOpen;
      if (nextOpen && typeof window !== 'undefined' && window.innerWidth >= 1024 && window.innerWidth < 1200) {
        setIsDesktopInspectorOpen(false);
      }
      toggleQuickAdd();
    }
  }, [isMobile, isQuickAddOpen, handleOpenCatalog, toggleQuickAdd, setIsDesktopInspectorOpen]);

  const handleLeftToolbarToggleRuler = useCallback(() => {
    setActiveTool((prev) => (prev === 'ruler' ? 'select' : 'ruler'));
    setIsQuickAddOpen(false);
  }, [setActiveTool, setIsQuickAddOpen]);

  const handleCanvasOpenProperties = useCallback(() => {
    setInspectorTab('object');
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && window.innerWidth < 1200) {
      setIsQuickAddOpen(false);
    }
    setIsDesktopInspectorOpen(true);
    if (isMobile) handleOpenInspector();
  }, [isMobile, handleOpenInspector, setInspectorTab, setIsDesktopInspectorOpen, setIsQuickAddOpen]);

  const handleCanvasToolModeChange = useCallback(
    (mode: 'select' | 'marquee' | 'pan' | 'ruler') => {
      setActiveTool(mode);
    },
    [setActiveTool]
  );

  const handleCanvasOpenAi = useCallback(() => setIsAiGeneratorOpen(true), []);
  const aiGeneratorEntry = FEATURES.aiGenerator ? handleCanvasOpenAi : undefined;
  const handleCanvasOpenResize = useCallback(() => setIsResizeModalOpen(true), []);
  const handleOpenShortcuts = useCallback(() => setIsShortcutsOpen(true), []);
  const handleTogglePlay = useCallback(() => setIsPlaying((p) => !p), []);
  const handleScrubProgress = useCallback((prog: number) => {
    setIsPlaying(false);
    setPlaybackProgress(prog);
  }, []);
  const handleStepPrev = useCallback(() => {
    if (prevScene) {
      setIsPlaying(false);
      setPlaybackProgress(0);
      setCurrentSceneId(prevScene.id);
    }
  }, [prevScene]);
  const handleStepNext = useCallback(() => {
    if (nextScene) {
      setIsPlaying(false);
      setPlaybackProgress(0);
      setCurrentSceneId(nextScene.id);
    }
  }, [nextScene]);
  const handleToggleShowOnlyChanges = useCallback(
    () => setLayers((l) => ({ ...l, showOnlyChanges: !l.showOnlyChanges })),
    []
  );
  const handleOpenQuickShift = useCallback(() => setIsQuickShiftOpen(true), []);
  const handleOpenScenePassport = useCallback(() => setIsScenePassportOpen(true), []);
  const handleCloseInspector = useCallback(() => setIsDesktopInspectorOpen(false), [setIsDesktopInspectorOpen]);
  const handleOpenQuickAddFromInspector = useCallback(() => {
    if (typeof window !== 'undefined' && window.innerWidth >= 1024 && window.innerWidth < 1200) {
      setIsDesktopInspectorOpen(false);
    }
    setIsQuickAddOpen(true);
  }, [setIsDesktopInspectorOpen, setIsQuickAddOpen]);

  const handleStepZOrder = useCallback(
    (
      directionOrId: 'up' | 'down' | 'forward' | 'backward' | 'front' | 'back' | string,
      targetIdOrDir?: string
    ) => {
      const dirs = new Set(['up', 'down', 'forward', 'backward', 'front', 'back']);
      let dir: 'forward' | 'backward' | 'front' | 'back' = 'forward';
      let targetId: string | undefined;

      if (dirs.has(directionOrId)) {
        dir =
          directionOrId === 'up'
            ? 'forward'
            : directionOrId === 'down'
            ? 'backward'
            : (directionOrId as 'forward' | 'backward' | 'front' | 'back');
        targetId = targetIdOrDir;
      } else {
        targetId = directionOrId;
        const rawDir = targetIdOrDir || 'forward';
        dir =
          rawDir === 'up'
            ? 'forward'
            : rawDir === 'down'
            ? 'backward'
            : (rawDir as 'forward' | 'backward' | 'front' | 'back');
      }

      const ids = targetId ? [targetId] : selectedIds;
      if (ids.length === 0) return;

      const targetIdSet = new Set(ids);
      const zValues = activeScenery.map((p) =>
        Number.isFinite(p.zOrder) ? Math.round(p.zOrder as number) : 0
      );
      const maxZ = zValues.length > 0 ? Math.max(...zValues) : 0;
      const minZ = zValues.length > 0 ? Math.min(...zValues) : 0;

      let anyChanged = false;
      const working = activeScenery.map((p) => {
        if (!targetIdSet.has(p.instanceId) || isPlacementLocked(p)) return p;
        const currZ = Number.isFinite(p.zOrder) ? Math.round(p.zOrder as number) : 0;
        let nextZ = currZ;
        if (dir === 'forward') nextZ = adjustPlacementZOrder(p.zOrder, 1);
        else if (dir === 'backward') nextZ = adjustPlacementZOrder(p.zOrder, -1);
        else if (dir === 'front') nextZ = maxZ + 1;
        else if (dir === 'back') nextZ = minZ - 1;

        if (nextZ !== currZ) {
          anyChanged = true;
          return { ...p, zOrder: nextZ };
        }
        return p;
      });
      if (!anyChanged) return;

      recordHistory(working);
      setProject((prev) => reconcileProjectWithComposedScene(prev, currentSceneId, working));
      triggerHaptic(8);
    },
    [selectedIds, activeScenery, recordHistory, currentSceneId]
  );

  const handleAdjustLightingBeam = useCallback(
    (
      patch: { radiusDelta?: number; offsetDelta?: number; focusCenter?: boolean; reset?: boolean },
      instanceId?: string
    ) => {
      const targetIds = instanceId ? [instanceId] : selectedIds;
      if (targetIds.length === 0) return;

      const updates: Record<string, Partial<StagePlacement>> = {};
      for (const id of targetIds) {
        const placement = activeScenery.find((p) => p.instanceId === id);
        if (!placement || isPlacementLocked(placement)) continue;
        const cat = catalogMap.get(placement.elementId);
        if (!cat || !isLightingItem(cat)) continue;

        const spec = getSpotlightRadiusSpec(placement, cat);
        if (patch.reset) {
          updates[id] = {
            lightRadius: cat?.defaultLightRadius ?? 2.2,
            lightBeamOffset: cat?.defaultBeamOffset ?? 0,
            rotation: 0,
          };
          continue;
        }

        const nextPatch: Partial<StagePlacement> = {};
        if (patch.radiusDelta) {
          nextPatch.lightRadius = Number(
            Math.max(0.5, Math.min(12, spec.radius + patch.radiusDelta)).toFixed(2)
          );
        }
        if (patch.offsetDelta) {
          nextPatch.lightBeamOffset = Number(
            Math.max(-8, Math.min(8, spec.beamOffset + patch.offsetDelta)).toFixed(2)
          );
        }
        if (patch.focusCenter) {
          const targetY = (project.dimensions.depth || 8) / 2;
          nextPatch.rotation = Math.round(
            ((Math.atan2(0 - placement.x, targetY - placement.y) * 180) / Math.PI + 360) % 360
          );
        }
        if (Object.keys(nextPatch).length > 0) {
          updates[id] = nextPatch;
        }
      }

      if (Object.keys(updates).length === 0) return;
      handleUpdateSceneryBatch(updates, true);
      triggerHaptic(10);
    },
    [selectedIds, activeScenery, catalogMap, project.dimensions.depth, handleUpdateSceneryBatch]
  );

  const handleChangeGridStep = useCallback(
    (nextStep: number) => {
      const clamped = Number(Math.max(0.1, Math.min(2, nextStep)).toFixed(2));
      setProject((prev) => ({
        ...prev,
        dimensions: { ...prev.dimensions, gridStep: clamped },
        updatedAt: new Date().toISOString(),
      }));
      showSaveToast(`Крок сітки: ${clamped} м`);
    },
    [showSaveToast]
  );

  const handleScopedUpdatePlacement = useCallback(
    (instanceId: string, updated: Partial<StagePlacement>, scope: 'scene' | 'production') => {
      const isMaster = (project.masterScenery || []).some((m) => m.instanceId === instanceId);
      if (!isMaster || scope === 'production') {
        handleUpdateScenery(instanceId, updated, true);
        return;
      }

      const nextProject = applyMasterScopedUpdate(
        project,
        instanceId,
        currentSceneId,
        updated,
        'scene'
      );
      const targetScene = nextProject.scenes.find((s) => s.id === currentSceneId);
      const nextComposed = composeScenePlacements(
        nextProject.masterScenery || [],
        targetScene?.sceneryProps || [],
        currentSceneId
      );
      recordHistory(nextComposed);
      setProject(nextProject);
      showSaveToast('Змінено лише для поточної картини');
    },
    [project, currentSceneId, handleUpdateScenery, recordHistory, showSaveToast]
  );

  const handleResetMasterOverride = useCallback(
    (instanceId: string) => {
      const nextProject = resetMasterSceneOverride(project, instanceId, currentSceneId);
      const targetScene = nextProject.scenes.find((s) => s.id === currentSceneId);
      const nextComposed = composeScenePlacements(
        nextProject.masterScenery || [],
        targetScene?.sceneryProps || [],
        currentSceneId
      );
      recordHistory(nextComposed);
      setProject(nextProject);
      showSaveToast('Локальне перевизначення скинуто до базового стану');
      triggerHaptic(10);
    },
    [project, currentSceneId, recordHistory, showSaveToast]
  );

  const handleToggleMasterMembership = useCallback(
    (instanceId: string, makeMaster: boolean) => {
      const nextProject = toggleMasterLayerMembership(project, instanceId, currentSceneId, makeMaster);
      const targetScene = nextProject.scenes.find((s) => s.id === currentSceneId);
      const nextComposed = composeScenePlacements(
        nextProject.masterScenery || [],
        targetScene?.sceneryProps || [],
        currentSceneId
      );
      recordHistory(nextComposed);
      setProject(nextProject);
      showSaveToast(
        makeMaster
          ? 'Додано до базових декорацій (Master Layer)'
          : 'Переведено у локальні об’єкти поточної картини'
      );
      triggerHaptic(12);
    },
    [project, currentSceneId, recordHistory, showSaveToast]
  );

  const handleCreateCustomScenery = useCallback(
    (newItem: SceneryItem) => {
      setProject((prev) => ({
        ...prev,
        catalog: prev.catalog.some((c) => c.id === newItem.id)
          ? prev.catalog
          : [...prev.catalog, newItem],
        updatedAt: new Date().toISOString(),
      }));
      showSaveToast(`Створено пресет «${newItem.name}»`);
    },
    [showSaveToast]
  );

  const isAnyModalOpen = isUiContextModalOpen || Boolean(pendingRecovery);

  const commandAvailabilityCtx: CommandAvailabilityContext = useMemo(() => {
    const selectedPlacements = activeScenery.filter((p) => selectedIds.includes(p.instanceId));
    const isAllLocked =
      selectedPlacements.length > 0 && selectedPlacements.every((p) => isPlacementLocked(p));
    const hasAnyUnlocked = selectedPlacements.some((p) => !isPlacementLocked(p));
    const lightingCount = selectedPlacements.filter((p) =>
      isLightingItem(catalogMap.get(p.elementId))
    ).length;
    const isSelectedColliding = selectedPlacements.some((p) => collidingIds.has(p.instanceId));

    return {
      selectedCount: selectedPlacements.length,
      isAllLocked,
      hasAnyUnlocked,
      hasCollision: collidingIds.size > 0,
      isSelectedColliding,
      isLightingSelected: lightingCount > 0,
      allSelectedAreLighting: selectedPlacements.length > 0 && lightingCount === selectedPlacements.length,
      canUndo,
      canRedo,
      canZOrderUp: selectedPlacements.length > 0,
      canZOrderDown: selectedPlacements.length > 0,
      canSeparateCollision: isSelectedColliding && hasAnyUnlocked,
      isPlaying,
      isFocusMode,
      isInspectorOpen: isDesktopInspectorOpen,
      isTimelineCollapsed,
      workspaceMode,
      profile,
      snapToGrid: layers.snapToGrid !== false,
      smartGuides: layers.smartGuides !== false,
    };
  }, [
    activeScenery,
    selectedIds,
    catalogMap,
    collidingIds,
    canUndo,
    canRedo,
    isPlaying,
    isFocusMode,
    isDesktopInspectorOpen,
    isTimelineCollapsed,
    workspaceMode,
    profile,
    layers.snapToGrid,
    layers.smartGuides,
  ]);

  const commandHandlers: CommandHandlerMap = useMemo(
    () => ({
      setTool: (tool) => {
        setActiveTool(tool);
        setIsQuickAddOpen(false);
      },
      toggleQuickAdd: () => {
        if (!isQuickAddOpen && typeof window !== 'undefined' && window.innerWidth >= 1024 && window.innerWidth < 1200) {
          setIsDesktopInspectorOpen(false);
        }
        toggleQuickAdd();
      },
      toggleSnapGrid: () =>
        setLayers((prev) => {
          const next = !(prev.snapToGrid !== false);
          showSaveToast(next ? 'Прив’язку до сітки увімкнено' : 'Прив’язку до сітки вимкнено');
          return applyLayerVisibilityPatch(prev, { snapToGrid: next });
        }),
      toggleSmartGuides: () =>
        setLayers((prev) => {
          const next = !(prev.smartGuides !== false);
          showSaveToast(next ? 'Розумні напрямні увімкнено' : 'Розумні напрямні вимкнено');
          return applyLayerVisibilityPatch(prev, { smartGuides: next });
        }),
      undo: handleUndo,
      redo: handleRedo,
      duplicateSelected: () => handleDuplicateSelected(),
      deleteSelected: handleDeleteSelected,
      rotateSelected: (deltaDeg) => handleRotateSelected(deltaDeg),
      toggleLockSelected: () => handleToggleLockSelected(),
      toggleMasterSelected: () => {
        if (selectedIds.length === 1) {
          const target = activeScenery.find((p) => p.instanceId === selectedIds[0]);
          if (target) {
            handleToggleMasterMembership(target.instanceId, !(target.isMaster || target.layer === 'master'));
          }
        }
      },
      stepZOrder: (direction) => handleStepZOrder(direction),
      separateCollision: () => {
        const targetId = selectedIds.find((id) => collidingIds.has(id)) || selectedIds[0];
        if (targetId) handleSeparateCollision(targetId);
      },
      openProperties: handleCanvasOpenProperties,
      openBatchProperties: handleCanvasOpenProperties,
      alignSelected: handleAlignSelected,
      distributeSelected: handleDistributeSelected,
      adjustLightingBeam: (patch) => handleAdjustLightingBeam(patch),
      zoomIn: () => zoomControllerRef.current?.zoomIn(),
      zoomOut: () => zoomControllerRef.current?.zoomOut(),
      zoomReset: () => zoomControllerRef.current?.zoomReset(),
      fitScreen: () => zoomControllerRef.current?.fitToScreen(),
      toggleGrid: () =>
        setLayers((prev) => {
          const nextGrid = !prev.grid;
          showSaveToast(nextGrid ? 'Сітку увімкнено' : 'Сітку вимкнено');
          return { ...prev, grid: nextGrid };
        }),
      toggleFurniture: () =>
        setLayers((prev) => {
          const nextVal = !prev.furniture;
          showSaveToast(nextVal ? 'Шар меблів увімкнено' : 'Шар меблів приховано');
          return applyLayerVisibilityPatch(prev, { furniture: nextVal });
        }),
      toggleScenery: () =>
        setLayers((prev) => {
          const nextVal = !prev.scenery;
          showSaveToast(nextVal ? 'Шар декорацій увімкнено' : 'Шар декорацій приховано');
          return applyLayerVisibilityPatch(prev, { scenery: nextVal });
        }),
      toggleLighting: () =>
        setLayers((prev) => {
          const nextVal = prev.lighting === false;
          showSaveToast(nextVal ? 'Світлові зони увімкнено' : 'Світлові зони приховано');
          return applyLayerVisibilityPatch(prev, { lighting: nextVal });
        }),
      toggleLightingRadius: () =>
        setLayers((prev) => {
          const nextVal = prev.lightingRadius === false;
          showSaveToast(nextVal ? 'Радіуси освітлення увімкнено' : 'Радіуси освітлення приховано');
          return applyLayerVisibilityPatch(
            prev,
            nextVal ? { lighting: true, lightingRadius: true } : { lightingRadius: false }
          );
        }),
      setProfile: (nextProf) => {
        handleToggleProfile(nextProf);
        showSaveToast(
          nextProf === 'director'
            ? 'Відображення: Режисер (чистий планшет)'
            : 'Відображення: Технік (сітка, координати, габарити)'
        );
      },
      openCommandPalette: () => setIsCommandPaletteOpen((v) => !v),
      toggleMaximizeWorkspace: handleToggleFocusMode,
      toggleInspector: () => {
        setIsDesktopInspectorOpen((v) => {
          const next = !v;
          if (next && typeof window !== 'undefined' && window.innerWidth >= 1024 && window.innerWidth < 1200) {
            setIsQuickAddOpen(false);
          }
          return next;
        });
      },
      toggleTimeline: () => setTimelineCollapsed((v) => !v),
      openShortcuts: () => setIsShortcutsOpen((v) => !v),
      openPassport: () => setIsScenePassportOpen(true),
      setWorkspaceMode: (mode) => {
        setWorkspaceMode(mode);
        setLayers((prev) => ({ ...prev, showChanges: mode === 'changeover' }));
      },
      togglePlay: () => setIsPlaying((p) => !p),
      addScene: () => handleCreateScene(),
    }),
    [
      handleUndo,
      handleRedo,
      handleDuplicateSelected,
      handleDeleteSelected,
      handleRotateSelected,
      handleToggleLockSelected,
      selectedIds,
      activeScenery,
      handleToggleMasterMembership,
      handleStepZOrder,
      collidingIds,
      handleSeparateCollision,
      handleCanvasOpenProperties,
      handleAlignSelected,
      handleDistributeSelected,
      handleAdjustLightingBeam,
      handleToggleProfile,
      handleToggleFocusMode,
      setIsDesktopInspectorOpen,
      setTimelineCollapsed,
      setWorkspaceMode,
      handleCreateScene,
      showSaveToast,
    ]
  );

  const handleNudgeKeyboard = useCallback(
    (e: KeyboardEvent) => {
      if (selectedIds.length === 0) return;
      e.preventDefault();
      const fineStep = project.dimensions.gridStep || 0.5;
      const step = e.shiftKey ? fineStep : Number(Math.min(0.1, fineStep).toFixed(2));
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowUp') dy = step;
      if (e.key === 'ArrowDown') dy = -step;
      if (e.key === 'ArrowLeft') dx = -step;
      if (e.key === 'ArrowRight') dx = step;

      const maxHalfX = project.dimensions.width / 2 + (project.dimensions.wingsWidth || 3);
      const minY = -(project.dimensions.apronDepth || 1.5);
      const maxY = project.dimensions.depth + (project.dimensions.rearDepth || 1.5);

      const nextScenery = activeScenery.map((p) => {
        if (!selectedIds.includes(p.instanceId) || isPlacementLocked(p)) return p;
        const nextX = Math.max(-maxHalfX, Math.min(maxHalfX, p.x + dx));
        const nextY = Math.max(minY, Math.min(maxY, p.y + dy));
        return { ...p, x: Number(nextX.toFixed(2)), y: Number(nextY.toFixed(2)) };
      });
      recordHistory(nextScenery);
      setProject((prev) => reconcileProjectWithComposedScene(prev, currentSceneId, nextScenery));
    },
    [selectedIds, project.dimensions, activeScenery, recordHistory, currentSceneId]
  );

  // Unified EditorShortcutRouter + Priority Escape Stack (works on desktop & tablets with keyboards)
  useEditorShortcutRouter({
    isModalOpen: isAnyModalOpen || Boolean(serverConflict),
    isPaletteOpen: isCommandPaletteOpen,
    isQuickAddOpen,
    activeTool,
    isFocusMode,
    selectedCount: selectedIds.length,
    commandHandlers,
    availabilityCtx: commandAvailabilityCtx,
    onClosePalette: useCallback(() => setIsCommandPaletteOpen(false), [setIsCommandPaletteOpen]),
    onCloseQuickAdd: useCallback(() => setIsQuickAddOpen(false), [setIsQuickAddOpen]),
    onResetToolToSelect: useCallback(() => setActiveTool('select'), [setActiveTool]),
    onExitFocusMode: useCallback(() => {
      setIsFocusMode(false);
      showSaveToast('Звичайний режим сцени');
    }, [setIsFocusMode, showSaveToast]),
    onClearSelection: useCallback(() => setSelectedIds([]), []),
    onNudge: handleNudgeKeyboard,
  });

  // Stage 2 AppShell Callbacks (Project Switching, Mode Switching, Zoom Sync, Panel Toggles)
  const handleSwitchOrLoadProject = useCallback(
    (rawNext: ProductionProject, toastPrefix: string = 'Відкрито виставу') => {
      const normalized = normalizeProjectMasterScenery(rawNext);
      const nextSceneId = normalized.scenes[0]?.id || 'scene-1';
      const targetScene = normalized.scenes.find((s) => s.id === nextSceneId);
      const composed = composeScenePlacements(
        normalized.masterScenery || [],
        targetScene?.sceneryProps || [],
        nextSceneId
      );
      lastLoadedSceneIdRef.current = nextSceneId;
      setProject(normalized);
      setCurrentSceneId(nextSceneId);
      resetHistory(composed, true);
      setSelectedIds([]);
      setIsPlaying(false);
      setPlaybackProgress(0);
      upsertProjectInLocalLibrary(normalized);
      showSaveToast(`${toastPrefix}: «${normalized.title}»`);
    },
    [resetHistory, showSaveToast]
  );

  const handleResolveServerConflictWithServer = useCallback(() => {
    if (!serverConflict) return;
    serverUpdatedAtRef.current = serverConflict.serverUpdatedAt;
    hasShownServerConflictRef.current = false;
    handleSwitchOrLoadProject(serverConflict.serverProject, 'Завантажено серверну версію');
    setServerConflict(null);
  }, [serverConflict, handleSwitchOrLoadProject]);

  const handleResolveServerConflictWithLocal = useCallback(async () => {
    if (!serverConflict || isResolvingServerConflict) return;
    setIsResolvingServerConflict(true);
    try {
      const result = await pushProjectToServer(
        { ...serverConflict.localProject, updatedAt: new Date().toISOString() },
        serverConflict.serverUpdatedAt
      );
      if (result.ok && result.serverUpdatedAt) {
        serverUpdatedAtRef.current = result.serverUpdatedAt;
        hasShownServerConflictRef.current = false;
        setServerConflict(null);
        showSaveToast('Локальну версію збережено на сервері');
      } else if (result.conflict && result.serverProject && result.serverUpdatedAt) {
        setServerConflict((current) => current ? {
          localProject: current.localProject,
          serverProject: result.serverProject!,
          serverUpdatedAt: result.serverUpdatedAt!,
        } : current);
        showSaveToast('Серверна версія знову змінилася. Перевірте конфлікт.');
      } else {
        showSaveToast(result.error || 'Не вдалося оновити серверну версію');
      }
    } finally {
      setIsResolvingServerConflict(false);
    }
  }, [serverConflict, isResolvingServerConflict, showSaveToast]);

  const handleRenameProject = useCallback(
    (nextTitle: string) => {
      setProject((prev) => ({
        ...prev,
        title: nextTitle,
        updatedAt: new Date().toISOString(),
      }));
      showSaveToast(`Назву оновлено: «${nextTitle}»`);
    },
    [showSaveToast]
  );

  const handleChangeWorkspaceMode = useCallback(
    (nextMode: WorkspaceMode) => {
      setWorkspaceMode(nextMode);
      setLayers((prev) => ({
        ...prev,
        showChanges: nextMode === 'changeover',
      }));
      showSaveToast(
        nextMode === 'changeover'
          ? 'Режим «Переміни»: порівняння змін між сценами'
          : 'Режим «Планшет»: редагування сценографії'
      );
    },
    [setWorkspaceMode, showSaveToast]
  );

  const handleToggleWorkspaceMode = useCallback(() => {
    handleChangeWorkspaceMode(workspaceMode === 'stage' ? 'changeover' : 'stage');
  }, [workspaceMode, handleChangeWorkspaceMode]);

  const handleToggleTimelineCollapsed = useCallback(() => {
    setTimelineCollapsed((v) => !v);
    setIsFooterPeeked(false);
  }, [setTimelineCollapsed]);

  const handleToggleInspector = useCallback(() => {
    setIsDesktopInspectorOpen((v) => {
      const next = !v;
      if (next && typeof window !== 'undefined' && window.innerWidth >= 1024 && window.innerWidth < 1200) {
        setIsQuickAddOpen(false);
      }
      return next;
    });
    setIsInspectorPeeked(false);
  }, [setIsDesktopInspectorOpen, setIsQuickAddOpen]);

  const handleZoomIn = useCallback(() => zoomControllerRef.current?.zoomIn(), []);
  const handleZoomOut = useCallback(() => zoomControllerRef.current?.zoomOut(), []);
  const handleZoomReset = useCallback(() => zoomControllerRef.current?.zoomReset(), []);
  const handleFitScreen = useCallback(() => zoomControllerRef.current?.fitToScreen(), []);

  const hasUncommittedStageEdits = useMemo(
    () =>
      Boolean(currentScene) &&
      !isPlaying &&
      playbackProgress === 0 &&
      lastLoadedSceneIdRef.current === currentScene.id &&
      havePlacementsDiverged(activeScenery, effectiveScenePlacements),
    [currentScene, isPlaying, playbackProgress, activeScenery, effectiveScenePlacements]
  );

  const syncStatus = useMemo(
    () =>
      deriveProjectSyncStatus({
        isSavingToStorage: savePhase.isSavingToStorage,
        hasPendingSave: savePhase.hasPendingSave,
        hasUncommittedStageEdits,
        hasSaveError: savePhase.hasSaveError,
      }),
    [savePhase.isSavingToStorage, savePhase.hasPendingSave, hasUncommittedStageEdits, savePhase.hasSaveError]
  );

  const syncMeta = useMemo(
    () => getSyncStatusMeta(syncStatus, savePhase.lastSavedAt),
    [syncStatus, savePhase.lastSavedAt]
  );

  const handleFlushSync = useCallback(() => {
    if (hasUncommittedStageEdits) {
      handleInteractionEnd();
    } else {
      flushSaveToLocalStorage(latestProjectRef.current);
    }
  }, [hasUncommittedStageEdits, handleInteractionEnd, flushSaveToLocalStorage]);

  const handleIgnorePlatformOverload = useCallback(
    (platformInstanceId: string) => {
      const target = activeScenery.find((p) => p.instanceId === platformInstanceId);
      handleUpdateScenery(
        platformInstanceId,
        {
          ignoredSafetyFlags: {
            ...(target?.ignoredSafetyFlags ?? {}),
            overload: true,
          },
        },
        true
      );
      showSaveToast('Попередження перегрузу проігноровано');
    },
    [activeScenery, handleUpdateScenery, showSaveToast]
  );

  const handleToggleClearanceCheck = useCallback(
    () => setIsClearanceManualActive((v) => !v),
    []
  );

  const handleOpenNewProductionWizard = useCallback(() => setIsWizardOpen(true), []);
  const handleOpenTechnicalRider = useCallback(() => setIsTechnicalRiderOpen(true), []);
  const handleOpenImportPlan = useCallback(() => setIsImportPlanOpen(true), []);
  const handleOpenUiKit = useCallback(() => setIsUiKitOpen(true), []);
  const handleRequestReset = useCallback(() => setIsResetConfirmOpen(true), []);
  const handleSelectPlacementById = useCallback(
    (id: string) => handleSelect(id, false),
    [handleSelect]
  );
  const handleToggleProfileQuick = useCallback(
    () => handleToggleProfile(profile === 'director' ? 'technician' : 'director'),
    [handleToggleProfile, profile]
  );
  const isMobileInspectorOpen = isMobile && isBottomSheetOpen && bottomSheetTab === 'inspector';

  // Technical Export: SVG vector file of stage layout
  const handleExportStageSvg = useCallback(() => {
    const svgEl = document.querySelector('svg.w-full.h-full');
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svgEl);
    if (!source.match(/^<svg[^>]+xmlns="http\:\/\/www\.w3\.org\/2000\/svg"/)) {
      source = source.replace(/^<svg/, '<svg xmlns="http://www.w3.org/2000/svg"');
    }
    const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);
    const dl = document.createElement('a');
    dl.href = url;
    dl.download = `${project.title.replace(/\s+/g, '_')}_${currentScene?.number || 'scene'}_stageplan.svg`;
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
    showSaveToast('SVG експортовано');
  }, [project.title, currentScene, showSaveToast]);

  // Technical Export: PNG high-res render of stage
  const handleExportStagePng = useCallback(() => {
    const svgEl = document.querySelector('svg.w-full.h-full') as SVGSVGElement | null;
    if (!svgEl) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgEl);
    const img = new Image();
    const svgBlob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(svgBlob);

    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = (svgEl.clientWidth || 960) * 2;
      canvas.height = (svgEl.clientHeight || 540) * 2;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#0F1115';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const pngUrl = canvas.toDataURL('image/png');
        const dl = document.createElement('a');
        dl.href = pngUrl;
        dl.download = `${project.title.replace(/\s+/g, '_')}_${currentScene?.number || 'scene'}_stageplan.png`;
        document.body.appendChild(dl);
        dl.click();
        dl.remove();
        showSaveToast('PNG збережено');
      }
      URL.revokeObjectURL(url);
    };
    img.src = url;
  }, [project.title, currentScene, showSaveToast]);

  if (isUiKitOpen) {
    return (
      <React.Suspense
        fallback={
          <div className="w-screen h-[100dvh] flex items-center justify-center bg-[var(--sc-bg)] text-[var(--sc-text-muted)] text-[13px]">
            Завантаження дизайн-системи…
          </div>
        }
      >
        <DesignSystemShowcase
          theme={theme}
          onToggleTheme={handleToggleTheme}
          onExit={() => {
            setIsUiKitOpen(false);
            if (typeof window !== 'undefined' && window.location.search.includes('uikit=')) {
              const url = new URL(window.location.href);
              url.searchParams.delete('uikit');
              window.history.replaceState({}, '', url.toString());
            }
          }}
        />
      </React.Suspense>
    );
  }

  return (
    <div className="w-screen h-[var(--sc-visual-viewport-height,100dvh)] flex flex-col overflow-hidden select-none pl-[env(safe-area-inset-left,0px)] pr-[env(safe-area-inset-right,0px)] pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)] relative transition-colors bg-[var(--sc-bg)] text-[var(--sc-text)]">
      {/* 1. COMPACT STUDIO TOP HEADER (48px) */}
      <AppHeader
        project={project}
        workspaceMode={workspaceMode}
        onChangeWorkspaceMode={handleChangeWorkspaceMode}
        profile={profile}
        onChangeProfile={handleToggleProfile}
        theme={theme}
        onToggleTheme={handleToggleTheme}
        canUndo={canUndo}
        canRedo={canRedo}
        onUndo={handleUndo}
        onRedo={handleRedo}
        isOnline={offlineSyncState.isOnline}
        syncStatus={syncStatus}
        syncMeta={syncMeta}
        onFlushSync={handleFlushSync}
        isInspectorOpen={isDesktopInspectorOpen}
        onToggleInspector={handleToggleInspector}
        isTimelineCollapsed={isTimelineCollapsed}
        onToggleTimelineCollapsed={handleToggleTimelineCollapsed}
        onSwitchProject={(nextProj) => handleSwitchOrLoadProject(nextProj, 'Відкрито проєкт')}
        onRenameProject={handleRenameProject}
        onOpenNewProductionWizard={handleOpenNewProductionWizard}
        onImportProjectJson={(imported) => handleSwitchOrLoadProject(imported, 'Імпортовано проєкт')}
        onOpenResizeModal={handleCanvasOpenResize}
        onOpenTechnicalRider={handleOpenTechnicalRider}
        onOpenScenePassport={handleOpenScenePassport}
        onOpenQuickShift={handleOpenQuickShift}
        onOpenActors={() => setIsActorsOpen(true)}
        onOpenImportPlan={handleOpenImportPlan}
        onOpenAiGenerator={handleCanvasOpenAi}
        onOpenShortcuts={handleOpenShortcuts}
        onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
        onOpenUiKit={handleOpenUiKit}
        onRequestReset={handleRequestReset}
        isFocusMode={isFocusMode}
        isHeaderPeeked={isHeaderPeeked}
        onHeaderMouseEnter={() => {
          if (headerPeekTimerRef.current) clearTimeout(headerPeekTimerRef.current);
        }}
        onHeaderMouseLeave={() => {
          if (isFocusMode) {
            headerPeekTimerRef.current = setTimeout(() => setIsHeaderPeeked(false), 900);
          }
        }}
      />

      {/* 2. WORKSPACE SHELL (ToolRail 46px | StageCanvas | Resizable Inspector 280-460px) */}
      <div className="flex-1 w-full min-h-0 relative overflow-hidden flex flex-row transition-colors bg-[var(--sc-canvas)]">
        {/* Left ToolRail (46px compact rail, hidden in Focus mode unless edge-peeked) */}
        {(!isFocusMode || isRailPeeked) && (
          <div
            onMouseEnter={() => {
              if (railPeekTimerRef.current) clearTimeout(railPeekTimerRef.current);
            }}
            onMouseLeave={() => {
              if (isFocusMode) {
                railPeekTimerRef.current = setTimeout(() => setIsRailPeeked(false), 900);
              }
            }}
            className={`hidden lg:flex h-full shrink-0 ${
              isFocusMode && isRailPeeked
                ? 'fixed left-0 top-0 bottom-0 z-40 shadow-[4px_0_16px_rgba(0,0,0,0.2)]'
                : 'relative z-25'
            }`}
          >
            <LeftToolbar
              activeTool={leftToolbarTool}
              onChangeTool={handleLeftToolbarChange}
              layers={layers}
              onChangeLayers={handleChangeLayers}
              gridStep={project.dimensions.gridStep || 0.5}
              onChangeGridStep={handleChangeGridStep}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              isQuickAddOpen={isQuickAddOpen}
              onOpenAddLibrary={handleLeftToolbarOpenAdd}
              onOpenRuler={handleLeftToolbarToggleRuler}
              isMaximizedWorkspace={isFocusMode}
              onToggleMaximizeWorkspace={handleToggleFocusMode}
              onOpenShortcuts={handleOpenShortcuts}
              className="h-full"
            />
          </div>
        )}

        {/* Central Stage Canvas (Occupies all remaining available viewport area) */}
        <main className="flex-1 h-full relative overflow-hidden flex flex-col min-w-0 transition-colors bg-[var(--sc-canvas)]">
          <div className="flex-1 w-full h-full relative overflow-hidden">
            {/* Quick Add Catalog Popover (Unified "Додати" workflow) */}
            {isQuickAddOpen && (
              <React.Suspense fallback={null}>
                <QuickAddPopover
                  isOpen={isQuickAddOpen}
                  onClose={() => setIsQuickAddOpen(false)}
                  catalog={project.catalog}
                  layers={layers}
                  theme={theme}
                  onAddScenery={(item) => {
                    handleDropNewScenery(item.id, 0, 0);
                    showSaveToast(`Додано: ${item.name}`);
                  }}
                  onCreateCustomScenery={handleCreateCustomScenery}
                  onOpenImportPlan={handleOpenImportPlan}
                  onOpenAiGenerator={() => setIsAiGeneratorOpen(true)}
                  onOpenFullCatalog={() => {
                    setIsQuickAddOpen(false);
                    setInspectorTab('library');
                    setIsDesktopInspectorOpen(true);
                  }}
                />
              </React.Suspense>
            )}

            <StageCanvas
              dimensions={project.dimensions}
              sceneryPlacements={activeScenery}
              catalog={project.catalog}
              selectedId={selectedId}
              selectedIds={selectedIds}
              collidingIds={collidingIds}
              layers={layers}
              sceneDiff={sceneDiff}
              actors={currentScene?.actors}
              prevActors={prevScene?.actors}
              actorsRoster={project.actorsRoster}
              selectedActorId={selectedActorId}
              onSelectActor={setSelectedActorId}
              onMoveActor={handleMoveActor}
              onChangeActorPath={handleChangeActorPath}
              highlightedDiff={highlightedDiff}
              playbackProgress={playbackProgress}
              canUndo={canUndo}
              canRedo={canRedo}
              onUndo={handleUndo}
              onRedo={handleRedo}
              historyLength={historyLength}
              onInteractionStart={handleInteractionStart}
              onInteractionEnd={handleInteractionEnd}
              theme={theme}
              onToggleTheme={handleToggleTheme}
              onSeparateCollision={handleSeparateCollision}
              onChangeLayers={handleChangeLayers}
              onSelect={handleSelect}
              onSelectIds={handleSelectIds}
              onUpdateScenery={handleUpdateScenery}
              onUpdateSceneryBatch={handleUpdateSceneryBatch}
              onDropNewScenery={handleDropNewScenery}
              onDeleteScenery={handleDeletePlacement}
              onDeleteSelected={handleDeleteSelected}
              isMobile={isMobile}
              profile={profile}
              onDuplicateScenery={handleDuplicatePlacement}
              onDuplicateSelected={handleDuplicateSelected}
              onToggleLockSelected={handleToggleLockSelected}
              onOpenProperties={handleCanvasOpenProperties}
              onOpenCatalog={handleLeftToolbarOpenAdd}
              onOpenAiGenerator={aiGeneratorEntry}
              onRotateSelected={handleRotateSelected}
              onAlignSelected={handleAlignSelected}
              onDistributeSelected={handleDistributeSelected}
              onOpenResizeModal={handleCanvasOpenResize}
              isInspectorOpen={isMobileInspectorOpen}
              onToggleMaster={(id) => {
                const target = activeScenery.find((p) => p.instanceId === id);
                if (target) {
                  handleToggleMasterMembership(id, !(target.isMaster || target.layer === 'master'));
                }
              }}
              onDetachFromMaster={handleDetachFromMaster}
              safetyReport={safetyReport}
              safetySettings={appSettings.physicsSafety}
              onIgnorePlatformOverload={handleIgnorePlatformOverload}
              planUnderlay={project.planUnderlay}
              gridStep={project.dimensions.gridStep || 0.5}
              onStepZOrder={handleStepZOrder}
              onAdjustLightingBeam={handleAdjustLightingBeam}
              onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
              activeToolMode={activeTool}
              onToolModeChange={handleCanvasToolModeChange}
              isQuickAddOpen={isQuickAddOpen}
              onToggleQuickAdd={handleLeftToolbarOpenAdd}
              zoomControllerRef={zoomControllerRef}
              onZoomChange={setZoomPercent}
            />
          </div>
        </main>

        {/* Right Dynamic Resizable & Collapsible Inspector (280–460px, supports Edge-Peek when hidden) */}
        {((isDesktopInspectorOpen && !isFocusMode) || isInspectorPeeked) && (
          <aside
            ref={inspectorAsideRef}
            id="desktop-inspector-aside"
            style={{ width: `${inspectorWidth}px` }}
            onMouseEnter={() => {
              if (inspectorPeekTimerRef.current) clearTimeout(inspectorPeekTimerRef.current);
            }}
            onMouseLeave={() => {
              if (isInspectorPeeked) {
                inspectorPeekTimerRef.current = setTimeout(() => setIsInspectorPeeked(false), 900);
              }
            }}
            className={`h-full hidden lg:flex flex-col shrink-0 select-none bg-[var(--sc-surface)] border-l border-[var(--sc-border)] ${
              isInspectorPeeked && (!isDesktopInspectorOpen || isFocusMode)
                ? 'fixed right-0 top-0 bottom-0 z-40 shadow-[-4px_0_16px_rgba(0,0,0,0.2)]'
                : 'relative z-20'
            }`}
          >
            {/* Left Resize Handle (only when docked) */}
            {!(isInspectorPeeked && (!isDesktopInspectorOpen || isFocusMode)) && (
              <div
                role="separator"
                aria-orientation="vertical"
                aria-label="Змінити ширину панелі інспектора"
                onMouseDown={handleStartResizeInspector}
                title="Потягніть для зміни ширини інспектора (300–480 px)"
                className={`absolute left-0 top-0 bottom-0 w-1.5 -translate-x-1/2 z-30 cursor-col-resize transition-colors ${
                  isResizingInspector
                    ? 'bg-[var(--sc-accent)]'
                    : 'bg-transparent hover:bg-[var(--sc-accent-border)]'
                }`}
              />
            )}
            <React.Suspense fallback={<div className="p-4 text-[12px] text-[var(--sc-text-muted)]">Завантаження…</div>}>
            <PropertyInspector
              theme={theme}
              activeTab={inspectorTab}
              onTabChange={setInspectorTab}
              selectedPlacement={selectedSceneryPlacement}
              selectedIds={selectedIds}
              selectedCount={selectedIds.length}
              catalog={project.catalog}
              dimensions={project.dimensions}
              layers={layers}
              currentScene={currentScene}
              sceneDiff={sceneDiff}
              masterScenery={project.masterScenery}
              safetyReport={safetyReport}
              allPlacements={activeScenery}
              onSelectPlacement={handleSelectPlacementById}
              onSelectIds={(ids) => setSelectedIds(ids)}
              onReorderLayers={handleReorderLayers}
              onUpdatePlacement={(instanceId, updated) => handleUpdateScenery(instanceId, updated)}
              onScopedUpdatePlacement={handleScopedUpdatePlacement}
              onResetMasterOverride={handleResetMasterOverride}
              onDetachFromMaster={handleDetachFromMaster}
              onToggleMasterMembership={handleToggleMasterMembership}
              onStepZOrder={(id, dir) => handleStepZOrder(dir, id)}
              onUpdatePlacementBatch={handleUpdateSceneryBatch}
              onUpdateScene={handleUpdateScene}
              onDeletePlacement={(instanceId) => {
                handleDeletePlacement(instanceId);
                triggerHaptic(15);
              }}
              onDeleteSelected={handleDeleteSelected}
              onDuplicatePlacement={handleDuplicatePlacement}
              onDuplicateSelected={handleDuplicateSelected}
              onToggleLockSelected={handleToggleLockSelected}
              onChangeLayers={handleChangeLayers}
              onRotateGroup={handleRotateSelected}
              onAlignSelected={handleAlignSelected}
              onDistributeSelected={handleDistributeSelected}
              onOpenResizeModal={handleCanvasOpenResize}
              onOpenScenePassport={handleOpenScenePassport}
              onAddScenery={(item) => {
                handleDropNewScenery(item.id, 0, 0);
                showSaveToast(`Додано: ${item.name}`);
                triggerHaptic(10);
              }}
              onCreateCustomScenery={handleCreateCustomScenery}
              onOpenImportPlan={handleOpenImportPlan}
              onOpenAiGenerator={aiGeneratorEntry}
              onOpenQuickAdd={handleOpenQuickAddFromInspector}
              objectChangeLogs={currentScene?.objectChangeLogs}
              onRevertChangeLog={handleRevertChangeLog}
              onClose={() => {
                setIsInspectorPeeked(false);
                handleCloseInspector();
              }}
            />
            </React.Suspense>
          </aside>
        )}
      </div>

      {/* 3. COLLAPSIBLE SCENE TIMELINE STRIP (64px when expanded, 0px when collapsed, edge-peekable) */}
      <footer
        id="app-shell-timeline"
        onMouseEnter={() => {
          if (footerPeekTimerRef.current) clearTimeout(footerPeekTimerRef.current);
        }}
        onMouseLeave={() => {
          if (isFocusMode || isTimelineCollapsed) {
            footerPeekTimerRef.current = setTimeout(() => setIsFooterPeeked(false), 900);
          }
        }}
        className={`shrink-0 z-25 safe-bottom transition-all duration-200 ease-out border-t border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] ${
          (isFocusMode || isTimelineCollapsed) && !isFooterPeeked
            ? 'h-0 border-t-0 overflow-hidden opacity-0 pointer-events-none'
            : (isFocusMode || isTimelineCollapsed) && isFooterPeeked
            ? `fixed left-0 right-0 h-16 opacity-100 pointer-events-auto shadow-[0_-4px_16px_rgba(0,0,0,0.2)] z-40 ${
                isFocusMode ? 'bottom-0' : 'min-[1024px]:bottom-9 bottom-0'
              }`
            : 'h-16 opacity-100 pointer-events-auto relative'
        }`}
      >
        <TimelineCueManager
          theme={theme}
          pictures={project.pictures}
          scenes={project.scenes}
          currentSceneId={currentSceneId}
          catalog={project.catalog}
          sceneDiff={sceneDiff}
          isPlaying={isPlaying}
          playbackProgress={playbackProgress}
          easing={currentScene?.easing || timelineEasing}
          onChangeEasing={(newEasing) => {
            setTimelineEasing(newEasing);
            if (currentScene) {
              handleUpdateScene(currentScene.id, { easing: newEasing });
            }
          }}
          onSelectScene={handleSelectScene}
          onTogglePlay={handleTogglePlay}
          onScrubProgress={handleScrubProgress}
          onStepPrev={handleStepPrev}
          onStepNext={handleStepNext}
          onSaveSceneSnapshot={handleSaveSceneSnapshot}
          onCreateScene={handleCreateScene}
          onDuplicateScene={handleDuplicateScene}
          onDeleteScene={handleDeleteScene}
          onUpdateScene={handleUpdateScene}
          onHighlightDiffItem={handleHighlightDiffItem}
          showOnlyChanges={layers.showOnlyChanges}
          onToggleShowOnlyChanges={handleToggleShowOnlyChanges}
          compareSceneId={compareSceneId}
          onChangeCompareScene={setCompareSceneId}
          onOpenQuickShift={handleOpenQuickShift}
          onOpenScenePassport={handleOpenScenePassport}
          onOpenResizeModal={handleCanvasOpenResize}
          onReorderScenes={handleReorderScenes}
          stageDimensions={project.dimensions}
          workspaceMode={workspaceMode}
          onToggleCollapse={isFocusMode ? undefined : handleToggleTimelineCollapsed}
        />
      </footer>

      {/* 4. COMPACT 24PX BOTTOM STATUS BAR (hidden in Focus Mode & < 768px phones) */}
      {!isFocusMode && !isMobile && (
        <StatusBar
          workspaceMode={workspaceMode}
          onToggleWorkspaceMode={handleToggleWorkspaceMode}
          profile={profile}
          onToggleProfile={handleToggleProfileQuick}
          dimensions={project.dimensions}
          onOpenResizeModal={handleCanvasOpenResize}
          currentScene={currentScene}
          selectedPlacement={selectedSceneryPlacement}
          selectedCount={selectedIds.length}
          objectCount={activeScenery.length}
          safetyReport={safetyReport}
          safetySettings={appSettings.physicsSafety}
          isClearanceManualActive={isClearanceManualActive}
          onToggleClearanceCheck={handleToggleClearanceCheck}
          onIgnorePlatformOverload={handleIgnorePlatformOverload}
          onSelectPlacement={handleSelectPlacementById}
          zoomPercent={zoomPercent}
          onZoomIn={handleZoomIn}
          onZoomOut={handleZoomOut}
          onZoomReset={handleZoomReset}
          onFitScreen={handleFitScreen}
          isTimelineCollapsed={isTimelineCollapsed}
          onToggleTimelineCollapsed={handleToggleTimelineCollapsed}
          isInspectorOpen={isDesktopInspectorOpen}
          onToggleInspector={handleToggleInspector}
        />
      )}

      {isMobile && !isFocusMode && (
        <>
          <MobileSafetyIndicator alerts={mobileSafety.alerts} level={mobileSafety.level} />

          {selectedSceneryPlacement &&
            selectedIds.length <= 1 &&
            !isBottomSheetOpen &&
            !isQuickAddOpen && (
              <MobileObjectHUD
                placement={selectedSceneryPlacement}
                item={selectedSceneryItem}
                onOpenInspector={() => {
                  setBottomSheetTab('inspector');
                  setInspectorTab('object');
                  handleOpenInspector();
                }}
                onToggleLock={() => handleToggleLockSelected(selectedSceneryPlacement.instanceId)}
                onDuplicate={() => handleDuplicatePlacement(selectedSceneryPlacement.instanceId)}
                onDelete={() => handleDeletePlacement(selectedSceneryPlacement.instanceId)}
                onRotate90={() => handleRotateSelected(90)}
                bottomOffset={
                  (isTimelineCollapsed ? MOBILE_SAFE_BOTTOM : TIMELINE_HEIGHT + MOBILE_SAFE_BOTTOM) +
                  MOBILE_DOCK_HEIGHT +
                  8 +
                  (isTimelineCollapsed ? MOBILE_SCENE_STRIP_HEIGHT : 0)
                }
              />
            )}

          <MobileFloatingDock
            activeTool={leftToolbarTool}
            onChangeTool={handleLeftToolbarChange}
            theme={theme}
            isQuickAddOpen={isQuickAddOpen || (isBottomSheetOpen && bottomSheetTab === 'catalog')}
            onOpenAddLibrary={handleLeftToolbarOpenAdd}
            onOpenRuler={handleLeftToolbarToggleRuler}
            layers={layers}
            onChangeLayers={handleChangeLayers}
            isMaximizedWorkspace={isFocusMode}
            onToggleMaximizeWorkspace={handleToggleFocusMode}
            onOpenLayersPanel={() => {
              setInspectorTab('layers');
              setBottomSheetTab('inspector');
              handleOpenInspector();
            }}
            bottomOffset={
              isTimelineCollapsed ? MOBILE_SAFE_BOTTOM : TIMELINE_HEIGHT + MOBILE_SAFE_BOTTOM
            }
          />

          {isTimelineCollapsed && (
            <MobileSceneStrip
              scenes={project.scenes}
              currentSceneId={currentSceneId}
              onSelectScene={handleSelectScene}
              onAddScene={handleCreateScene}
              isPlaying={isPlaying}
              onTogglePlay={handleTogglePlay}
              onExpandTimeline={() => setTimelineCollapsed(false)}
              theme={theme}
            />
          )}
        </>
      )}

      {/* EDGE-PEEK SENSORS FOR HIDDEN PANELS */}
      {isFocusMode && (
        <>
          {/* Top Edge Peek Sensor (Header) */}
          <div
            className={`fixed top-0 left-8 right-8 h-2.5 z-35 cursor-pointer transition-opacity duration-200 ${
              isHeaderPeeked ? 'opacity-0 pointer-events-none' : 'opacity-100 hover:bg-[var(--sc-accent-tint)]'
            }`}
            onMouseEnter={peekHeader}
            onTouchStart={peekHeader}
            title="Наведіть до верхнього краю, щоб відкрити шапку"
          />

          {/* Left Edge Peek Sensor (ToolRail) */}
          <div
            className={`hidden lg:block fixed left-0 top-8 bottom-8 w-2.5 z-35 cursor-pointer transition-opacity duration-200 ${
              isRailPeeked ? 'opacity-0 pointer-events-none' : 'opacity-100 hover:bg-[var(--sc-accent-tint)]'
            }`}
            onMouseEnter={peekRail}
            title="Наведіть до лівого краю, щоб відкрити панель інструментів"
          />
        </>
      )}

      {/* Bottom Edge Peek Sensor (Timeline when collapsed or in Focus mode) */}
      {(isFocusMode || isTimelineCollapsed) && (
        <div
          className={`fixed left-8 right-8 h-2.5 z-35 cursor-pointer transition-opacity duration-200 ${
            isFocusMode ? 'bottom-0' : 'min-[1024px]:bottom-9 bottom-0'
          } ${
            isFooterPeeked ? 'opacity-0 pointer-events-none' : 'opacity-100 hover:bg-[var(--sc-accent-tint)]'
          }`}
          onMouseEnter={peekFooter}
          onTouchStart={peekFooter}
          title="Наведіть до нижнього краю, щоб відкрити стрічку сцен"
        />
      )}

      {/* Right Edge Peek Sensor (Inspector when collapsed or in Focus mode) */}
      {(isFocusMode || !isDesktopInspectorOpen) && (
        <div
          className={`hidden lg:block fixed right-0 top-14 bottom-10 w-2.5 z-35 cursor-pointer transition-opacity duration-200 ${
            isInspectorPeeked ? 'opacity-0 pointer-events-none' : 'opacity-100 hover:bg-[var(--sc-accent-tint)]'
          }`}
          onMouseEnter={peekInspector}
          title="Наведіть до правого краю, щоб відкрити інспектор"
        />
      )}

      {/* IMMERSIVE FOCUS MODE: Minimal Corner Controls */}
      {isFocusMode && (
        <>
          {!isHeaderPeeked && (
            <div className="fixed top-3 left-3 z-30 flex items-center gap-2 pointer-events-auto">
              <QuickSceneSwitcher
                theme={theme}
                scenes={project.scenes}
                currentSceneId={currentSceneId}
                onSelectScene={handleSelectScene}
                onCreateScene={handleCreateScene}
                sceneDiff={sceneDiff}
              />
            </div>
          )}

          {!isHeaderPeeked && (
            <div className="fixed top-3 right-3 z-30 flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                onClick={handleToggleFocusMode}
                className="h-8 px-2.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] flex items-center gap-1.5 text-[12px] font-semibold shadow-sm cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] focus-visible:outline-none"
                title={getCommandTooltip('workspace.toggleMaximize', 'Вийти з максимального простору')}
              >
                <Minimize2 className="w-4 h-4 text-[var(--sc-accent-text)]" />
                <span className="hidden sm:inline">Повернути панелі</span>
              </button>

              <button
                type="button"
                onClick={handleOpenCatalog}
                className="w-8 h-8 rounded-[6px] bg-[var(--sc-accent-solid)] hover:opacity-90 text-white font-semibold flex items-center justify-center cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] focus-visible:outline-none"
                title={getCommandTooltip('tool.add')}
                aria-label="Додати декорацію"
              >
                <Plus className="w-4 h-4 stroke-[2.2]" />
              </button>
            </div>
          )}

          {!isMobile && !isFooterPeeked && (
            <div className="fixed bottom-3 right-3 z-30 flex items-center gap-1.5 p-1 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-md pointer-events-auto">
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`w-7 h-7 rounded-[4px] flex items-center justify-center transition-colors cursor-pointer focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] focus-visible:outline-none ${
                  isPlaying
                    ? 'bg-[var(--sc-accent-solid)] text-white'
                    : 'bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text)]'
                }`}
                title={getCommandTooltip('scene.playPause', isPlaying ? 'Пауза' : 'Відтворити перестановку')}
                aria-label={isPlaying ? 'Пауза' : 'Відтворити'}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current" />}
              </button>
              <span className="text-[11px] font-mono font-semibold px-1.5 tabular-nums text-[var(--sc-accent-text)]">
                {currentScene?.number || 'Сцена'}
              </span>
            </div>
          )}
        </>
      )}

      <React.Suspense fallback={null}>
        {/* 4. BOTTOM SHEET / LANDSCAPE DOCK DRAWER */}
        {isBottomSheetOpen && (
          <BottomSheetDrawer
            theme={theme}
            isOpen={isBottomSheetOpen}
            onClose={() => setIsBottomSheetOpen(false)}
            activeTab={bottomSheetTab}
            onSelectTab={setBottomSheetTab}
            snapPoint={bottomSheetSnap}
            onChangeSnapPoint={setBottomSheetSnap}
            catalog={project.catalog}
            onAddScenery={(item) => {
              handleDropNewScenery(item.id, 0, 0);
              showSaveToast(`Додано: ${item.name}`);
              triggerHaptic(10);
            }}
            selectedPlacement={selectedSceneryPlacement}
            selectedItem={selectedSceneryItem}
            selectedIds={selectedIds}
            selectedCount={selectedIds.length}
            dimensions={project.dimensions}
            layers={layers}
            onChangeLayers={(updated) => {
              setLayers((prev) => applyLayerVisibilityPatch(prev, updated));
              if (updated.snapToGrid !== undefined) {
                setProject((prev) => ({
                  ...prev,
                  dimensions: {
                    ...prev.dimensions,
                    snapToGrid: updated.snapToGrid!,
                  },
                }));
              }
            }}
            currentScene={currentScene}
            prevScene={prevScene}
            sceneDiff={sceneDiff}
            actorsRoster={project.actorsRoster}
            allPlacements={activeScenery}
            onSelectPlacement={(id) => handleSelect(id, false)}
            onSelectIds={(ids) => setSelectedIds(ids)}
            onReorderLayers={handleReorderLayers}
            onUpdatePlacement={(instanceId, updated) => {
              handleUpdateScenery(instanceId, updated);
            }}
            onUpdatePlacementBatch={handleUpdateSceneryBatch}
            onUpdateScene={handleUpdateScene}
            onDeletePlacement={(instanceId) => {
              handleDeletePlacement(instanceId);
              triggerHaptic(15);
            }}
            onDuplicatePlacement={handleDuplicatePlacement}
            onDuplicateSelected={handleDuplicateSelected}
            onToggleLockSelected={handleToggleLockSelected}
            onRotateGroup={handleRotateSelected}
            onAlignSelected={handleAlignSelected}
            onDistributeSelected={handleDistributeSelected}
            onHighlightDiffItem={handleHighlightDiffItem}
            onCreateCustomScenery={handleCreateCustomScenery}
            onOpenImportPlan={handleOpenImportPlan}
            onOpenAiGenerator={() => {
              setIsAiGeneratorOpen(true);
              triggerHaptic(10);
            }}
            objectChangeLogs={currentScene?.objectChangeLogs}
            onRevertChangeLog={handleRevertChangeLog}
          />
        )}

        {/* AI SCENERY GENERATOR MODAL */}
        {isAiGeneratorOpen && (
          <AiSceneryPromptModal
            isOpen={isAiGeneratorOpen}
            onClose={() => setIsAiGeneratorOpen(false)}
            onSceneryGenerated={(newItem, dropOnStage = true) => {
              if (dropOnStage) {
                handleDropNewScenery(newItem.id, 0, 0, newItem);
                showSaveToast(`ШІ створив та виставив «${newItem.name}»`);
                handleOpenInspector();
              } else {
                setProject((p) => {
                  const exists = p.catalog.some((c) => c.id === newItem.id);
                  return exists ? p : { ...p, catalog: [...p.catalog, newItem] };
                });
                showSaveToast(`ШІ зберіг «${newItem.name}» у каталог`);
              }
            }}
          />
        )}

        {isActorsOpen && currentScene && (
          <ActorsDialog
            roster={project.actorsRoster}
            sceneActors={currentScene.actors ?? []}
            sceneLabel={currentScene.number}
            hasPrevScene={!!prevScene}
            selectedActorId={selectedActorId}
            onToggleActor={handleToggleActor}
            onSelectActor={setSelectedActorId}
            onClearPath={(id) => handleChangeActorPath(id, [])}
            onClose={() => setIsActorsOpen(false)}
          />
        )}

        {/* QUICK SHIFT MODAL */}
        {isQuickShiftOpen && currentScene && (
          <QuickShiftModal
            currentScene={
              compareSceneId
                ? project.scenes.find((s) => s.id === compareSceneId) || currentScene
                : prevScene || currentScene
            }
            targetScene={currentScene}
            catalog={project.catalog}
            diff={sceneDiff}
            onClose={() => setIsQuickShiftOpen(false)}
            onOpenSchedule={() => {
              setIsQuickShiftOpen(false);
              setIsChangeoverScheduleOpen(true);
            }}
            onCompleteShift={() => {
              showSaveToast('Зміну сцени успішно завершено!');
            }}
            onHighlightPlacement={handleHighlightDiffItem}
          />
        )}

        {/* SCENE PASSPORT MODAL */}
        {isScenePassportOpen && currentScene && (
          <ScenePassportModal
            project={project}
            scene={currentScene}
            onUpdateScene={handleUpdateScene}
            onClose={() => setIsScenePassportOpen(false)}
          />
        )}

        {/* CHANGEOVER SCHEDULE MODAL */}
        {isChangeoverScheduleOpen && (
          <ChangeoverScheduleModal
            project={project}
            onClose={() => setIsChangeoverScheduleOpen(false)}
            onStartShift={(sceneId) => {
              setCurrentSceneId(sceneId);
              setCompareSceneId(null);
              setIsChangeoverScheduleOpen(false);
              setIsQuickShiftOpen(true);
            }}
          />
        )}

        {/* WIZARD MODAL: New Production */}
        {isWizardOpen && (
          <ProductionWizardModal
            isOpen={isWizardOpen}
            onClose={() => setIsWizardOpen(false)}
            theme={theme}
            onCreateProduction={(newProd) =>
              handleSwitchOrLoadProject(newProd, 'Створено виставу')
            }
          />
        )}

        {/* TECHNICAL RIDER & MOVEMENT SHEET MODAL */}
        {isTechnicalRiderOpen && (
          <TechnicalRiderModal
            project={project}
            onClose={() => setIsTechnicalRiderOpen(false)}
            onImportProject={(imported) =>
              handleSwitchOrLoadProject(imported, 'Імпортовано проєкт')
            }
          />
        )}

        {/* KEYBOARD SHORTCUTS MODAL */}
        {isShortcutsOpen && (
          <KeyboardShortcutsModal
            isOpen={isShortcutsOpen}
            onClose={() => setIsShortcutsOpen(false)}
          />
        )}

        {/* STAGE RESIZE MODAL */}
        {isResizeModalOpen && (
          <StageResizeModal
            isOpen={isResizeModalOpen}
            onClose={() => setIsResizeModalOpen(false)}
            dimensions={project.dimensions}
            onApplyDimensions={handleApplyDimensions}
            safetySettings={appSettings.physicsSafety}
            onApplySafetySettings={(nextSafety: PhysicsSafetySettings) => {
              setProject((prev) => ({
                ...prev,
                settings: {
                  ...mergeSettingsWithDefaults(prev.settings),
                  physicsSafety: nextSafety,
                },
                updatedAt: new Date().toISOString(),
              }));
            }}
            theme={theme}
          />
        )}

        {/* CRASH RECOVERY MODAL (Dirty Session Detection) */}
        {Boolean(pendingRecovery) && (
          <RecoveryPromptModal
            record={pendingRecovery}
            onRestore={restoreRecoveredSession}
            onDiscard={discardRecovery}
          />
        )}

        {/* IMPORT FLOORPLAN WIZARD MODAL (SVG / PDF / DXF) */}
        {isImportPlanOpen && (
          <ImportPlanWizardModal
            isOpen={isImportPlanOpen}
            onClose={() => setIsImportPlanOpen(false)}
            dimensions={project.dimensions}
            currentUnderlay={project.planUnderlay}
            onApplyUnderlay={handleApplyPlanUnderlay}
            onImportEntities={handleImportPlanEntities}
            theme={theme}
          />
        )}

        {/* COMMAND PALETTE (Ctrl+K) */}
        {isCommandPaletteOpen && (
          <CommandPalette
            isOpen={isCommandPaletteOpen}
            onClose={() => setIsCommandPaletteOpen(false)}
            availabilityCtx={commandAvailabilityCtx}
            handlers={commandHandlers}
          />
        )}
      </React.Suspense>

      {/* IN-APP DELETE CONFIRMATION DIALOG (Multi / Master items) */}
      <Dialog
        open={Boolean(pendingDeleteIds && pendingDeleteIds.length > 0)}
        onClose={() => setPendingDeleteIds(null)}
        size="sm"
        icon={<AlertTriangle className="text-[var(--sc-danger-text)]" />}
        title={
          pendingDeleteIds && pendingDeleteIds.length > 1
            ? `Видалити ${pendingDeleteIds.length} об’єктів?`
            : 'Видалити базовий об’єкт зі сцени?'
        }
        description="Цю дію можна буде скасувати через Undo (Ctrl+Z)."
        footer={
          <>
            <Button variant="outline" size="md" onClick={() => setPendingDeleteIds(null)}>
              Скасувати
            </Button>
            <Button
              variant="danger"
              size="md"
              onClick={() => pendingDeleteIds && performConfirmedDelete(pendingDeleteIds)}
            >
              Видалити
            </Button>
          </>
        }
      >
        <p className="text-[12px] text-[var(--sc-text-muted)] leading-relaxed">
          Вибрані елементи буде знято з поточної картини. Базові декорації (Master Layer) приховуються лише в межах цієї картини.
        </p>
      </Dialog>

      {/* IN-APP RESET CONFIRMATION MODAL */}
      <Dialog
        open={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        size="md"
        icon={<AlertTriangle className="text-[var(--sc-warning-text)]" />}
        title="Скинути виставу до початкової?"
        description="Поточні зміни розстановки та сцен буде замінено демонстраційною виставою з 6 картин."
        footer={
          <>
            <Button variant="outline" size="md" onClick={() => setIsResetConfirmOpen(false)}>
              Скасувати
            </Button>
            <Button variant="danger" size="md" onClick={handleConfirmReset}>
              Скинути до початкової
            </Button>
          </>
        }
      >
        <p className="text-[12px] text-[var(--sc-text-muted)] leading-relaxed">
          Усі незбережені правки у локальному сеансі буде втрачено. Цю дію не можна скасувати.
        </p>
      </Dialog>

      <Dialog
        open={Boolean(serverConflict)}
        onClose={() => undefined}
        dismissible={false}
        size="lg"
        icon={<AlertTriangle className="text-[var(--sc-warning-text)]" />}
        title="Конфлікт версій проєкту"
        description="На сервері вже є зміни, яких немає у вашій локальній копії. Автоматичне перезаписування вимкнено."
        footer={
          <>
            <Button
              variant="outline"
              size="md"
              disabled={isResolvingServerConflict}
              onClick={handleResolveServerConflictWithServer}
            >
              Використати серверну версію
            </Button>
            <Button
              variant="primary"
              size="md"
              disabled={isResolvingServerConflict || !serverConflict}
              onClick={handleResolveServerConflictWithLocal}
            >
              {isResolvingServerConflict ? 'Збереження…' : 'Замінити сервер локальною'}
            </Button>
          </>
        }
      >
        {serverConflict && (
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <section className="rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-bg)] p-3" aria-label="Локальна версія">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sc-text-muted)]">Цей пристрій</div>
                <div className="mt-1 text-[14px] font-semibold break-words">{serverConflict.localProject.title}</div>
                <div className="mt-2 text-[12px] text-[var(--sc-text-muted)]">{serverConflict.localProject.scenes.length} сцен · {serverConflict.localProject.catalog.length} елементів каталогу</div>
                <div className="mt-1 text-[11px] text-[var(--sc-text-subtle)]">Остання локальна зміна: {new Date(serverConflict.localProject.updatedAt || Date.now()).toLocaleString('uk-UA')}</div>
              </section>
              <section className="rounded-[8px] border border-[var(--sc-accent-border)] bg-[var(--sc-accent-tint)] p-3" aria-label="Серверна версія">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[var(--sc-accent-text)]">Сервер</div>
                <div className="mt-1 text-[14px] font-semibold break-words">{serverConflict.serverProject.title}</div>
                <div className="mt-2 text-[12px] text-[var(--sc-text-muted)]">{serverConflict.serverProject.scenes.length} сцен · {serverConflict.serverProject.catalog.length} елементів каталогу</div>
                <div className="mt-1 text-[11px] text-[var(--sc-text-subtle)]">Остання серверна зміна: {new Date(serverConflict.serverUpdatedAt).toLocaleString('uk-UA')}</div>
              </section>
            </div>
            <p className="text-[12px] leading-relaxed text-[var(--sc-text-muted)]">Вибір серверної версії замінить поточний локальний проєкт. Вибір локальної версії перезапише сервер лише після перевірки актуальної ревізії. Якщо сервер знову зміниться, конфлікт буде показано повторно.</p>
          </div>
        )}
      </Dialog>

      {/* ACCESSIBLE LIVE ANNOUNCEMENTS FOR SCREEN READERS */}
      <div 
        role="status" 
        aria-live="polite" 
        aria-atomic="true" 
        className="sr-only"
      >
        {saveToast || ''}
      </div>

      {/* FLOATING SAVE / FEEDBACK TOAST */}
      {saveToast && (
        <div
          id="app-save-toast"
          className="fixed top-[calc(env(safe-area-inset-top,0px)+114px)] md:top-auto min-[1024px]:bottom-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none max-w-[calc(100vw-24px)] flex items-center gap-2 px-3 py-1.5 bg-[var(--sc-surface)] border border-[var(--sc-accent-border)] text-[var(--sc-text)] rounded-[6px] text-[12px] font-medium shadow-[0_6px_16px_rgba(0,0,0,0.2)]"
        >
          <Check className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" aria-hidden="true" />
          <span className="truncate">{saveToast}</span>
        </div>
      )}
    </div>
  );
}
