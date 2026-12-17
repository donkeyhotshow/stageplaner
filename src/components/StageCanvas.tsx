import { StageActorPathsSvg } from './canvas/StageActorPathsSvg';
import { StageActorsSvg } from './canvas/StageActorsSvg';
import React, { useState, useEffect, useRef, useMemo, useCallback, memo } from 'react';
import {
  StageDimensions,
  StagePlacement,
  SceneryItem,
  LayerVisibility,
  SceneDifference,
  UserProfile,
  ActorPlacement,
  ActorProfile,
  Point,
} from '../types';
import { StageSafetyReport } from '../types/safety';
import { PhysicsSafetySettings } from '../types/settings';
import { PlanUnderlayConfig } from '../types/importPlan';
import {
  snap,
  AlignmentType,
  DistributionType,
  sortPlacementsByZOrder,
  getGroupBoundingBox,
  getScaledPlacementAABB,
} from '../utils/geometry';
import { CATALOG_DROP_EVENT, CatalogDropDetail } from '../hooks/useCatalogTouchDrag';
import { triggerHaptic } from '../utils/CollisionEngine';
import {
  computeLightingIntersections,
  computeLightingRadiusOverlaps,
  isLightingItem,
} from '../utils/lightingZones';
import { ScenerySymbolsDefs } from '../utils/scenerySilhouettes';
import {
  ZoomIn,
  ZoomOut,
  AlertTriangle,
  Magnet,
  Compass,
  Move,
  RotateCw,
  X,
  Lock,
  Unlock,
  Trash2,
  Copy,
  Palette,
  Sliders,
  Plus,
  Maximize2,
  Shield,
  AlignCenterHorizontal,
  MousePointer,
  BoxSelect,
  Hand,
  Lightbulb,
  Layers,
  CircleDot,
  Scissors,
  ShieldAlert,
} from 'lucide-react';
import {
  COMMAND_REGISTRY,
  CommandAvailabilityContext,
  canExecuteCommand,
  getCommandTooltip,
} from '../utils/commandRegistry';
import { Button, Dialog } from '../design-system';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';
import { useCanvasViewport, StageCanvasZoomController } from '../hooks/canvas/useCanvasViewport';
import { useMarqueeSelection } from '../hooks/canvas/useMarqueeSelection';
import { useRulerTool } from '../hooks/canvas/useRulerTool';
import { useCanvasDragAndTransform } from '../hooks/canvas/useCanvasDragAndTransform';
import { StageBlueprintSvg } from './canvas/StageBlueprintSvg';
import { StageDiffOverlaySvg } from './canvas/StageDiffOverlaySvg';
import { StageSceneryLayerSvg } from './canvas/StageSceneryLayerSvg';
import { LightingOverlaySvg } from './canvas/LightingOverlaySvg';
import { SmartGuidesOverlaySvg } from './canvas/SmartGuidesOverlaySvg';
import { SelectionGizmoSvg } from './canvas/SelectionGizmoSvg';
import {
  STAGE_QUICK_PALETTE,
  StageContextMenu,
  StageContextMenuTarget,
} from './canvas/StageContextMenu';

export {
  computeSmartSnap,
  computeGroupSmartSnap,
  getPlacementBounds,
  type SmartGuide,
} from '../utils/smartAlignment';
export type { StageCanvasZoomController };

interface StageCanvasProps {
  dimensions: StageDimensions;
  sceneryPlacements: StagePlacement[];
  catalog: SceneryItem[];
  selectedId: string | null;
  selectedIds?: string[];
  collidingIds: Set<string>;
  layers: LayerVisibility;
  sceneDiff?: SceneDifference;
  actors?: ActorPlacement[];
  prevActors?: ActorPlacement[];
  actorsRoster?: ActorProfile[];
  selectedActorId?: string | null;
  onSelectActor?: (actorId: string | null) => void;
  onMoveActor?: (actorId: string, point: Point) => void;
  onChangeActorPath?: (actorId: string, waypoints: Point[]) => void;
  highlightedDiff?: { instanceId: string; type: 'added' | 'removed' | 'moved' } | null;
  playbackProgress?: number;
  onChangeLayers?: (updated: Partial<LayerVisibility>) => void;
  onSelect: (id: string | null, multi?: boolean) => void;
  onSelectIds?: (ids: string[]) => void;
  onUpdateScenery: (
    instanceId: string,
    updated: Partial<StagePlacement>,
    commitToHistory?: boolean
  ) => void;
  onUpdateSceneryBatch?: (
    updates: Record<string, Partial<StagePlacement>>,
    commitToHistory?: boolean
  ) => void;
  onDropNewScenery: (elementId: string, x: number, y: number) => void;
  onDeleteScenery?: (instanceId: string) => void;
  onDeleteSelected?: () => void;
  onInteractionStart?: () => void;
  onInteractionEnd?: () => void;
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;
  historyLength?: number;
  isMobile?: boolean;
  profile?: UserProfile;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  onSeparateCollision?: (instanceId: string) => void;
  onDuplicateScenery?: (instanceId: string) => void;
  onDuplicateSelected?: () => void;
  onToggleLockSelected?: () => void;
  onOpenProperties?: () => void;
  onOpenCatalog?: () => void;
  onOpenAiGenerator?: () => void;
  onRotateSelected?: (deltaAngle?: number) => void;
  onAlignSelected?: (alignment: AlignmentType) => void;
  onDistributeSelected?: (distribution: DistributionType) => void;
  onOpenResizeModal?: () => void;
  onToggleMaster?: (instanceId: string) => void;
  onDetachFromMaster?: (instanceId: string) => void;
  isFocusMode?: boolean;
  onToggleFocusMode?: () => void;
  isInspectorOpen?: boolean;
  activeToolMode?: 'select' | 'marquee' | 'pan' | 'ruler';
  onToolModeChange?: (mode: 'select' | 'marquee' | 'pan' | 'ruler') => void;
  isQuickAddOpen?: boolean;
  onToggleQuickAdd?: () => void;
  safetyReport?: StageSafetyReport;
  safetySettings?: PhysicsSafetySettings;
  onIgnorePlatformOverload?: (platformInstanceId: string) => void;
  planUnderlay?: PlanUnderlayConfig;
  gridStep?: number;
  onStepZOrder?: (direction: 'up' | 'down' | 'front' | 'back', instanceId?: string) => void;
  onAdjustLightingBeam?: (
    patch: { radiusDelta?: number; offsetDelta?: number; focusCenter?: boolean; reset?: boolean },
    instanceId?: string
  ) => void;
  onOpenCommandPalette?: () => void;
  zoomControllerRef?: React.MutableRefObject<StageCanvasZoomController | null>;
  onZoomChange?: (zoomPercent: number) => void;
}

export const StageCanvas = memo(function StageCanvas({
  dimensions,
  sceneryPlacements,
  catalog,
  selectedId,
  selectedIds,
  collidingIds,
  layers,
  sceneDiff,
  actors,
  prevActors,
  actorsRoster,
  selectedActorId,
  onSelectActor,
  onMoveActor,
  onChangeActorPath,
  highlightedDiff,
  onChangeLayers,
  onSelect,
  onSelectIds,
  onUpdateScenery,
  onUpdateSceneryBatch,
  onDropNewScenery,
  onDeleteScenery,
  onDeleteSelected,
  onInteractionStart,
  onInteractionEnd,
  canUndo = false,
  canRedo = false,
  isMobile = false,
  profile = 'director',
  theme = 'light',
  onSeparateCollision,
  onDuplicateScenery,
  onDuplicateSelected,
  onToggleLockSelected,
  onOpenProperties,
  onOpenCatalog,
  onRotateSelected,
  onAlignSelected,
  onDistributeSelected,
  onToggleMaster,
  onDetachFromMaster,
  isInspectorOpen = false,
  activeToolMode,
  onToolModeChange,
  onToggleQuickAdd,
  safetyReport,
  safetySettings,
  onIgnorePlatformOverload,
  onOpenResizeModal,
  planUnderlay,
  gridStep: gridStepProp,
  onStepZOrder,
  onAdjustLightingBeam,
  onOpenCommandPalette,
  zoomControllerRef,
  onZoomChange,
}: StageCanvasProps) {
  const effectiveGridStep = gridStepProp ?? dimensions.gridStep ?? 0.5;
  const gridStepRef = useRef<number>(effectiveGridStep);
  gridStepRef.current = effectiveGridStep;

  const isLight = theme === 'light';
  const isHandPanMode = activeToolMode === 'pan';
  const isMarqueeMode = activeToolMode === 'marquee';

  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [masterWarningPlacement, setMasterWarningPlacement] = useState<StagePlacement | null>(null);

  // Selection action bar popover states
  const [isAlignMenuOpen, setIsAlignMenuOpen] = useState<boolean>(false);
  const [isZOrderMenuOpen, setIsZOrderMenuOpen] = useState<boolean>(false);
  const [isBatchMenuOpen, setIsBatchMenuOpen] = useState<boolean>(false);
  const [isLightingMenuOpen, setIsLightingMenuOpen] = useState<boolean>(false);
  const [isMobileSafetyOpen, setIsMobileSafetyOpen] = useState<boolean>(false);

  // Unified context menu state for both object right-click/long-press and empty canvas
  const [contextMenuTarget, setContextMenuTarget] = useState<StageContextMenuTarget | null>(null);

  useEscapeLayer(
    isAlignMenuOpen || isZOrderMenuOpen || isBatchMenuOpen || isLightingMenuOpen || isMobileSafetyOpen,
    ESCAPE_PRIORITY.POPOVER,
    () => {
      setIsAlignMenuOpen(false);
      setIsZOrderMenuOpen(false);
      setIsBatchMenuOpen(false);
      setIsLightingMenuOpen(false);
      setIsMobileSafetyOpen(false);
    },
    'canvas-selection-popovers'
  );

  const longPressTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCanvasTapRef = useRef<number>(0);
  const lastTouchStartAtRef = useRef<number>(0);
  const activePenIdRef = useRef<number | null>(null);

  // Badge auto-dismiss timer when resting after selection or drag
  const badgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const triggerBadgeTimer = useCallback(() => {
    if (badgeTimerRef.current) clearTimeout(badgeTimerRef.current);
    badgeTimerRef.current = setTimeout(() => {
      badgeTimerRef.current = null;
    }, 1200);
  }, []);

  useEffect(() => {
    if (selectedId || (selectedIds && selectedIds.length > 0)) {
      triggerBadgeTimer();
    }
    return () => {
      if (badgeTimerRef.current) clearTimeout(badgeTimerRef.current);
    };
  }, [selectedId, selectedIds, triggerBadgeTimer]);

  const catalogMap = useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog]);

  const singleSelectedPlacement = useMemo(() => {
    if (selectedIds && selectedIds.length === 1) {
      return sceneryPlacements.find((p) => p.instanceId === selectedIds[0]) || null;
    }
    if (selectedId && (!selectedIds || selectedIds.length <= 1)) {
      return sceneryPlacements.find((p) => p.instanceId === selectedId) || null;
    }
    return null;
  }, [selectedId, selectedIds, sceneryPlacements]);

  const activeSelectedPlacements = useMemo(() => {
    const ids =
      selectedIds && selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : [];
    return sceneryPlacements.filter((p) => ids.includes(p.instanceId));
  }, [sceneryPlacements, selectedIds, selectedId]);

  const sortedSceneryPlacements = useMemo(
    () => sortPlacementsByZOrder(sceneryPlacements),
    [sceneryPlacements]
  );

  // Viewport, scale, pan, coordinate conversions, auto-centering
  const viewport = useCanvasViewport({
    dimensions,
    isMobile,
    isInspectorOpen,
    singleSelectedPlacement,
    zoomControllerRef,
    onZoomChange,
  });

  const {
    containerRef,
    containerSize,
    scale,
    setScale,
    pan,
    setPan,
    isPanning,
    setIsPanning,
    beginPan,
    updatePan,
    toSvgX,
    toSvgY,
    clientToMeters,
    handleFitToScreen,
    handleWheel,
  } = viewport;

  // Stable refs for global event callbacks
  const sceneryPlacementsRef = useRef(sceneryPlacements);
  sceneryPlacementsRef.current = sceneryPlacements;
  const onUpdateSceneryRef = useRef(onUpdateScenery);
  onUpdateSceneryRef.current = onUpdateScenery;
  const onUpdateSceneryBatchRef = useRef(onUpdateSceneryBatch);
  onUpdateSceneryBatchRef.current = onUpdateSceneryBatch;
  const onInteractionEndRef = useRef(onInteractionEnd);
  onInteractionEndRef.current = onInteractionEnd;
  const dimensionsRef = useRef(dimensions);
  dimensionsRef.current = dimensions;
  const layersRef = useRef(layers);
  layersRef.current = layers;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const onSelectIdsRef = useRef(onSelectIds);
  onSelectIdsRef.current = onSelectIds;
  const selectedIdsRef = useRef(selectedIds);
  selectedIdsRef.current = selectedIds;
  const sceneDiffRef = useRef(sceneDiff);
  sceneDiffRef.current = sceneDiff;
  const highlightedDiffRef = useRef(highlightedDiff);
  highlightedDiffRef.current = highlightedDiff;

  // Ruler tool hook
  const {
    isRulerActive,
    setIsRulerActive,
    rulerPoints,
    handleRulerCanvasClick,
    updateRulerHover,
    distanceMeters: rulerDistanceMeters,
  } = useRulerTool({
    activeToolMode,
    onToolModeChange,
    clientToMeters,
  });

  // Marquee selection hook
  const {
    marqueeSession,
    marqueeSessionRef,
    startMarqueeSession,
    updateMarqueeSession,
    finishMarqueeSession,
  } = useMarqueeSelection({
    clientToMeters,
    catalogMap,
    sceneryPlacementsRef,
    layersRef,
    sceneDiffRef,
    highlightedDiffRef,
    selectedIdsRef,
    onSelectRef,
    onSelectIdsRef,
    triggerBadgeTimer,
  });

  // Unified bounding box for multi-selection
  const multiSelectionBounds = useMemo(() => {
    if (!selectedIds || selectedIds.length <= 1) return null;
    const selectedItems = sceneryPlacements.filter((p) => selectedIds.includes(p.instanceId));
    if (selectedItems.length <= 1) return null;

    const meterBounds = getGroupBoundingBox(selectedItems, catalogMap);
    if (!meterBounds) return null;

    const minSvgX = toSvgX(meterBounds.minX);
    const maxSvgX = toSvgX(meterBounds.maxX);
    const minSvgY = toSvgY(meterBounds.maxY);
    const maxSvgY = toSvgY(meterBounds.minY);
    const pad = 10;

    return {
      x: minSvgX - pad,
      y: minSvgY - pad,
      width: maxSvgX - minSvgX + pad * 2,
      height: maxSvgY - minSvgY + pad * 2,
      centerX: toSvgX(meterBounds.centerX),
      centerY: toSvgY(meterBounds.centerY),
      meterBounds,
      selectedItems,
      hasUnlockedItems: selectedItems.some((p) => !(p.isLocked || p.lock || p.locked)),
    };
  }, [selectedIds, sceneryPlacements, catalogMap, toSvgX, toSvgY]);

  // Touch state ref (kept synced before drag hook)
  const touchStateRef = useRef<{
    mode: 'none' | 'touch_down' | 'drag' | 'pan' | 'pinch' | 'group_transform' | 'marquee';
    startClientPos: { x: number; y: number };
    startItemPos?: { x: number; y: number };
    allStartPositions?: { [id: string]: { x: number; y: number } };
    targetId?: string;
    isLocked?: boolean;
    initialDistance?: number;
    initialScale?: number;
    initialPan?: { x: number; y: number };
    longPressTimer?: ReturnType<typeof setTimeout> | null;
    longPressTriggered?: boolean;
    hasMoved?: boolean;
  }>({
    mode: 'none',
    startClientPos: { x: 0, y: 0 },
  });

  const {
    draggingTarget,
    setDraggingTarget,
    isRotating,
    setIsRotating,
    smartGuides,
    setSmartGuides,
    groupTransform,
    groupTransformRef,
    startGroupResize,
    startGroupRotate,
    processGroupTransformMove,
    finishGroupTransform,
    applyDragMove,
    applySingleRotationMove,
    isDraggingActive,
    adjacentDistanceGuides,
  } = useCanvasDragAndTransform({
    dimensions,
    dimensionsRef,
    layers,
    layersRef,
    gridStepRef,
    sceneryPlacements,
    sceneryPlacementsRef,
    catalogMap,
    selectedId,
    multiSelectionBounds,
    clientToMeters,
    onUpdateSceneryRef,
    onUpdateSceneryBatchRef,
    onInteractionStart,
    onInteractionEndRef,
    onRotateSelected,
    triggerBadgeTimer,
    activeTouchTargetId: touchStateRef.current.targetId,
    touchAllStartPositions: touchStateRef.current.allStartPositions,
    isTouchDragging: touchStateRef.current.mode === 'drag',
  });

  // Lighting analysis
  const lightingAnalysis = useMemo(
    () => computeLightingIntersections(sceneryPlacements, catalogMap, layers),
    [sceneryPlacements, catalogMap, layers]
  );

  const lightingRadiusAnalysis = useMemo(
    () => computeLightingRadiusOverlaps(sceneryPlacements, catalogMap, layers),
    [sceneryPlacements, catalogMap, layers]
  );

  const mergedLightingPropIntersections = useMemo(() => {
    const byPair = new Map<string, (typeof lightingAnalysis.intersections)[number]>();
    for (const inter of lightingAnalysis.intersections) {
      byPair.set(`${inter.lightId}:${inter.propId}`, inter);
    }
    for (const radiusInter of lightingRadiusAnalysis.propOverlaps) {
      const circle = lightingRadiusAnalysis.circlesById.get(radiusInter.lightId);
      const placement = sceneryPlacements.find((p) => p.instanceId === radiusInter.lightId);
      if (circle && (circle.beamOffset > 0.01 || placement?.lightRadius !== undefined)) {
        byPair.set(`${radiusInter.lightId}:${radiusInter.propId}`, radiusInter);
      } else if (!byPair.has(`${radiusInter.lightId}:${radiusInter.propId}`)) {
        byPair.set(`${radiusInter.lightId}:${radiusInter.propId}`, radiusInter);
      }
    }
    return Array.from(byPair.values());
  }, [lightingAnalysis.intersections, lightingRadiusAnalysis, sceneryPlacements]);

  const hasActiveSelection = activeSelectedPlacements.length > 0;

  const isAllSelectedLocked = useMemo(() => {
    if (activeSelectedPlacements.length === 0) return false;
    return activeSelectedPlacements.every((p) => Boolean(p.isLocked || p.lock || p.locked));
  }, [activeSelectedPlacements]);

  const selectedCollidingPlacementId = useMemo(() => {
    const match = activeSelectedPlacements.find((p) => collidingIds.has(p.instanceId));
    return match?.instanceId || null;
  }, [activeSelectedPlacements, collidingIds]);

  const selectedLightingPlacements = useMemo(
    () => activeSelectedPlacements.filter((p) => isLightingItem(catalogMap.get(p.elementId))),
    [activeSelectedPlacements, catalogMap]
  );
  const isLightingSelected = selectedLightingPlacements.length > 0;

  const singleZOrderCapabilities = useMemo(() => {
    if (activeSelectedPlacements.length !== 1 || sortedSceneryPlacements.length <= 1) {
      return { canUp: false, canDown: false };
    }
    const idx = sortedSceneryPlacements.findIndex(
      (p) => p.instanceId === activeSelectedPlacements[0].instanceId
    );
    return {
      canUp: idx >= 0 && idx < sortedSceneryPlacements.length - 1,
      canDown: idx > 0,
    };
  }, [activeSelectedPlacements, sortedSceneryPlacements]);

  const commandAvailabilityCtx: CommandAvailabilityContext = useMemo(
    () => ({
      selectedCount: activeSelectedPlacements.length,
      isAllLocked: isAllSelectedLocked,
      hasAnyUnlocked: activeSelectedPlacements.some((p) => !(p.isLocked || p.lock || p.locked)),
      hasCollision: collidingIds.size > 0,
      isSelectedColliding: Boolean(selectedCollidingPlacementId),
      isLightingSelected,
      allSelectedAreLighting:
        activeSelectedPlacements.length > 0 &&
        selectedLightingPlacements.length === activeSelectedPlacements.length,
      canUndo,
      canRedo,
      canZOrderUp: singleZOrderCapabilities.canUp,
      canZOrderDown: singleZOrderCapabilities.canDown,
      canSeparateCollision: Boolean(selectedCollidingPlacementId && !isAllSelectedLocked),
      snapToGrid:
        layers.snapToGrid !== undefined ? layers.snapToGrid : (dimensions.snapToGrid ?? true),
      smartGuides: layers.smartGuides !== false,
    }),
    [
      activeSelectedPlacements,
      isAllSelectedLocked,
      collidingIds.size,
      selectedCollidingPlacementId,
      isLightingSelected,
      selectedLightingPlacements.length,
      canUndo,
      canRedo,
      singleZOrderCapabilities.canUp,
      singleZOrderCapabilities.canDown,
      layers.snapToGrid,
      layers.smartGuides,
      dimensions.snapToGrid,
    ]
  );

  // Close transient selection popovers whenever selection changes
  const selectionSignature = activeSelectedPlacements.map((p) => p.instanceId).join(',');
  useEffect(() => {
    setIsAlignMenuOpen(false);
    setIsZOrderMenuOpen(false);
    setIsBatchMenuOpen(false);
    setIsLightingMenuOpen(false);
  }, [selectionSignature]);

  // Smart top/bottom non-overlapping docking for contextual selection bar
  const selectionBarDock: 'bottom' | 'top' = useMemo(() => {
    if (activeSelectedPlacements.length === 0) return 'bottom';
    const cw = containerSize.width || 960;
    const ch = containerSize.height || 640;
    const originX = cw / 2 + pan.x;
    const originY = ch / 2 + pan.y;

    let minScreenX = Infinity;
    let maxScreenX = -Infinity;
    let minScreenY = Infinity;
    let maxScreenY = -Infinity;

    activeSelectedPlacements.forEach((p) => {
      const aabb = getScaledPlacementAABB(p, catalogMap);
      const sx1 = originX + toSvgX(aabb.minX);
      const sx2 = originX + toSvgX(aabb.maxX);
      const sy1 = originY + toSvgY(aabb.maxY);
      const sy2 = originY + toSvgY(aabb.minY);
      minScreenX = Math.min(minScreenX, sx1);
      maxScreenX = Math.max(maxScreenX, sx2);
      minScreenY = Math.min(minScreenY, sy1);
      maxScreenY = Math.max(maxScreenY, sy2);
    });

    const paddedMinY = minScreenY - 46;
    const paddedMaxY = maxScreenY + 34;
    const centerBarHalfW = Math.min(340, cw * 0.42);
    const overlapsHorizontally =
      maxScreenX >= cw / 2 - centerBarHalfW && minScreenX <= cw / 2 + centerBarHalfW;

    if (!overlapsHorizontally) return 'bottom';

    const bottomZoneTop = ch - 84;
    const topZoneBottom = isMobile || cw < 768 ? 112 : 68;
    const overlapsBottom = paddedMaxY >= bottomZoneTop && paddedMinY <= ch;
    const overlapsTop = paddedMinY <= topZoneBottom && paddedMaxY >= 0;

    if (overlapsBottom && !overlapsTop) return 'top';
    return 'bottom';
  }, [activeSelectedPlacements, catalogMap, containerSize, pan, toSvgX, toSvgY, isMobile]);

  const handleDuplicateCurrentSelection = useCallback(() => {
    if (onDuplicateSelected) {
      onDuplicateSelected();
      return;
    }
    if (activeSelectedPlacements.length > 0) {
      onDuplicateScenery?.(activeSelectedPlacements[0].instanceId);
    }
  }, [onDuplicateSelected, onDuplicateScenery, activeSelectedPlacements]);

  // Core move processor (shared by SVG pointer move and global window listener)
  const processMouseMove = useCallback(
    (clientX: number, clientY: number, shiftKey: boolean) => {
      if (marqueeSessionRef.current) {
        updateMarqueeSession(clientX, clientY);
        return;
      }
      if (groupTransformRef.current) {
        processGroupTransformMove(clientX, clientY, shiftKey);
        return;
      }
      if (isPanning) {
        updatePan(clientX, clientY);
        return;
      }
      if (draggingTarget) {
        if (longPressTimerRef.current) {
          const mouseDist = Math.hypot(
            clientX - draggingTarget.startMouse.x,
            clientY - draggingTarget.startMouse.y
          );
          if (mouseDist > 5) {
            clearTimeout(longPressTimerRef.current);
            longPressTimerRef.current = null;
          } else {
            return;
          }
        }
        applyDragMove(clientX, clientY, {
          id: draggingTarget.id,
          startClient: draggingTarget.startMouse,
          startItemPos: draggingTarget.startItemPos,
          allStartPositions: draggingTarget.allStartPositions,
        });
        return;
      }
      if (isRotating) {
        applySingleRotationMove(clientX, clientY, shiftKey);
        return;
      }
      if (isRulerActive) {
        updateRulerHover(clientX, clientY);
      }
    },
    [
      marqueeSessionRef,
      updateMarqueeSession,
      groupTransformRef,
      processGroupTransformMove,
      isPanning,
      updatePan,
      draggingTarget,
      applyDragMove,
      isRotating,
      applySingleRotationMove,
      isRulerActive,
      updateRulerHover,
    ]
  );

  const handleMouseDown = (e: React.MouseEvent) => {
    if (activePenIdRef.current !== null) return;
    if (contextMenuTarget) setContextMenuTarget(null);
    const targetEl = e.target as HTMLElement;
    if (e.button === 1 || e.altKey || isHandPanMode) {
      beginPan(e.clientX, e.clientY);
      return;
    }

    const placementAncestor = targetEl.closest?.('[data-placement-id]') as HTMLElement | null;
    const clickedPlacementId = placementAncestor?.getAttribute('data-placement-id') || undefined;
    const isCanvasBackground =
      targetEl.tagName === 'svg' || targetEl.classList.contains('stage-floor-bg');

    if (
      e.button === 0 &&
      !isRulerActive &&
      (isMarqueeMode || (e.shiftKey && isCanvasBackground))
    ) {
      const isAdditive = e.shiftKey || e.ctrlKey || e.metaKey;
      startMarqueeSession(e.clientX, e.clientY, isAdditive, clickedPlacementId);
      return;
    }

    if (isCanvasBackground) {
      if (e.button === 0 && !isRulerActive) {
        onSelect(null, false);
      }
      beginPan(e.clientX, e.clientY);
    }
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (activePenIdRef.current !== null) return;
    processMouseMove(e.clientX, e.clientY, e.shiftKey);
  };

  const releaseAllInteractions = useCallback(() => {
    if (longPressTimerRef.current) {
      clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (finishMarqueeSession()) {
      setIsPanning(false);
      setDraggingTarget(null);
      setIsRotating(false);
      setSmartGuides([]);
      return;
    }
    if (finishGroupTransform()) {
      setIsPanning(false);
      setDraggingTarget(null);
      setIsRotating(false);
      setSmartGuides([]);
      return;
    }
    const hadInteraction = draggingTarget !== null || isRotating;
    setIsPanning(false);
    setDraggingTarget(null);
    setIsRotating(false);
    setSmartGuides([]);
    if (hadInteraction) {
      onInteractionEndRef.current?.();
      triggerBadgeTimer();
    }
  }, [
    finishMarqueeSession,
    finishGroupTransform,
    draggingTarget,
    isRotating,
    setIsPanning,
    setDraggingTarget,
    setIsRotating,
    setSmartGuides,
    triggerBadgeTimer,
  ]);

  useEffect(() => {
    if (!isPanning && !draggingTarget && !isRotating && !groupTransform && !marqueeSession) return;
    const handleWindowMouseMove = (e: MouseEvent) => {
      processMouseMove(e.clientX, e.clientY, e.shiftKey);
    };
    window.addEventListener('mousemove', handleWindowMouseMove);
    window.addEventListener('mouseup', releaseAllInteractions);
    window.addEventListener('blur', releaseAllInteractions);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      window.removeEventListener('mouseup', releaseAllInteractions);
      window.removeEventListener('blur', releaseAllInteractions);
    };
  }, [
    isPanning,
    draggingTarget,
    isRotating,
    groupTransform,
    marqueeSession,
    processMouseMove,
    releaseAllInteractions,
  ]);

  // HTML5 Drag & Drop from Scenography Catalog
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const placeCatalogItemAt = (id: string, clientX: number, clientY: number) => {
    const pos = clientToMeters(clientX, clientY);
    const isSnapping =
      layers.snapToGrid !== undefined ? layers.snapToGrid : (dimensions.snapToGrid ?? true);
    if (isSnapping) {
      pos.x = snap(pos.x, effectiveGridStep);
      pos.y = snap(pos.y, effectiveGridStep);
    }
    pos.x = Number(pos.x.toFixed(2));
    pos.y = Number(pos.y.toFixed(2));
    onDropNewScenery(id, pos.x, pos.y);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    try {
      const dataStr = e.dataTransfer.getData('application/json');
      if (!dataStr) return;
      const data = JSON.parse(dataStr);
      if (data.type === 'scenery') {
        placeCatalogItemAt(data.id, e.clientX, e.clientY);
      }
    } catch (err) {
      console.warn('Drop error', err);
    }
  };

  // Touch / Pencil drop from the catalog (HTML5 drag is not available with touch on iOS)
  const placeCatalogItemAtRef = useRef(placeCatalogItemAt);
  placeCatalogItemAtRef.current = placeCatalogItemAt;
  useEffect(() => {
    const onCatalogDrop = (ev: Event) => {
      const { id, clientX, clientY } = (ev as CustomEvent<CatalogDropDetail>).detail;
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const inside =
        clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
      if (!inside) return;
      // Ignore drops that land on persistent chrome (dock, header, safety orb, ...)
      const hit = document.elementFromPoint(clientX, clientY);
      if (hit && !containerRef.current?.contains(hit)) return;
      placeCatalogItemAtRef.current(id, clientX, clientY);
      triggerHaptic(14);
    };
    window.addEventListener(CATALOG_DROP_EVENT, onCatalogDrop);
    return () => window.removeEventListener(CATALOG_DROP_EVENT, onCatalogDrop);
  }, [containerRef]);

  const selectedPlacement = useMemo(
    () => sceneryPlacements.find((p) => p.instanceId === selectedId) || null,
    [selectedId, sceneryPlacements]
  );

  const activeDragPlacement = useMemo(() => {
    if (!draggingTarget) return null;
    return sceneryPlacements.find((p) => p.instanceId === draggingTarget.id) || null;
  }, [draggingTarget, sceneryPlacements]);

  const activeRotPlacement = useMemo(() => {
    if (!isRotating || !selectedId) return null;
    return sceneryPlacements.find((p) => p.instanceId === selectedId) || null;
  }, [isRotating, selectedId, sceneryPlacements]);

  // Shared SVG placement pointer handlers passed to child SVG layers
  const handleHoverChange = useCallback((id: string | null, leavingId?: string) => {
    if (id !== null) {
      setHoveredId(id);
    } else if (leavingId) {
      setHoveredId((curr) => (curr === leavingId ? null : curr));
    } else {
      setHoveredId(null);
    }
  }, []);

  const handlePlacementDoubleClick = useCallback(
    (placement: StagePlacement, e: React.MouseEvent) => {
      e.stopPropagation();
      onSelect(placement.instanceId, false);
      onOpenProperties?.();
      triggerHaptic(10);
    },
    [onSelect, onOpenProperties]
  );

  const handlePlacementMouseDown = useCallback(
    (placement: StagePlacement, e: React.MouseEvent) => {
      e.stopPropagation();
      if (e.button === 1 || e.altKey || isHandPanMode) {
        beginPan(e.clientX, e.clientY);
        return;
      }
      if (isMarqueeMode && e.button === 0) {
        const isAdditive = e.shiftKey || e.ctrlKey || e.metaKey;
        startMarqueeSession(e.clientX, e.clientY, isAdditive, placement.instanceId);
        return;
      }
      triggerBadgeTimer();
      if (contextMenuTarget) setContextMenuTarget(null);
      const isMulti = e.shiftKey || e.ctrlKey || e.metaKey;
      onSelect(placement.instanceId, isMulti);

      if (e.button === 0) {
        if (longPressTimerRef.current) clearTimeout(longPressTimerRef.current);
        longPressTimerRef.current = setTimeout(() => {
          if (containerRef.current) {
            const rect = containerRef.current.getBoundingClientRect();
            const objScreenX = rect.left + rect.width / 2 + pan.x + toSvgX(placement.x);
            const objScreenY = rect.top + rect.height / 2 + pan.y + toSvgY(placement.y);
            setContextMenuTarget({
              kind: 'object',
              instanceId: placement.instanceId,
              screenX: objScreenX,
              screenY: objScreenY,
            });
            triggerHaptic(20);
            setDraggingTarget(null);
          }
        }, 450);
      }

      const isItemLocked = Boolean(placement.isLocked || placement.lock || placement.locked);
      if (isItemLocked) {
        if (placement.isMaster) {
          setMasterWarningPlacement(placement);
          triggerHaptic(15);
        }
      } else {
        onInteractionStart?.();
        const isGroupMove =
          selectedIds && selectedIds.includes(placement.instanceId) && selectedIds.length > 1;
        const allStartPositions: { [id: string]: { x: number; y: number } } = {};
        if (isGroupMove && selectedIds) {
          selectedIds.forEach((id) => {
            const p = sceneryPlacements.find((itemP) => itemP.instanceId === id);
            if (p && !(p.isLocked || p.lock || p.locked)) {
              allStartPositions[id] = { x: p.x, y: p.y };
            }
          });
        }
        setDraggingTarget({
          id: placement.instanceId,
          startMouse: { x: e.clientX, y: e.clientY },
          startItemPos: { x: placement.x, y: placement.y },
          allStartPositions:
            Object.keys(allStartPositions).length > 0 ? allStartPositions : undefined,
        });
      }
    },
    [
      isHandPanMode,
      beginPan,
      isMarqueeMode,
      startMarqueeSession,
      triggerBadgeTimer,
      contextMenuTarget,
      onSelect,
      containerRef,
      pan.x,
      pan.y,
      toSvgX,
      toSvgY,
      onInteractionStart,
      selectedIds,
      sceneryPlacements,
      setDraggingTarget,
    ]
  );

  const handlePlacementContextMenu = useCallback(
    (placement: StagePlacement, e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (!selectedIds?.includes(placement.instanceId) && selectedId !== placement.instanceId) {
        onSelect(placement.instanceId, false);
      }
      setContextMenuTarget({
        kind: 'object',
        instanceId: placement.instanceId,
        screenX: e.clientX,
        screenY: e.clientY,
      });
      triggerHaptic(15);
    },
    [selectedIds, selectedId, onSelect]
  );

  const handleUnlockBadgeClick = useCallback(
    (placement: StagePlacement, e: React.MouseEvent | React.TouchEvent) => {
      e.stopPropagation();
      if (placement.isMaster) {
        setMasterWarningPlacement(placement);
      } else {
        onUpdateScenery(
          placement.instanceId,
          { isLocked: false, lock: false, locked: false },
          true
        );
      }
    },
    [onUpdateScenery]
  );

  // Apple Pencil / Pen stylus handlers (coexist cleanly with multi-touch pinch)
  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'pen') return;
    if (contextMenuTarget) setContextMenuTarget(null);
    activePenIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }

    const targetEl = e.target as HTMLElement | null;
    const placementG = targetEl?.closest?.('[data-placement-id]') as HTMLElement | null;
    const placementId = placementG?.getAttribute('data-placement-id') || undefined;

    if (isHandPanMode) {
      beginPan(e.clientX, e.clientY);
      return;
    }

    if (isMarqueeMode) {
      const isAdditive = e.shiftKey || e.ctrlKey || e.metaKey;
      startMarqueeSession(e.clientX, e.clientY, isAdditive, placementId);
      return;
    }

    if (isRulerActive) {
      handleRulerCanvasClick(e.clientX, e.clientY);
      return;
    }

    if (placementId) {
      const item = sceneryPlacements.find((p) => p.instanceId === placementId);
      onSelect(placementId, e.shiftKey || e.ctrlKey || e.metaKey);
      triggerBadgeTimer();
      const isItemLocked = Boolean(item && (item.isLocked || item.lock || item.locked));
      if (item && !isItemLocked) {
        onInteractionStart?.();
        const isGroupMove =
          selectedIds && selectedIds.includes(placementId) && selectedIds.length > 1;
        const allStartPositions: { [id: string]: { x: number; y: number } } = {};
        if (isGroupMove && selectedIds) {
          selectedIds.forEach((id) => {
            const p = sceneryPlacements.find((itemP) => itemP.instanceId === id);
            if (p && !(p.isLocked || p.lock || p.locked)) {
              allStartPositions[id] = { x: p.x, y: p.y };
            }
          });
        }
        setDraggingTarget({
          id: placementId,
          startMouse: { x: e.clientX, y: e.clientY },
          startItemPos: { x: item.x, y: item.y },
          allStartPositions:
            Object.keys(allStartPositions).length > 0 ? allStartPositions : undefined,
        });
      } else if (item?.isMaster && isItemLocked) {
        setMasterWarningPlacement(item);
      }
      return;
    }

    onSelect(null, false);
    beginPan(e.clientX, e.clientY);
  };

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'pen' || activePenIdRef.current !== e.pointerId) return;
    processMouseMove(e.clientX, e.clientY, e.shiftKey);
  };

  const handleContainerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'pen' || activePenIdRef.current !== e.pointerId) return;
    activePenIdRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
    releaseAllInteractions();
  };

  // Touch handlers
  const handleTouchStart = (e: React.TouchEvent) => {
    lastTouchStartAtRef.current = Date.now();
    if (activePenIdRef.current !== null) return;
    const hasStylusTouch = Array.from(e.touches).some(
      (t) => (t as Touch & { touchType?: string }).touchType === 'stylus'
    );
    if (hasStylusTouch) return;
    if (contextMenuTarget) setContextMenuTarget(null);

    if (e.touches.length === 2) {
      if (touchStateRef.current.longPressTimer) {
        clearTimeout(touchStateRef.current.longPressTimer);
        touchStateRef.current.longPressTimer = null;
      }
      if (
        touchStateRef.current.mode === 'drag' ||
        touchStateRef.current.mode === 'touch_down' ||
        touchStateRef.current.mode === 'group_transform' ||
        draggingTarget
      ) {
        setDraggingTarget(null);
        setSmartGuides([]);
        onInteractionEnd?.();
      }
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      touchStateRef.current = {
        mode: 'pinch',
        startClientPos: { x: (t1.clientX + t2.clientX) / 2, y: (t1.clientY + t2.clientY) / 2 },
        initialDistance: Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY),
        initialScale: scale,
        initialPan: { ...pan },
        hasMoved: false,
      };
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      const el = document.elementFromPoint(t.clientX, t.clientY);
      const placementG = el?.closest('[data-placement-id]') as HTMLElement | null;
      let placementId = placementG?.getAttribute('data-placement-id');

      if (!placementId && containerRef.current) {
        const rect = containerRef.current.getBoundingClientRect();
        let closestDist = Infinity;
        let closestId: string | null = null;
        sceneryPlacements.forEach((p) => {
          if (!p.visible) return;
          const screenX = rect.left + rect.width / 2 + pan.x + toSvgX(p.x);
          const screenY = rect.top + rect.height / 2 + pan.y + toSvgY(p.y);
          const dist = Math.hypot(t.clientX - screenX, t.clientY - screenY);
          if (dist < 44 && dist < closestDist) {
            closestDist = dist;
            closestId = p.instanceId;
          }
        });
        if (closestId) placementId = closestId;
      }

      if (isHandPanMode) {
        touchStateRef.current = {
          mode: 'pan',
          startClientPos: { x: t.clientX, y: t.clientY },
          initialPan: { ...pan },
          hasMoved: false,
        };
        return;
      }

      if (isMarqueeMode) {
        startMarqueeSession(t.clientX, t.clientY, false, placementId || undefined);
        touchStateRef.current = {
          mode: 'marquee',
          startClientPos: { x: t.clientX, y: t.clientY },
          targetId: placementId || undefined,
          hasMoved: false,
        };
        return;
      }

      if (placementId) {
        const item = sceneryPlacements.find((p) => p.instanceId === placementId);
        const isLocked = Boolean(item?.isLocked || item?.lock || item?.locked);

        if (item?.isMaster && isLocked) {
          setMasterWarningPlacement(item);
          triggerHaptic(15);
        }

        const isGroupMove = Boolean(
          selectedIds && selectedIds.includes(placementId) && selectedIds.length > 1
        );
        const allStartPositions: { [id: string]: { x: number; y: number } } = {};
        if (isGroupMove && selectedIds) {
          selectedIds.forEach((id) => {
            const p = sceneryPlacements.find((itemP) => itemP.instanceId === id);
            if (p && !(p.isLocked || p.lock || p.locked)) {
              allStartPositions[id] = { x: p.x, y: p.y };
            }
          });
        }

        let timer: ReturnType<typeof setTimeout> | null = null;
        if (item) {
          timer = setTimeout(() => {
            if (
              touchStateRef.current.hasMoved ||
              touchStateRef.current.mode === 'drag' ||
              touchStateRef.current.mode === 'pinch' ||
              touchStateRef.current.mode === 'none'
            ) {
              return;
            }
            touchStateRef.current.longPressTriggered = true;
            onSelect(placementId);
            if (containerRef.current) {
              const rect = containerRef.current.getBoundingClientRect();
              setContextMenuTarget({
                kind: 'object',
                instanceId: placementId,
                screenX: rect.left + rect.width / 2 + pan.x + toSvgX(item.x),
                screenY: rect.top + rect.height / 2 + pan.y + toSvgY(item.y),
              });
            }
            triggerHaptic(20);
          }, 450);
        }

        touchStateRef.current = {
          mode: 'touch_down',
          startClientPos: { x: t.clientX, y: t.clientY },
          startItemPos: item ? { x: item.x, y: item.y } : undefined,
          allStartPositions:
            Object.keys(allStartPositions).length > 0 ? allStartPositions : undefined,
          targetId: placementId,
          isLocked,
          longPressTimer: timer,
          longPressTriggered: false,
          hasMoved: false,
        };
      } else {
        const now = Date.now();
        if (lastCanvasTapRef.current && now - lastCanvasTapRef.current < 320) {
          // Double tap: zoom into the tapped area; when already close, return to fit-to-screen.
          const rect = containerRef.current?.getBoundingClientRect();
          lastCanvasTapRef.current = 0;
          if (rect && scale < 70) {
            const nextScale = Math.min(90, Number((scale * 2).toFixed(1)));
            const ratio = nextScale / scale;
            const dx = t.clientX - (rect.left + rect.width / 2);
            const dy = t.clientY - (rect.top + rect.height / 2);
            setScale(nextScale);
            setPan({ x: dx - (dx - pan.x) * ratio, y: dy - (dy - pan.y) * ratio });
          } else {
            handleFitToScreen();
          }
          triggerHaptic(14);
          return;
        }
        lastCanvasTapRef.current = now;

        // NOTE: no long-press on empty canvas — it used to open the catalog by accident while
        // panning. The catalog is opened explicitly via the "Додати" dock button.
        touchStateRef.current = {
          mode: 'pan',
          startClientPos: { x: t.clientX, y: t.clientY },
          initialPan: { ...pan },
          longPressTimer: null,
          longPressTriggered: false,
          hasMoved: false,
        };
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStateRef.current.mode === 'marquee' && e.touches.length === 1) {
      updateMarqueeSession(e.touches[0].clientX, e.touches[0].clientY);
      return;
    }
    if (touchStateRef.current.mode === 'group_transform' && e.touches.length === 1) {
      processGroupTransformMove(e.touches[0].clientX, e.touches[0].clientY, false);
      return;
    }

    if (touchStateRef.current.mode === 'pinch' && e.touches.length === 2) {
      const t1 = e.touches[0];
      const t2 = e.touches[1];
      const dist = Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
      const midX = (t1.clientX + t2.clientX) / 2;
      const midY = (t1.clientY + t2.clientY) / 2;
      if (
        touchStateRef.current.initialDistance &&
        touchStateRef.current.initialScale &&
        touchStateRef.current.initialPan
      ) {
        const rect = containerRef.current?.getBoundingClientRect();
        if (!rect) return;

        const initialScale = touchStateRef.current.initialScale;
        const initialPan = touchStateRef.current.initialPan;
        const initialMidpoint = touchStateRef.current.startClientPos;
        const factor = dist / touchStateRef.current.initialDistance;
        const nextScale = Math.min(90, Math.max(16, Math.round(initialScale * factor)));

        // Keep the content point under the pinch midpoint anchored while scaling.
        const anchorX =
          (initialMidpoint.x - rect.left - rect.width / 2 - initialPan.x) / initialScale;
        const anchorY =
          (initialMidpoint.y - rect.top - rect.height / 2 - initialPan.y) / initialScale;

        setScale(nextScale);
        setPan({
          x: midX - rect.left - rect.width / 2 - anchorX * nextScale,
          y: midY - rect.top - rect.height / 2 - anchorY * nextScale,
        });
      }
      return;
    }

    if (e.touches.length === 1) {
      const t = e.touches[0];
      const dx = t.clientX - touchStateRef.current.startClientPos.x;
      const dy = t.clientY - touchStateRef.current.startClientPos.y;
      if (Math.hypot(dx, dy) > 5) {
        if (touchStateRef.current.longPressTimer) {
          clearTimeout(touchStateRef.current.longPressTimer);
          touchStateRef.current.longPressTimer = null;
        }
        touchStateRef.current.hasMoved = true;
      }
      if (touchStateRef.current.longPressTriggered) return;

      if (
        (touchStateRef.current.mode === 'touch_down' || touchStateRef.current.mode === 'drag') &&
        touchStateRef.current.targetId &&
        touchStateRef.current.startItemPos &&
        touchStateRef.current.hasMoved
      ) {
        if (touchStateRef.current.isLocked) return;

        if (touchStateRef.current.mode !== 'drag') {
          touchStateRef.current.mode = 'drag';
          onInteractionStart?.();
          setDraggingTarget({
            id: touchStateRef.current.targetId,
            startMouse: { x: t.clientX, y: t.clientY },
            startItemPos: { ...touchStateRef.current.startItemPos },
            allStartPositions: touchStateRef.current.allStartPositions,
          });
        }

        applyDragMove(t.clientX, t.clientY, {
          id: touchStateRef.current.targetId,
          startClient: touchStateRef.current.startClientPos,
          startItemPos: touchStateRef.current.startItemPos,
          allStartPositions: touchStateRef.current.allStartPositions,
        });
        triggerBadgeTimer();
        return;
      }

      if (touchStateRef.current.mode === 'pan' && touchStateRef.current.initialPan) {
        setPan({
          x: touchStateRef.current.initialPan.x + dx,
          y: touchStateRef.current.initialPan.y + dy,
        });
      }
    }
  };

  const handleTouchEnd = () => {
    if (touchStateRef.current.longPressTimer) {
      clearTimeout(touchStateRef.current.longPressTimer);
      touchStateRef.current.longPressTimer = null;
    }
    if (touchStateRef.current.mode === 'marquee') {
      finishMarqueeSession();
      touchStateRef.current.mode = 'none';
      touchStateRef.current.hasMoved = false;
      return;
    }
    if (touchStateRef.current.mode === 'group_transform') {
      finishGroupTransform();
      touchStateRef.current.mode = 'none';
      touchStateRef.current.hasMoved = false;
      return;
    }
    setSmartGuides([]);

    if (touchStateRef.current.longPressTriggered) {
      touchStateRef.current.mode = 'none';
      touchStateRef.current.longPressTriggered = false;
      return;
    }

    const wasDragging = touchStateRef.current.mode === 'drag';
    if (!touchStateRef.current.hasMoved) {
      if (touchStateRef.current.targetId) {
        if (selectedId === touchStateRef.current.targetId) {
          onOpenProperties?.();
        } else {
          onSelect(touchStateRef.current.targetId);
        }
      } else if (touchStateRef.current.mode === 'pan') {
        onSelect(null);
      }
    }

    if (wasDragging || draggingTarget) {
      setDraggingTarget(null);
      onInteractionEnd?.();
      triggerBadgeTimer();
    }
    touchStateRef.current.mode = 'none';
    touchStateRef.current.hasMoved = false;
  };

  const handleStartGroupHandleTouch = useCallback(
    (e: React.TouchEvent, fn: (cx: number, cy: number) => void) => {
      e.stopPropagation();
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      touchStateRef.current = {
        mode: 'group_transform',
        startClientPos: { x: t.clientX, y: t.clientY },
        hasMoved: false,
      };
      fn(t.clientX, t.clientY);
    },
    []
  );

  const isAnyTransformActive = Boolean(
    activeDragPlacement ||
      activeRotPlacement ||
      isRotating ||
      groupTransform ||
      (marqueeSession && marqueeSession.hasMoved) ||
      isPanning
  );

  const effectiveTechnicalOpacity =
    isDraggingActive && layers.autoDimTechnical !== false
      ? Math.min(layers.technicalOpacity ?? 0.85, 0.18)
      : (layers.technicalOpacity ?? 0.85);

  const mobileOverloads = useMemo(
    () => (safetyReport?.overloadedPlatforms || []).filter((p) => !p.isIgnored),
    [safetyReport]
  );
  const mobileBlockedCorridors = useMemo(
    () => (safetyReport?.clearanceCorridors || []).filter((c) => c.isBlocked),
    [safetyReport]
  );
  const mobileCriticalAlertCount = useMemo(() => {
    if (!safetyReport || safetySettings?.masterEnabled === false) return 0;
    return (
      mobileOverloads.length +
      (safetyReport.weightLimitExceeded ? 1 : 0) +
      (safetyReport.heightLimitExceeded ? 1 : 0) +
      safetyReport.boundaryViolations.length +
      mobileBlockedCorridors.length
    );
  }, [safetyReport, safetySettings?.masterEnabled, mobileOverloads.length, mobileBlockedCorridors.length]);
  const hasMobileBlockingAlert = Boolean(
    mobileOverloads.length > 0 || safetyReport?.hasBlockingViolation
  );

  return (
    <div
      ref={containerRef}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={releaseAllInteractions}
      onPointerDown={handleContainerPointerDown}
      onPointerMove={handleContainerPointerMove}
      onPointerUp={handleContainerPointerUp}
      onPointerCancel={handleContainerPointerUp}
      onWheel={handleWheel}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
      className="flex-1 h-full relative overflow-hidden select-none cursor-default touch-none transition-colors bg-[var(--sc-canvas)]"
      style={{
        cursor: isPanning
          ? 'grabbing'
          : isHandPanMode
          ? 'grab'
          : isRulerActive || isMarqueeMode
          ? 'crosshair'
          : 'default',
        touchAction: 'none',
      }}
    >
      {/* COMPACT MOBILE CRITICAL SAFETY ALERT (visible only when StatusBar is hidden < 768px AND warnings exist) */}
      {!isMobile && mobileCriticalAlertCount > 0 && safetyReport && (
        <div className="md:hidden absolute top-3 right-3 z-20">
          <button
            type="button"
            id="canvas-mobile-safety-alert"
            onClick={() => {
              setIsMobileSafetyOpen((v) => !v);
              triggerHaptic(10);
            }}
            aria-expanded={isMobileSafetyOpen}
            aria-label={`Критичні попередження безпеки (${mobileCriticalAlertCount})`}
            className={`h-10 px-2.5 rounded-[6px] border flex items-center gap-1.5 text-[12px] font-semibold shadow-sm cursor-pointer ${
              hasMobileBlockingAlert
                ? 'bg-[var(--sc-danger-tint)] border-[var(--sc-danger-border)] text-[var(--sc-danger-text)]'
                : 'bg-[var(--sc-warning-tint)] border-[var(--sc-warning-border)] text-[var(--sc-warning-text)]'
            }`}
          >
            {hasMobileBlockingAlert ? (
              <ShieldAlert className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span className="font-mono tabular-nums">{mobileCriticalAlertCount}</span>
          </button>

          {isMobileSafetyOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsMobileSafetyOpen(false)}
                aria-hidden="true"
              />
              <div
                id="canvas-mobile-safety-popover"
                role="dialog"
                aria-label="Стан безпеки сцени"
                className="absolute right-0 top-full mt-1.5 w-76 max-w-[calc(100vw-24px)] rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-3 z-50 space-y-2 text-[12px]"
              >
                <div className="flex items-center justify-between pb-1.5 border-b border-[var(--sc-border)]">
                  <span className="font-semibold">Попередження безпеки</span>
                  <button
                    type="button"
                    onClick={() => setIsMobileSafetyOpen(false)}
                    className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)] cursor-pointer"
                    aria-label="Закрити"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5 max-h-52 overflow-y-auto">
                  {safetyReport.weightLimitExceeded && safetyReport.maxTotalWeightKg !== null && (
                    <div className="p-2 rounded-[6px] bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] text-[11px] font-semibold">
                      Перевищено вагу сцени: {safetyReport.totalStageWeightKg} / {safetyReport.maxTotalWeightKg} кг
                    </div>
                  )}
                  {safetyReport.heightLimitExceeded && safetyReport.maxHeightZ !== null && (
                    <div className="p-2 rounded-[6px] bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] text-[11px] font-semibold">
                      Перевищено висоту Z: {safetyReport.maxStageElevationZ} / {safetyReport.maxHeightZ} м
                    </div>
                  )}
                  {mobileOverloads.map((plat) => (
                    <div
                      key={plat.platformInstanceId}
                      className="p-2 rounded-[6px] bg-[var(--sc-danger-tint)] flex items-center justify-between gap-2 text-[11px]"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelect(plat.platformInstanceId, false);
                          setIsMobileSafetyOpen(false);
                        }}
                        className="text-left flex-1 min-w-0 font-semibold text-[var(--sc-danger-text)] cursor-pointer"
                      >
                        <div className="truncate">Перегруз: {plat.platformName}</div>
                        <div className="font-mono tabular-nums text-[var(--sc-text-muted)]">
                          {plat.currentLoadKg} / {plat.maxLoadKg} кг
                        </div>
                      </button>
                      {onIgnorePlatformOverload && (
                        <button
                          type="button"
                          onClick={() => onIgnorePlatformOverload(plat.platformInstanceId)}
                          className="h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[10px] font-medium cursor-pointer shrink-0"
                        >
                          Ігнор
                        </button>
                      )}
                    </div>
                  ))}
                  {mobileBlockedCorridors.map((corridor) => (
                    <div
                      key={corridor.id}
                      className="p-2 rounded-[6px] bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] text-[11px]"
                    >
                      <div className="font-semibold">Вузький прохід: {corridor.label}</div>
                      <div className="font-mono tabular-nums text-[var(--sc-text-muted)]">
                        {corridor.actualMinWidthMeters.toFixed(2)} м (мін. {corridor.requiredWidthMeters.toFixed(2)} м)
                      </div>
                    </div>
                  ))}
                  {safetyReport.boundaryViolations.slice(0, 3).map((bv) => (
                    <button
                      key={bv.instanceId}
                      type="button"
                      onClick={() => {
                        onSelect(bv.instanceId, false);
                        setIsMobileSafetyOpen(false);
                      }}
                      className="w-full text-left p-2 rounded-[6px] bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] text-[11px] font-semibold cursor-pointer"
                    >
                      За межами: {bv.itemName} (+{bv.overflowMeters} м)
                    </button>
                  ))}
                </div>

                {onOpenResizeModal && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsMobileSafetyOpen(false);
                      onOpenResizeModal();
                    }}
                    className="w-full h-9 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] font-medium text-[12px] cursor-pointer"
                  >
                    Налаштувати ліміти сцени…
                  </button>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* FLOATING TOP-LEFT ZOOM STRIP (Mobile < 768px only; Tablet/Desktop uses StatusBar) */}
      <div
        id="canvas-top-zoom-pill"
        className="max-[767px]:hidden min-[1024px]:hidden absolute top-3 left-3 z-20 flex items-center gap-0.5 p-1 border rounded-[6px] shadow-xs text-xs max-w-[calc(100%-24px)] overflow-x-auto no-scrollbar bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text)]"
      >
        <button
          type="button"
          id="canvas-btn-zoom-out"
          onClick={() => {
            setScale((prev) => Math.max(16, Number((prev / 1.15).toFixed(1))));
            triggerHaptic(6);
          }}
          className="hidden min-[768px]:flex w-8 h-8 rounded-[4px] flex items-center justify-center transition-colors cursor-pointer active:scale-95 text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)]"
          title="Зменшити масштаб (-)"
          aria-label="Зменшити масштаб"
        >
          <ZoomOut className="w-4 h-4" />
        </button>

        <button
          type="button"
          id="canvas-btn-zoom-reset"
          onClick={() => {
            setScale((prev) => (Math.abs(prev - 42) < 1 ? 28 : 42));
            triggerHaptic(8);
          }}
          className="hidden min-[768px]:flex h-11 min-[768px]:h-8 px-3 min-[768px]:px-2.5 rounded-[4px] items-center font-medium transition-colors cursor-pointer font-mono tabular-nums hover:bg-[var(--sc-elevated)] text-[var(--sc-text)]"
          title="Масштаб 100% (клік для перемикання)"
        >
          <span className="text-xs font-semibold">{Math.round((scale / 42) * 100)}%</span>
        </button>

        <button
          type="button"
          id="canvas-btn-zoom-in"
          onClick={() => {
            setScale((prev) => Math.min(90, Number((prev * 1.15).toFixed(1))));
            triggerHaptic(6);
          }}
          className="hidden min-[768px]:flex w-8 h-8 rounded-[4px] flex items-center justify-center transition-colors cursor-pointer active:scale-95 text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)]"
          title="Збільшити масштаб (+)"
          aria-label="Збільшити масштаб"
        >
          <ZoomIn className="w-4 h-4" />
        </button>

        <div className="hidden min-[768px]:block w-px h-4 mx-0.5 bg-[var(--sc-border)]" />

        <button
          type="button"
          id="canvas-btn-fit-screen"
          onClick={() => {
            handleFitToScreen();
            triggerHaptic(12);
          }}
          className="!w-11 !h-11 min-[768px]:!w-8 min-[768px]:!h-8 w-8 h-8 rounded-[4px] flex items-center justify-center transition-colors cursor-pointer active:scale-95 text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)]"
          title="Вписати планшет сцени у вікно"
          aria-label="Вписати у вікно"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* CONTEXTUAL SELECTION BAR */}
      {!isAnyTransformActive &&
        (!isMobile || activeSelectedPlacements.length > 1) &&
        (hasActiveSelection ? (
          <div
            id="canvas-selection-action-bar"
            className={`absolute left-1/2 -translate-x-1/2 z-25 flex items-center gap-1 p-1 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] transition-all duration-150 select-none max-w-[calc(100%-20px)] sm:max-w-[92vw] ${
              selectionBarDock === 'top'
                ? 'top-14 min-[1024px]:top-3.5'
                : 'bottom-[calc(env(safe-area-inset-bottom,0px)+12px)] sm:bottom-4'
            }`}
          >
            <div className="flex items-center gap-1.5 px-2 py-1 min-w-0 shrink-0">
              {isAllSelectedLocked ? (
                <Lock className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />
              ) : activeSelectedPlacements[0]?.isMaster ? (
                <Shield className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />
              ) : isLightingSelected ? (
                <Lightbulb className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />
              ) : null}
              <span className="font-semibold text-[12px] truncate max-w-[96px] sm:max-w-[150px]">
                {activeSelectedPlacements.length > 1
                  ? `Вибрано: ${activeSelectedPlacements.length}`
                  : activeSelectedPlacements[0]?.name ||
                    catalogMap.get(activeSelectedPlacements[0]?.elementId)?.name ||
                    'Декорація'}
              </span>
            </div>

            <div className="w-px h-5 shrink-0 bg-[var(--sc-border)]" />

            {selectedCollidingPlacementId && onSeparateCollision && (
              <button
                type="button"
                id="selection-bar-btn-separate"
                disabled={!canExecuteCommand('edit.separateCollision', commandAvailabilityCtx)}
                onClick={() => {
                  onSeparateCollision(selectedCollidingPlacementId);
                  triggerHaptic(15);
                }}
                className="h-8 px-2.5 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
                title={
                  isAllSelectedLocked
                    ? 'Спочатку розблокуйте обʼєкт (L), щоб розвести колізію'
                    : COMMAND_REGISTRY['edit.separateCollision'].description
                }
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                <span>Розвести</span>
              </button>
            )}

            {onRotateSelected && (
              <button
                type="button"
                id="selection-bar-btn-rotate"
                disabled={!canExecuteCommand('edit.rotate90', commandAvailabilityCtx)}
                onClick={() => {
                  onRotateSelected(90);
                  triggerHaptic(10);
                }}
                className="h-8 px-2 rounded-[6px] flex items-center justify-center gap-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed"
                title={getCommandTooltip('edit.rotate90')}
                aria-label="Повернути на 90 градусів"
              >
                <RotateCw className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />
                <span className="hidden sm:inline">+90°</span>
              </button>
            )}

            <button
              type="button"
              id="selection-bar-btn-duplicate"
              onClick={handleDuplicateCurrentSelection}
              className="h-8 px-2 rounded-[6px] flex items-center justify-center gap-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]"
              title={getCommandTooltip('edit.duplicate')}
              aria-label="Дублювати"
            >
              <Copy className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
              <span className="hidden md:inline">Дублювати</span>
            </button>

            {onToggleLockSelected && (
              <button
                type="button"
                id="selection-bar-btn-lock"
                onClick={() => {
                  onToggleLockSelected();
                  triggerHaptic(10);
                }}
                className={`h-8 px-2 rounded-[6px] flex items-center justify-center gap-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  isAllSelectedLocked
                    ? 'bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)]'
                    : 'text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
                }`}
                title={getCommandTooltip('edit.toggleLock')}
                aria-label={isAllSelectedLocked ? 'Розблокувати' : 'Зафіксувати'}
              >
                {isAllSelectedLocked ? (
                  <Unlock className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="hidden lg:inline">
                  {isAllSelectedLocked ? 'Розблок.' : 'Фіксація'}
                </span>
              </button>
            )}

            {/* Single Selection: Z-Order Menu */}
            {activeSelectedPlacements.length === 1 && onStepZOrder && (
              <div className="relative">
                <button
                  type="button"
                  id="selection-bar-btn-zorder"
                  onClick={() => {
                    setIsZOrderMenuOpen((prev) => !prev);
                    setIsAlignMenuOpen(false);
                    setIsBatchMenuOpen(false);
                    setIsLightingMenuOpen(false);
                  }}
                  className={`h-8 px-2 rounded-[6px] flex items-center justify-center gap-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isZOrderMenuOpen
                      ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)]'
                      : 'text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
                  }`}
                  title="Порядок перекриття (Z-порядок: [ / ])"
                  aria-label="Z-порядок"
                  aria-expanded={isZOrderMenuOpen}
                >
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">Шар</span>
                </button>

                {isZOrderMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsZOrderMenuOpen(false)} />
                    <div
                      className={`absolute left-1/2 -translate-x-1/2 z-50 w-56 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-1.5 text-[12px] space-y-0.5 ${
                        selectionBarDock === 'top' ? 'top-full mt-2' : 'bottom-full mb-2'
                      }`}
                    >
                      <div className="px-2 py-1 text-[11px] font-semibold text-[var(--sc-text-muted)] border-b border-[var(--sc-border)] mb-1">
                        Z-порядок перекриття
                      </div>
                      {(
                        [
                          { cmdId: 'edit.zOrderFront', dir: 'front', enabled: singleZOrderCapabilities.canUp },
                          { cmdId: 'edit.zOrderUp', dir: 'up', enabled: singleZOrderCapabilities.canUp },
                          { cmdId: 'edit.zOrderDown', dir: 'down', enabled: singleZOrderCapabilities.canDown },
                          { cmdId: 'edit.zOrderBack', dir: 'back', enabled: singleZOrderCapabilities.canDown },
                        ] as const
                      ).map(({ cmdId, dir, enabled }) => {
                        const cmd = COMMAND_REGISTRY[cmdId];
                        const Icon = cmd.icon;
                        return (
                          <button
                            key={cmdId}
                            type="button"
                            disabled={!enabled}
                            onClick={() => {
                              onStepZOrder(dir, activeSelectedPlacements[0]?.instanceId);
                              setIsZOrderMenuOpen(false);
                              triggerHaptic(8);
                            }}
                            className="w-full h-8 px-2 rounded-[4px] flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed"
                          >
                            <span className="flex items-center gap-2">
                              <Icon className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
                              <span className="font-medium truncate">{cmd.shortLabel || cmd.label}</span>
                            </span>
                            {cmd.shortcut && (
                              <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">{cmd.shortcut}</kbd>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* 2+ Objects: Align & Distribute Menu */}
            {activeSelectedPlacements.length >= 2 && onAlignSelected && (
              <div className="relative">
                <button
                  type="button"
                  id="selection-bar-btn-align"
                  disabled={!canExecuteCommand('edit.alignGroup', commandAvailabilityCtx)}
                  onClick={() => {
                    setIsAlignMenuOpen((prev) => !prev);
                    setIsZOrderMenuOpen(false);
                    setIsBatchMenuOpen(false);
                    setIsLightingMenuOpen(false);
                    triggerHaptic(10);
                  }}
                  className={`h-8 px-2.5 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] font-medium transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed ${
                    isAlignMenuOpen
                      ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] font-semibold'
                      : 'text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
                  }`}
                  title="Групове вирівнювання та розподіл"
                  aria-label="Вирівнювання"
                  aria-expanded={isAlignMenuOpen}
                >
                  <AlignCenterHorizontal className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
                  <span className="hidden sm:inline">Вирівняти</span>
                </button>

                {isAlignMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsAlignMenuOpen(false)} />
                    <div
                      className={`absolute left-1/2 -translate-x-1/2 z-50 p-2.5 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] w-72 max-w-[92vw] select-none ${
                        selectionBarDock === 'top' ? 'top-full mt-2' : 'bottom-full mb-2'
                      }`}
                    >
                      <div className="flex items-center justify-between pb-2 border-b border-[var(--sc-border)]">
                        <span className="text-[12px] font-semibold">
                          Вирівнювання ({activeSelectedPlacements.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setIsAlignMenuOpen(false)}
                          className="w-6 h-6 flex items-center justify-center rounded-[4px] hover:bg-[var(--sc-elevated)] cursor-pointer text-[var(--sc-text-muted)]"
                          aria-label="Закрити"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 pt-2">
                        {(
                          [
                            { cmdId: 'edit.alignLeft', align: 'left' },
                            { cmdId: 'edit.alignCenterH', align: 'center-h' },
                            { cmdId: 'edit.alignRight', align: 'right' },
                            { cmdId: 'edit.alignTop', align: 'top' },
                            { cmdId: 'edit.alignCenterV', align: 'center-v' },
                            { cmdId: 'edit.alignBottom', align: 'bottom' },
                          ] as const
                        ).map(({ cmdId, align }) => {
                          const cmd = COMMAND_REGISTRY[cmdId];
                          const Icon = cmd.icon;
                          return (
                            <button
                              key={cmdId}
                              type="button"
                              onClick={() => {
                                onAlignSelected(align);
                                setIsAlignMenuOpen(false);
                              }}
                              className="h-12 rounded-[6px] flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors cursor-pointer bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text)]"
                              title={cmd.description}
                            >
                              <Icon className="w-4 h-4 text-[var(--sc-accent-text)]" />
                              <span>{cmd.shortLabel}</span>
                            </button>
                          );
                        })}
                      </div>

                      {activeSelectedPlacements.length >= 3 && onDistributeSelected && (
                        <div className="pt-2 mt-2 border-t border-[var(--sc-border)]">
                          <div className="text-[11px] font-medium text-[var(--sc-text-muted)] mb-1.5">
                            Рівномірний розподіл (3+)
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {(
                              [
                                { cmdId: 'edit.distributeH', dist: 'horizontal' },
                                { cmdId: 'edit.distributeV', dist: 'vertical' },
                              ] as const
                            ).map(({ cmdId, dist }) => {
                              const cmd = COMMAND_REGISTRY[cmdId];
                              const Icon = cmd.icon;
                              return (
                                <button
                                  key={cmdId}
                                  type="button"
                                  onClick={() => {
                                    onDistributeSelected(dist);
                                    setIsAlignMenuOpen(false);
                                  }}
                                  className="h-9 rounded-[6px] flex items-center justify-center gap-1.5 text-[11px] font-semibold transition-colors cursor-pointer bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text)]"
                                  title={cmd.description}
                                >
                                  <Icon className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
                                  <span>{cmd.shortLabel}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {/* 2+ Objects: Batch Properties Popover */}
            {activeSelectedPlacements.length >= 2 && onUpdateSceneryBatch && (
              <div className="relative">
                <button
                  type="button"
                  id="selection-bar-btn-batch"
                  disabled={!canExecuteCommand('edit.batchColor', commandAvailabilityCtx)}
                  onClick={() => {
                    setIsBatchMenuOpen((prev) => !prev);
                    setIsAlignMenuOpen(false);
                    setIsZOrderMenuOpen(false);
                    setIsLightingMenuOpen(false);
                  }}
                  className={`h-8 px-2 rounded-[6px] flex items-center justify-center gap-1 text-[12px] font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-35 disabled:cursor-not-allowed ${
                    isBatchMenuOpen
                      ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)]'
                      : 'text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
                  }`}
                  title={COMMAND_REGISTRY['edit.batchColor'].description}
                  aria-label="Пакетні властивості"
                  aria-expanded={isBatchMenuOpen}
                >
                  <Palette className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden lg:inline">Пакетно</span>
                </button>

                {isBatchMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsBatchMenuOpen(false)} />
                    <div
                      className={`absolute left-1/2 -translate-x-1/2 z-50 w-64 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-2.5 text-[12px] space-y-2.5 ${
                        selectionBarDock === 'top' ? 'top-full mt-2' : 'bottom-full mb-2'
                      }`}
                    >
                      <div className="text-[11px] font-semibold text-[var(--sc-text-muted)] border-b border-[var(--sc-border)] pb-1.5">
                        Пакетні властивості ({activeSelectedPlacements.length})
                      </div>
                      <div>
                        <div className="text-[11px] text-[var(--sc-text-muted)] mb-1">Колір заливки</div>
                        <div className="grid grid-cols-6 gap-1.5">
                          {STAGE_QUICK_PALETTE.slice(0, 6).map((c) => (
                            <button
                              key={c.hex}
                              type="button"
                              onClick={() => {
                                const updates: Record<string, Partial<StagePlacement>> = {};
                                activeSelectedPlacements.forEach((p) => {
                                  if (!(p.isLocked || p.lock || p.locked)) {
                                    updates[p.instanceId] = { customColor: c.hex };
                                  }
                                });
                                onUpdateSceneryBatch(updates, true);
                                setIsBatchMenuOpen(false);
                                triggerHaptic(10);
                              }}
                              className="w-7 h-7 rounded-[4px] border border-[var(--sc-border)] cursor-pointer hover:scale-105 transition-transform"
                              style={{ backgroundColor: c.hex }}
                              title={c.name}
                            />
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-[var(--sc-text-muted)] mb-1">Прозорість групи</div>
                        <div className="grid grid-cols-3 gap-1">
                          {[0.35, 0.7, 1].map((op) => (
                            <button
                              key={op}
                              type="button"
                              onClick={() => {
                                const updates: Record<string, Partial<StagePlacement>> = {};
                                activeSelectedPlacements.forEach((p) => {
                                  if (!(p.isLocked || p.lock || p.locked)) {
                                    updates[p.instanceId] = { opacity: op };
                                  }
                                });
                                onUpdateSceneryBatch(updates, true);
                                setIsBatchMenuOpen(false);
                                triggerHaptic(8);
                              }}
                              className="h-7 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-mono tabular-nums cursor-pointer"
                            >
                              {Math.round(op * 100)}%
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            )}

            {/* Lighting Fixture Specialized Controls */}
            {isLightingSelected && (
              <div className="relative">
                <button
                  type="button"
                  id="selection-bar-btn-lighting"
                  onClick={() => {
                    setIsLightingMenuOpen((prev) => !prev);
                    setIsAlignMenuOpen(false);
                    setIsZOrderMenuOpen(false);
                    setIsBatchMenuOpen(false);
                  }}
                  className={`h-8 px-2.5 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    isLightingMenuOpen
                      ? 'bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)]'
                      : 'bg-[var(--sc-elevated)] text-[var(--sc-warning-text)] hover:bg-[var(--sc-surface-hover)]'
                  }`}
                  title="Операції зі світловим променем (Alt+[ / Alt+])"
                  aria-expanded={isLightingMenuOpen}
                >
                  <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                  <span>Промінь</span>
                </button>

                {isLightingMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setIsLightingMenuOpen(false)} />
                    <div
                      className={`absolute left-1/2 -translate-x-1/2 z-50 w-64 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-2.5 text-[12px] space-y-2 ${
                        selectionBarDock === 'top' ? 'top-full mt-2' : 'bottom-full mb-2'
                      }`}
                    >
                      <div className="flex items-center justify-between border-b border-[var(--sc-border)] pb-1.5">
                        <span className="text-[11px] font-semibold text-[var(--sc-text-muted)]">
                          Керування променем
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-[var(--sc-warning-text)]">
                          {selectedLightingPlacements.length === 1
                            ? `R ${(
                                selectedLightingPlacements[0].lightRadius ??
                                catalogMap.get(selectedLightingPlacements[0].elementId)?.defaultLightRadius ??
                                Math.max(
                                  catalogMap.get(selectedLightingPlacements[0].elementId)?.width || 1,
                                  catalogMap.get(selectedLightingPlacements[0].elementId)?.depth || 1
                                ) / 2
                              ).toFixed(1)} м`
                            : `${selectedLightingPlacements.length} прил.`}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={!canExecuteCommand('lighting.narrowBeam', commandAvailabilityCtx)}
                          onClick={() => {
                            onAdjustLightingBeam?.({ radiusDelta: -0.5 });
                            triggerHaptic(8);
                          }}
                          className="h-8 px-2 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] flex items-center justify-between text-[11px] font-medium cursor-pointer disabled:opacity-35"
                          title={getCommandTooltip('lighting.narrowBeam')}
                        >
                          <span>-0.5 м R</span>
                          <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">Alt+[</kbd>
                        </button>
                        <button
                          type="button"
                          disabled={!canExecuteCommand('lighting.widenBeam', commandAvailabilityCtx)}
                          onClick={() => {
                            onAdjustLightingBeam?.({ radiusDelta: 0.5 });
                            triggerHaptic(8);
                          }}
                          className="h-8 px-2 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] flex items-center justify-between text-[11px] font-medium cursor-pointer disabled:opacity-35"
                          title={getCommandTooltip('lighting.widenBeam')}
                        >
                          <span>+0.5 м R</span>
                          <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">Alt+]</kbd>
                        </button>
                        <button
                          type="button"
                          disabled={!canExecuteCommand('lighting.shortenThrow', commandAvailabilityCtx)}
                          onClick={() => {
                            onAdjustLightingBeam?.({ offsetDelta: -0.5 });
                            triggerHaptic(8);
                          }}
                          className="h-8 px-2 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium cursor-pointer disabled:opacity-35"
                        >
                          Ближче -0.5м
                        </button>
                        <button
                          type="button"
                          disabled={!canExecuteCommand('lighting.extendThrow', commandAvailabilityCtx)}
                          onClick={() => {
                            onAdjustLightingBeam?.({ offsetDelta: 0.5 });
                            triggerHaptic(8);
                          }}
                          className="h-8 px-2 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium cursor-pointer disabled:opacity-35"
                        >
                          Далі +0.5м
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          type="button"
                          disabled={!canExecuteCommand('lighting.focusCenter', commandAvailabilityCtx)}
                          onClick={() => {
                            onAdjustLightingBeam?.({ focusCenter: true });
                            setIsLightingMenuOpen(false);
                            triggerHaptic(10);
                          }}
                          className="h-8 px-2 rounded-[4px] border border-[var(--sc-border)] hover:bg-[var(--sc-elevated)] flex items-center justify-center gap-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-35"
                        >
                          <Compass className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
                          <span>На центр</span>
                        </button>
                        <button
                          type="button"
                          disabled={!canExecuteCommand('lighting.resetPreset', commandAvailabilityCtx)}
                          onClick={() => {
                            onAdjustLightingBeam?.({ reset: true });
                            setIsLightingMenuOpen(false);
                            triggerHaptic(10);
                          }}
                          className="h-8 px-2 rounded-[4px] border border-[var(--sc-border)] hover:bg-[var(--sc-elevated)] flex items-center justify-center gap-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-35"
                        >
                          <RotateCw className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
                          <span>Скинути</span>
                        </button>
                      </div>

                      {onChangeLayers && (
                        <button
                          type="button"
                          onClick={() => {
                            const nextVal = layers.lightingRadius === false;
                            onChangeLayers(
                              nextVal ? { lighting: true, lightingRadius: true } : { lightingRadius: false }
                            );
                            triggerHaptic(8);
                          }}
                          className="w-full h-8 px-2 rounded-[4px] border border-[var(--sc-border)] hover:bg-[var(--sc-elevated)] flex items-center justify-between text-[11px] font-medium cursor-pointer"
                        >
                          <span className="flex items-center gap-1.5">
                            <CircleDot className="w-3.5 h-3.5 text-[var(--sc-warning-text)]" />
                            <span>Кола радіусів (7)</span>
                          </span>
                          <span className="text-[10px] font-mono text-[var(--sc-accent-text)]">
                            {layers.lightingRadius !== false ? 'УВІМК' : 'ВИМК'}
                          </span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            {onOpenProperties && (
              <button
                type="button"
                id="selection-bar-btn-properties"
                onClick={() => {
                  onOpenProperties();
                  triggerHaptic(10);
                }}
                className={`h-8 px-2.5 rounded-[6px] flex items-center justify-center gap-1.5 text-[12px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isInspectorOpen
                    ? 'bg-[var(--sc-accent-solid)] text-white'
                    : 'bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text)]'
                }`}
                title={getCommandTooltip('edit.openProperties', 'Відкрити параметри обʼєкта')}
                aria-label="Параметри"
              >
                <Sliders className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Параметри</span>
              </button>
            )}

            {(onDeleteSelected || onDeleteScenery) && (
              <button
                type="button"
                id="selection-bar-btn-delete"
                disabled={!canExecuteCommand('edit.delete', commandAvailabilityCtx)}
                onClick={() => {
                  if (activeSelectedPlacements.length > 1 && onDeleteSelected) {
                    onDeleteSelected();
                  } else if (activeSelectedPlacements[0] && onDeleteScenery) {
                    onDeleteScenery(activeSelectedPlacements[0].instanceId);
                  }
                  triggerHaptic(15);
                }}
                className="h-8 w-8 rounded-[6px] flex items-center justify-center text-[var(--sc-danger-text)] hover:bg-[var(--sc-danger-tint)] transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                title={
                  isAllSelectedLocked
                    ? 'Спочатку розблокуйте обʼєкт (L), щоб видалити'
                    : getCommandTooltip('edit.delete')
                }
                aria-label="Видалити"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        ) : (
          <>
            {/* MOBILE / TABLET IDLE CANVAS DOCK */}
            <div
              id="stage-canvas-hud-toolbar"
              className="hidden"
            >
              <button
                type="button"
                id="canvas-dock-btn-select"
                onClick={() => {
                  setIsPanning(false);
                  setIsRulerActive(false);
                  onToolModeChange?.('select');
                  triggerHaptic(8);
                }}
                className={`min-h-[44px] px-2 sm:px-3 rounded-[6px] flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 ${
                  !isHandPanMode && !isRulerActive && !isMarqueeMode
                    ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] font-semibold'
                    : 'text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)]'
                }`}
                title={getCommandTooltip('tool.select')}
              >
                <MousePointer className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Вибір</span>
              </button>

              <button
                type="button"
                id="canvas-dock-btn-marquee"
                onClick={() => {
                  setIsPanning(false);
                  setIsRulerActive(false);
                  onToolModeChange?.(isMarqueeMode ? 'select' : 'marquee');
                  triggerHaptic(8);
                }}
                className={`min-h-[44px] px-2 sm:px-3 rounded-[6px] flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 ${
                  isMarqueeMode
                    ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] font-semibold'
                    : 'text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)]'
                }`}
                title={getCommandTooltip('tool.marquee')}
              >
                <BoxSelect className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Рамка</span>
              </button>

              <button
                type="button"
                id="canvas-dock-btn-move"
                onClick={() => {
                  setIsRulerActive(false);
                  onToolModeChange?.('pan');
                  triggerHaptic(8);
                }}
                className={`min-h-[44px] px-2 sm:px-3 rounded-[6px] flex items-center gap-1 sm:gap-1.5 transition-colors cursor-pointer font-medium whitespace-nowrap shrink-0 ${
                  isHandPanMode
                    ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] font-semibold'
                    : 'text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)]'
                }`}
                title={getCommandTooltip('tool.pan')}
              >
                <Hand className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span>Рука</span>
              </button>

              {(onToggleQuickAdd || onOpenCatalog) && (
                <button
                  type="button"
                  id="canvas-dock-btn-add"
                  onClick={() => {
                    if (onToggleQuickAdd) onToggleQuickAdd();
                    else onOpenCatalog?.();
                    triggerHaptic(10);
                  }}
                  className="min-h-[44px] px-2.5 sm:px-3.5 rounded-[6px] flex items-center gap-1 sm:gap-1.5 transition-opacity cursor-pointer font-semibold whitespace-nowrap shrink-0 bg-[var(--sc-accent-solid)] hover:opacity-90 text-white"
                  title={getCommandTooltip('tool.add')}
                >
                  <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span>Додати</span>
                </button>
              )}

              {collidingIds.size > 0 && onSeparateCollision && (
                <button
                  type="button"
                  id="canvas-hud-btn-collision-mobile"
                  onClick={() => {
                    const targetId =
                      selectedId && collidingIds.has(selectedId)
                        ? selectedId
                        : Array.from(collidingIds)[0];
                    if (targetId) {
                      onSeparateCollision(targetId);
                      triggerHaptic(15);
                    }
                  }}
                  className="min-h-[44px] px-2 sm:px-3.5 rounded-[6px] flex items-center gap-1 sm:gap-1.5 bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] font-semibold text-[11px] sm:text-xs transition-opacity cursor-pointer ml-0.5 whitespace-nowrap shrink-0"
                  title={getCommandTooltip('edit.separateCollision')}
                >
                  <AlertTriangle className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>Розвести</span>
                </button>
              )}
            </div>

            {/* DESKTOP STANDALONE COLLISION TRIGGER */}
            {collidingIds.size > 0 && onSeparateCollision && (
              <button
                type="button"
                id="canvas-hud-btn-collision"
                onClick={() => {
                  const targetId =
                    selectedId && collidingIds.has(selectedId)
                      ? selectedId
                      : Array.from(collidingIds)[0];
                  if (targetId) {
                    onSeparateCollision(targetId);
                    triggerHaptic(15);
                  }
                }}
                className="hidden lg:flex absolute bottom-4 left-1/2 -translate-x-1/2 z-20 h-9 px-3 rounded-[6px] border border-[var(--sc-danger-border)] bg-[var(--sc-surface)] text-[var(--sc-danger-text)] hover:bg-[var(--sc-danger-tint)] items-center gap-2 font-semibold text-xs shadow-sm transition-colors cursor-pointer whitespace-nowrap"
                title={getCommandTooltip('edit.separateCollision')}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Розвести колізію</span>
              </button>
            )}
          </>
        ))}

      {/* Ruler distance readout badge */}
      {isRulerActive && rulerPoints.start && rulerPoints.current && (
        <div className="absolute bottom-4 left-4 z-20 bg-[var(--sc-warning-tint)] border border-[var(--sc-warning-border)] text-[var(--sc-warning-text)] font-semibold px-3 py-1.5 rounded-[6px] shadow-md text-xs font-mono tabular-nums">
          Відстань: {rulerDistanceMeters.toFixed(2)} м
        </div>
      )}

      {/* MAIN SVG CANVAS */}
      <svg
        width="100%"
        height="100%"
        className="w-full h-full"
        data-stage-touch-surface
        onDoubleClick={() => {
          // Touch double-taps are handled in handleTouchStart (zoom to point); the browser also
          // synthesizes a dblclick afterwards, which must not immediately undo the zoom.
          if (Date.now() - lastTouchStartAtRef.current < 800) return;
          handleFitToScreen();
          triggerHaptic(14);
        }}
        onContextMenu={(e) => {
          const targetEl = e.target as HTMLElement | null;
          if (targetEl?.closest?.('[data-placement-id]')) return;
          e.preventDefault();
          setContextMenuTarget({ kind: 'canvas', screenX: e.clientX, screenY: e.clientY });
          triggerHaptic(10);
        }}
        onClick={(e) => handleRulerCanvasClick(e.clientX, e.clientY)}
      >
        <ScenerySymbolsDefs />

        <g
          transform={`translate(${
            (containerRef.current?.clientWidth || containerSize.width || 800) / 2 + pan.x
          }, ${
            (containerRef.current?.clientHeight || containerSize.height || 600) / 2 + pan.y
          })`}
        >
          <StageBlueprintSvg
            dimensions={dimensions}
            scale={scale}
            isLight={isLight}
            effectiveTechnicalOpacity={effectiveTechnicalOpacity}
            isRulerActive={isRulerActive}
            planUnderlay={planUnderlay}
            toSvgX={toSvgX}
            toSvgY={toSvgY}
          >
            <StageDiffOverlaySvg
              sceneDiff={sceneDiff}
              highlightedDiff={highlightedDiff}
              layers={layers}
              catalogMap={catalogMap}
              scale={scale}
              toSvgX={toSvgX}
              toSvgY={toSvgY}
            />
          </StageBlueprintSvg>

          <StageSceneryLayerSvg
            sortedSceneryPlacements={sortedSceneryPlacements}
            catalogMap={catalogMap}
            layers={layers}
            selectedId={selectedId}
            selectedIds={selectedIds}
            hoveredId={hoveredId}
            collidingIds={collidingIds}
            sceneDiff={sceneDiff}
            highlightedDiff={highlightedDiff}
            safetyReport={safetyReport}
            draggingTargetId={draggingTarget?.id}
            isDraggingActive={isDraggingActive}
            isRotating={isRotating}
            isHandPanMode={isHandPanMode}
            profile={profile}
            theme={theme}
            isLight={isLight}
            scale={scale}
            toSvgX={toSvgX}
            toSvgY={toSvgY}
            onHoverChange={handleHoverChange}
            onPlacementDoubleClick={handlePlacementDoubleClick}
            onPlacementMouseDown={handlePlacementMouseDown}
            onPlacementContextMenu={handlePlacementContextMenu}
            onUnlockClick={handleUnlockBadgeClick}
          />

          <LightingOverlaySvg
            sortedSceneryPlacements={sortedSceneryPlacements}
            sceneryPlacements={sceneryPlacements}
            catalogMap={catalogMap}
            layers={layers}
            selectedId={selectedId}
            selectedIds={selectedIds}
            hoveredId={hoveredId}
            lightingAnalysis={lightingAnalysis}
            lightingRadiusAnalysis={lightingRadiusAnalysis}
            mergedLightingPropIntersections={mergedLightingPropIntersections}
            sceneDiff={sceneDiff}
            highlightedDiff={highlightedDiff}
            draggingTargetId={draggingTarget?.id}
            isDraggingActive={isDraggingActive}
            isRotating={isRotating}
            isHandPanMode={isHandPanMode}
            profile={profile}
            isLight={isLight}
            scale={scale}
            toSvgX={toSvgX}
            toSvgY={toSvgY}
            onHoverChange={handleHoverChange}
            onPlacementDoubleClick={handlePlacementDoubleClick}
            onPlacementMouseDown={handlePlacementMouseDown}
            onPlacementContextMenu={handlePlacementContextMenu}
            onUnlockClick={handleUnlockBadgeClick}
          />

          {actors && actors.length > 0 && actorsRoster && layers.actors !== false && (
            <>
              {layers.blockingArrows !== false && (
                <StageActorPathsSvg
                  actors={actors}
                  prevActors={prevActors}
                  roster={actorsRoster}
                  selectedActorId={selectedActorId ?? null}
                  interactive={!isHandPanMode}
                  toSvgX={toSvgX}
                  toSvgY={toSvgY}
                  toMeters={clientToMeters}
                  onChangePath={(id, wp) => onChangeActorPath?.(id, wp)}
                />
              )}
              <StageActorsSvg
                actors={actors}
                roster={actorsRoster}
                selected={selectedActorId ?? ''}
                interactive={!isHandPanMode}
                toSvgX={toSvgX}
                toSvgY={toSvgY}
                toMeters={clientToMeters}
                onMove={(id, point) => onMoveActor?.(id, point)}
                onSelect={(id) => onSelectActor?.(id)}
              />
            </>
          )}

          <SelectionGizmoSvg
            multiSelectionBounds={multiSelectionBounds}
            groupTransform={groupTransform}
            selectedPlacement={selectedPlacement}
            catalogMap={catalogMap}
            isRotating={isRotating}
            isRulerActive={isRulerActive}
            rulerPoints={rulerPoints}
            marqueeSession={marqueeSession}
            isLight={isLight}
            scale={scale}
            toSvgX={toSvgX}
            toSvgY={toSvgY}
            onStartGroupResize={startGroupResize}
            onStartGroupRotate={startGroupRotate}
            onStartHandleTouch={handleStartGroupHandleTouch}
            onStartSingleRotationMouse={(e) => {
              e.stopPropagation();
              onInteractionStart?.();
              setIsRotating(true);
            }}
            onStartSingleRotationTouch={(e) => {
              e.stopPropagation();
              onInteractionStart?.();
              setIsRotating(true);
            }}
            onClickSingleRotationStep={(e, currentAngle) => {
              e.stopPropagation();
              if (selectedPlacement) {
                const nextRot = (currentAngle + 90) % 360;
                onUpdateScenery(selectedPlacement.instanceId, { rotation: nextRot }, true);
                triggerHaptic(12);
              }
            }}
          />

          <SmartGuidesOverlaySvg
            safetyReport={safetyReport}
            smartGuides={smartGuides}
            adjacentDistanceGuides={adjacentDistanceGuides}
            isDraggingActive={isDraggingActive}
            activeDragPlacement={activeDragPlacement}
            activeTouchTargetId={touchStateRef.current.targetId}
            draggingTargetId={draggingTarget?.id}
            sceneryPlacements={sceneryPlacements}
            catalogMap={catalogMap}
            isLight={isLight}
            scale={scale}
            toSvgX={toSvgX}
            toSvgY={toSvgY}
          />
        </g>
      </svg>

      {/* FLOATING LIVE COORDINATE HUD DURING DRAG */}
      {activeDragPlacement && (
        <div className="absolute bottom-3.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-25 flex items-center gap-2.5 px-3.5 py-2 rounded-[8px] shadow-[0_8px_24px_rgba(0,0,0,0.22)] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] text-xs animate-in fade-in duration-100 select-none max-w-[calc(100%-20px)] overflow-x-auto no-scrollbar whitespace-nowrap">
          <Move className="w-3.5 h-3.5 shrink-0 text-[var(--sc-accent-text)]" />
          <span className="font-semibold truncate max-w-[120px] sm:max-w-[180px]">
            {activeDragPlacement.name}
          </span>
          <span className="font-mono text-[11px] tabular-nums text-[var(--sc-text-muted)]">
            X {activeDragPlacement.x > 0 ? `+${activeDragPlacement.x.toFixed(2)}` : activeDragPlacement.x.toFixed(2)}м · Y {activeDragPlacement.y.toFixed(2)}м
          </span>
          {smartGuides.length > 0 && (
            <>
              <span className="text-[var(--sc-border)]">|</span>
              <span className="font-medium flex items-center gap-1 text-[var(--sc-warning-text)]">
                <Magnet className="w-3.5 h-3.5 shrink-0" />
                <span>{smartGuides[0].label}</span>
              </span>
            </>
          )}
          <span className="text-[var(--sc-border)]">|</span>
          <span className="text-[11px] font-medium text-[var(--sc-text-muted)] font-mono tabular-nums">
            {layers.snapToGrid ? `${effectiveGridStep}м` : 'Вільно'}
          </span>
        </div>
      )}

      {/* FLOATING LIVE ROTATION HUD */}
      {activeRotPlacement && (
        <div className="absolute bottom-3.5 sm:bottom-4 left-1/2 -translate-x-1/2 z-25 flex items-center gap-2.5 px-3 py-1.5 rounded-[8px] shadow-[0_8px_24px_rgba(0,0,0,0.22)] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] text-xs select-none whitespace-nowrap">
          <RotateCw className="w-3.5 h-3.5 shrink-0 text-[var(--sc-warning-text)]" />
          <span className="font-semibold">{activeRotPlacement.name}</span>
          <span className="font-mono text-[11px] tabular-nums text-[var(--sc-text-muted)]">
            {activeRotPlacement.rotation || 0}°
          </span>
          <span className="text-[var(--sc-border)]">|</span>
          <span className="text-[11px] font-medium text-[var(--sc-text-muted)]">
            {layers.snapToGrid ? 'Крок 15°' : 'Вільно'}
          </span>
        </div>
      )}

      {/* UNIFIED OBJECT & CANVAS CONTEXT MENU (COMMAND_REGISTRY + useEscapeLayer) */}
      <StageContextMenu
        target={contextMenuTarget}
        sceneryPlacements={sceneryPlacements}
        catalogMap={catalogMap}
        selectedIds={selectedIds}
        collidingIds={collidingIds}
        commandAvailabilityCtx={commandAvailabilityCtx}
        layers={layers}
        effectiveGridStep={effectiveGridStep}
        activeToolMode={activeToolMode}
        singleZOrderCapabilities={singleZOrderCapabilities}
        onClose={() => setContextMenuTarget(null)}
        onToolModeChange={onToolModeChange}
        onToggleQuickAdd={onToggleQuickAdd}
        onOpenCatalog={onOpenCatalog}
        onChangeLayers={onChangeLayers}
        onFitToScreen={handleFitToScreen}
        onOpenCommandPalette={onOpenCommandPalette}
        onSeparateCollision={onSeparateCollision}
        onRotateSelected={onRotateSelected}
        onUpdateScenery={onUpdateScenery}
        onUpdateSceneryBatch={onUpdateSceneryBatch}
        onDuplicateSelected={onDuplicateSelected}
        onDuplicateScenery={onDuplicateScenery}
        onStepZOrder={onStepZOrder}
        onAdjustLightingBeam={onAdjustLightingBeam}
        onToggleMaster={onToggleMaster}
        onSelect={onSelect}
        onOpenProperties={onOpenProperties}
        onDeleteSelected={onDeleteSelected}
        onDeleteScenery={onDeleteScenery}
      />

      {/* Master Layer Protection Warning Modal (Unified tokenized Dialog) */}
      <Dialog
        open={Boolean(masterWarningPlacement)}
        onClose={() => setMasterWarningPlacement(null)}
        size="sm"
        icon={<Shield className="text-[var(--sc-warning-text)]" />}
        title="Стаціонарна декорація вистави"
        description={
          masterWarningPlacement
            ? `Master Layer · ${
                masterWarningPlacement.name ||
                catalogMap.get(masterWarningPlacement.elementId)?.name ||
                ''
              }`
            : undefined
        }
      >
        {masterWarningPlacement && (
          <div className="space-y-4">
            <div className="p-3 rounded-[8px] border border-[var(--sc-warning-border)] bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] text-xs leading-relaxed flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                <strong>Це загальна декорація вистави.</strong> Будь-які зміни вплинуть на всі
                картини постановки, якщо не відʼєднати обʼєкт локально.
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <Button
                variant="primary"
                size="md"
                className="w-full"
                onClick={() => {
                  onUpdateScenery(
                    masterWarningPlacement.instanceId,
                    { isLocked: false, lock: false, locked: false },
                    true
                  );
                  setMasterWarningPlacement(null);
                  triggerHaptic(15);
                }}
              >
                <Unlock className="w-4 h-4" />
                <span>Розблокувати для редагування (всі сцени)</span>
              </Button>

              <Button
                variant="secondary"
                size="md"
                className="w-full"
                onClick={() => {
                  if (onDetachFromMaster) {
                    onDetachFromMaster(masterWarningPlacement.instanceId);
                  } else {
                    onUpdateScenery(
                      masterWarningPlacement.instanceId,
                      {
                        isMaster: false,
                        layer: 'scene',
                        isLocked: false,
                        lock: false,
                        locked: false,
                      },
                      true
                    );
                  }
                  setMasterWarningPlacement(null);
                  triggerHaptic(15);
                }}
              >
                <Scissors className="w-4 h-4" />
                <span>Відʼєднати від Master для цієї сцени</span>
              </Button>

              <Button
                variant="ghost"
                size="sm"
                className="w-full"
                onClick={() => setMasterWarningPlacement(null)}
              >
                Скасувати
              </Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
});
