import React, { useState, useRef, useMemo, useCallback } from 'react';
import {
  LayerVisibility,
  Point,
  SceneryItem,
  StageDimensions,
  StagePlacement,
} from '../../types';
import {
  computeAdjacentDistanceGuides,
  computeGroupResizeUpdates,
  computeGroupRotationUpdates,
  createGroupItemSnapshots,
  GroupBoundingBox,
  GroupItemSnapshot,
  GroupResizeHandle,
  snap,
} from '../../utils/geometry';
import { triggerHaptic } from '../../utils/CollisionEngine';
import {
  computeGroupSmartSnap,
  computeSmartSnap,
  SmartGuide,
} from '../../utils/smartAlignment';

export interface DraggingTarget {
  id: string;
  startMouse: { x: number; y: number };
  startItemPos: { x: number; y: number };
  allStartPositions?: { [id: string]: { x: number; y: number } };
}

export interface GroupTransformSession {
  mode: 'resize' | 'rotate';
  handle?: GroupResizeHandle;
  startBounds: GroupBoundingBox;
  startBoxSvg: {
    x: number;
    y: number;
    width: number;
    height: number;
    centerX: number;
    centerY: number;
  };
  snapshots: GroupItemSnapshot[];
  startClient: { x: number; y: number };
  startAngleDeg: number;
  hasMoved: boolean;
  currentDeltaDeg: number;
  currentWidth: number;
  currentDepth: number;
  factorX: number;
  factorY: number;
}

export interface MultiSelectionBoundsInfo {
  x: number;
  y: number;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  meterBounds: GroupBoundingBox;
  selectedItems: StagePlacement[];
  hasUnlockedItems: boolean;
}

interface UseCanvasDragAndTransformOptions {
  dimensions: StageDimensions;
  dimensionsRef: React.MutableRefObject<StageDimensions>;
  layers: LayerVisibility;
  layersRef: React.MutableRefObject<LayerVisibility>;
  gridStepRef: React.MutableRefObject<number>;
  sceneryPlacements: StagePlacement[];
  sceneryPlacementsRef: React.MutableRefObject<StagePlacement[]>;
  catalogMap: Map<string, SceneryItem>;
  selectedId: string | null;
  multiSelectionBounds: MultiSelectionBoundsInfo | null;
  clientToMeters: (clientX: number, clientY: number) => Point;
  onUpdateSceneryRef: React.MutableRefObject<
    (instanceId: string, updated: Partial<StagePlacement>, commitToHistory?: boolean) => void
  >;
  onUpdateSceneryBatchRef: React.MutableRefObject<
    ((updates: Record<string, Partial<StagePlacement>>, commitToHistory?: boolean) => void) | undefined
  >;
  onInteractionStart?: () => void;
  onInteractionEndRef: React.MutableRefObject<(() => void) | undefined>;
  onRotateSelected?: (deltaAngle?: number) => void;
  triggerBadgeTimer: () => void;
  activeTouchTargetId?: string;
  touchAllStartPositions?: { [id: string]: { x: number; y: number } };
  isTouchDragging?: boolean;
}

export function useCanvasDragAndTransform({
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
  activeTouchTargetId,
  touchAllStartPositions,
  isTouchDragging = false,
}: UseCanvasDragAndTransformOptions) {
  const [draggingTarget, setDraggingTarget] = useState<DraggingTarget | null>(null);
  const [isRotating, setIsRotating] = useState<boolean>(false);
  const [smartGuides, setSmartGuides] = useState<SmartGuide[]>([]);
  const [groupTransform, setGroupTransform] = useState<GroupTransformSession | null>(null);
  const groupTransformRef = useRef<GroupTransformSession | null>(null);
  const lastCardinalSnapRef = useRef<number | null>(null);
  const lastSnappedPosRef = useRef<{ x: number; y: number } | null>(null);

  const applyGroupBatchUpdates = useCallback(
    (updates: Record<string, Partial<StagePlacement>>) => {
      if (onUpdateSceneryBatchRef.current) {
        onUpdateSceneryBatchRef.current(updates, false);
      } else {
        Object.entries(updates).forEach(([id, patch]) => {
          onUpdateSceneryRef.current(id, patch, false);
        });
      }
    },
    [onUpdateSceneryBatchRef, onUpdateSceneryRef]
  );

  const startGroupResize = useCallback(
    (handle: GroupResizeHandle, clientX: number, clientY: number) => {
      if (!multiSelectionBounds || !multiSelectionBounds.hasUnlockedItems) return;
      const session: GroupTransformSession = {
        mode: 'resize',
        handle,
        startBounds: multiSelectionBounds.meterBounds,
        startBoxSvg: {
          x: multiSelectionBounds.x,
          y: multiSelectionBounds.y,
          width: multiSelectionBounds.width,
          height: multiSelectionBounds.height,
          centerX: multiSelectionBounds.centerX,
          centerY: multiSelectionBounds.centerY,
        },
        snapshots: createGroupItemSnapshots(multiSelectionBounds.selectedItems),
        startClient: { x: clientX, y: clientY },
        startAngleDeg: 0,
        hasMoved: false,
        currentDeltaDeg: 0,
        currentWidth: multiSelectionBounds.meterBounds.width,
        currentDepth: multiSelectionBounds.meterBounds.depth,
        factorX: 1,
        factorY: 1,
      };
      groupTransformRef.current = session;
      setGroupTransform(session);
      lastCardinalSnapRef.current = null;
      triggerHaptic(8);
    },
    [multiSelectionBounds]
  );

  const startGroupRotate = useCallback(
    (clientX: number, clientY: number) => {
      if (!multiSelectionBounds || !multiSelectionBounds.hasUnlockedItems) return;
      const mouseMeters = clientToMeters(clientX, clientY);
      const dx = mouseMeters.x - multiSelectionBounds.meterBounds.centerX;
      const dy = mouseMeters.y - multiSelectionBounds.meterBounds.centerY;
      const startAngleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;

      const session: GroupTransformSession = {
        mode: 'rotate',
        startBounds: multiSelectionBounds.meterBounds,
        startBoxSvg: {
          x: multiSelectionBounds.x,
          y: multiSelectionBounds.y,
          width: multiSelectionBounds.width,
          height: multiSelectionBounds.height,
          centerX: multiSelectionBounds.centerX,
          centerY: multiSelectionBounds.centerY,
        },
        snapshots: createGroupItemSnapshots(multiSelectionBounds.selectedItems),
        startClient: { x: clientX, y: clientY },
        startAngleDeg,
        hasMoved: false,
        currentDeltaDeg: 0,
        currentWidth: multiSelectionBounds.meterBounds.width,
        currentDepth: multiSelectionBounds.meterBounds.depth,
        factorX: 1,
        factorY: 1,
      };
      groupTransformRef.current = session;
      setGroupTransform(session);
      lastCardinalSnapRef.current = null;
      triggerHaptic(8);
    },
    [multiSelectionBounds, clientToMeters]
  );

  const processGroupTransformMove = useCallback(
    (clientX: number, clientY: number, shiftKey: boolean) => {
      const session = groupTransformRef.current;
      if (!session) return;

      const pixelDist = Math.hypot(clientX - session.startClient.x, clientY - session.startClient.y);
      if (!session.hasMoved) {
        if (pixelDist < 4) return;
        session.hasMoved = true;
        onInteractionStart?.();
      }

      const pointerMeters = clientToMeters(clientX, clientY);

      if (session.mode === 'resize' && session.handle) {
        const isCorner =
          session.handle === 'nw' ||
          session.handle === 'ne' ||
          session.handle === 'se' ||
          session.handle === 'sw';
        const preserveAspect = isCorner ? !shiftKey : false;

        const res = computeGroupResizeUpdates(
          session.snapshots,
          session.startBounds,
          session.handle,
          pointerMeters,
          { preserveAspect }
        );

        const nextSession: GroupTransformSession = {
          ...session,
          hasMoved: true,
          currentWidth: res.nextWidth,
          currentDepth: res.nextDepth,
          factorX: res.factorX,
          factorY: res.factorY,
        };
        groupTransformRef.current = nextSession;
        setGroupTransform(nextSession);
        applyGroupBatchUpdates(res.updates);
        triggerBadgeTimer();
        return;
      }

      if (session.mode === 'rotate') {
        const dx = pointerMeters.x - session.startBounds.centerX;
        const dy = pointerMeters.y - session.startBounds.centerY;
        const currentAngleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;
        let deltaDeg = currentAngleDeg - session.startAngleDeg;
        while (deltaDeg > 180) deltaDeg -= 360;
        while (deltaDeg < -180) deltaDeg += 360;

        if (shiftKey) {
          deltaDeg = Math.round(deltaDeg / 15) * 15;
        } else {
          deltaDeg = Math.round(deltaDeg);
          const cardinals = [-180, -90, 0, 90, 180];
          const matched = cardinals.find((c) => Math.abs(deltaDeg - c) <= 3);
          if (matched !== undefined) {
            deltaDeg = matched;
            if (lastCardinalSnapRef.current !== matched) {
              lastCardinalSnapRef.current = matched;
              triggerHaptic(10);
            }
          } else {
            lastCardinalSnapRef.current = null;
          }
        }

        const updates = computeGroupRotationUpdates(
          session.snapshots,
          { x: session.startBounds.centerX, y: session.startBounds.centerY },
          deltaDeg
        );

        const nextSession: GroupTransformSession = {
          ...session,
          hasMoved: true,
          currentDeltaDeg: deltaDeg,
        };
        groupTransformRef.current = nextSession;
        setGroupTransform(nextSession);
        applyGroupBatchUpdates(updates);
        triggerBadgeTimer();
      }
    },
    [clientToMeters, onInteractionStart, applyGroupBatchUpdates, triggerBadgeTimer]
  );

  const finishGroupTransform = useCallback(() => {
    const session = groupTransformRef.current;
    if (!session) return false;

    groupTransformRef.current = null;
    setGroupTransform(null);
    lastCardinalSnapRef.current = null;

    if (session.hasMoved) {
      onInteractionEndRef.current?.();
      triggerBadgeTimer();
    } else if (session.mode === 'rotate' && onRotateSelected) {
      onRotateSelected(90);
      triggerHaptic(10);
    }
    return true;
  }, [onInteractionEndRef, onRotateSelected, triggerBadgeTimer]);

  /**
   * Shared mouse + touch snap/move updater for single or grouped placements.
   */
  const applyDragMove = useCallback(
    (
      clientX: number,
      clientY: number,
      origin: {
        id: string;
        startClient: { x: number; y: number };
        startItemPos: { x: number; y: number };
        allStartPositions?: { [id: string]: { x: number; y: number } };
      }
    ) => {
      const currentDims = dimensionsRef.current;
      const currentLayers = layersRef.current;
      const gridStep = gridStepRef.current;
      const isSnapping =
        currentLayers.snapToGrid !== undefined
          ? currentLayers.snapToGrid
          : (currentDims.snapToGrid ?? true);
      const useSmartGuides = currentLayers.smartGuides !== false;

      const currentMeters = clientToMeters(clientX, clientY);
      const startMeters = clientToMeters(origin.startClient.x, origin.startClient.y);
      const dx = currentMeters.x - startMeters.x;
      const dy = currentMeters.y - startMeters.y;

      const halfW = currentDims.width / 2;
      const wings = currentDims.wingsWidth || 3;
      const minY = -(currentDims.apronDepth || 1.5) - 0.5;
      const maxY = currentDims.depth + 1.5;

      if (origin.allStartPositions) {
        let finalDx = dx;
        let finalDy = dy;

        if (useSmartGuides) {
          const groupSnap = computeGroupSmartSnap(
            dx,
            dy,
            Object.keys(origin.allStartPositions),
            origin.allStartPositions,
            sceneryPlacementsRef.current,
            catalogMap,
            currentDims,
            0.16
          );
          const hasXSnap = groupSnap.guides.some((g) => g.type === 'x');
          const hasYSnap = groupSnap.guides.some((g) => g.type === 'y');

          if (hasXSnap) finalDx = groupSnap.effectiveDx;
          else if (isSnapping) finalDx = snap(dx, gridStep);

          if (hasYSnap) finalDy = groupSnap.effectiveDy;
          else if (isSnapping) finalDy = snap(dy, gridStep);

          setSmartGuides(groupSnap.guides);
          if (groupSnap.guides.length > 0) {
            const isAxisSnap = groupSnap.guides.some(
              (g) => g.category === 'axis-cl' || g.category === 'axis-pl'
            );
            triggerHaptic(isAxisSnap ? 14 : 10);
          }
        } else {
          setSmartGuides([]);
          if (isSnapping) {
            finalDx = snap(dx, gridStep);
            finalDy = snap(dy, gridStep);
          }
        }

        const batchUpdates: Record<string, Partial<StagePlacement>> = {};
        Object.entries(origin.allStartPositions).forEach(([id, startPos]) => {
          const itemX = Math.max(-halfW - wings, Math.min(halfW + wings, startPos.x + finalDx));
          const itemY = Math.max(minY, Math.min(maxY, startPos.y + finalDy));
          batchUpdates[id] = { x: Number(itemX.toFixed(2)), y: Number(itemY.toFixed(2)) };
        });

        if (onUpdateSceneryBatchRef.current) {
          onUpdateSceneryBatchRef.current(batchUpdates, false);
        } else {
          Object.entries(batchUpdates).forEach(([id, patch]) => {
            onUpdateSceneryRef.current(id, patch, false);
          });
        }
        return;
      }

      let newX = origin.startItemPos.x + dx;
      let newY = origin.startItemPos.y + dy;

      if (useSmartGuides) {
        const smartSnap = computeSmartSnap(
          newX,
          newY,
          origin.id,
          sceneryPlacementsRef.current,
          catalogMap,
          currentDims,
          0.16
        );

        const hasXSnap = smartSnap.guides.some((g) => g.type === 'x');
        const hasYSnap = smartSnap.guides.some((g) => g.type === 'y');

        if (hasXSnap) newX = smartSnap.snappedX;
        else if (isSnapping) newX = snap(newX, gridStep);

        if (hasYSnap) newY = smartSnap.snappedY;
        else if (isSnapping) newY = snap(newY, gridStep);

        setSmartGuides(smartSnap.guides);
        if (
          smartSnap.guides.length > 0 &&
          (lastSnappedPosRef.current === null ||
            lastSnappedPosRef.current.x !== newX ||
            lastSnappedPosRef.current.y !== newY)
        ) {
          const isAxisSnap = smartSnap.guides.some(
            (g) => g.category === 'axis-cl' || g.category === 'axis-pl'
          );
          triggerHaptic(isAxisSnap ? 14 : 10);
          lastSnappedPosRef.current = { x: newX, y: newY };
        }
      } else {
        setSmartGuides([]);
        if (isSnapping) {
          const snappedX = snap(newX, gridStep);
          const snappedY = snap(newY, gridStep);
          if (
            lastSnappedPosRef.current === null ||
            lastSnappedPosRef.current.x !== snappedX ||
            lastSnappedPosRef.current.y !== snappedY
          ) {
            triggerHaptic(10);
            lastSnappedPosRef.current = { x: snappedX, y: snappedY };
          }
          newX = snappedX;
          newY = snappedY;
        }
      }

      newX = Number(Math.max(-halfW - wings, Math.min(halfW + wings, newX)).toFixed(2));
      newY = Number(Math.max(minY, Math.min(maxY, newY)).toFixed(2));
      onUpdateSceneryRef.current(origin.id, { x: newX, y: newY }, false);
    },
    [
      catalogMap,
      clientToMeters,
      dimensionsRef,
      gridStepRef,
      layersRef,
      onUpdateSceneryBatchRef,
      onUpdateSceneryRef,
      sceneryPlacementsRef,
    ]
  );

  const applySingleRotationMove = useCallback(
    (clientX: number, clientY: number, shiftKey: boolean) => {
      if (!selectedId) return;
      const mouseMeters = clientToMeters(clientX, clientY);
      const targetObj = sceneryPlacementsRef.current.find((p) => p.instanceId === selectedId);
      if (!targetObj) return;

      const dx = mouseMeters.x - targetObj.x;
      const dy = mouseMeters.y - targetObj.y;
      let deg = (Math.atan2(dx, dy) * 180) / Math.PI;
      if (deg < 0) deg += 360;

      const currentDims = dimensionsRef.current;
      const currentLayers = layersRef.current;
      const isSnapping =
        currentLayers.snapToGrid !== undefined
          ? currentLayers.snapToGrid
          : (currentDims.snapToGrid ?? true);
      if (isSnapping || shiftKey) {
        deg = Math.round(deg / 15) * 15;
      }
      deg = Math.round(deg) % 360;
      onUpdateSceneryRef.current(selectedId, { rotation: deg }, false);
    },
    [clientToMeters, dimensionsRef, layersRef, onUpdateSceneryRef, sceneryPlacementsRef, selectedId]
  );

  const isDraggingActive = draggingTarget !== null || isTouchDragging;

  const adjacentDistanceGuides = useMemo(() => {
    if (!isDraggingActive) return [];
    const activeInstanceId = draggingTarget?.id || activeTouchTargetId;
    if (!activeInstanceId) return [];

    const groupIds = draggingTarget?.allStartPositions
      ? Object.keys(draggingTarget.allStartPositions)
      : touchAllStartPositions
      ? Object.keys(touchAllStartPositions)
      : [activeInstanceId];

    const activeItems = sceneryPlacements.filter((p) => groupIds.includes(p.instanceId));
    if (activeItems.length === 0) return [];

    const visibleLayerPlacements = sceneryPlacements.filter((placement) => {
      const item = catalogMap.get(placement.elementId);
      if (!item || !placement.visible) return false;
      if (item.category === 'furniture' && !layers.furniture) return false;
      if (item.category === 'structure' && !layers.scenery) return false;
      if (item.category === 'textile' && !layers.scenery) return false;
      if (item.category === 'scenery' && !layers.scenery) return false;
      if (layers.masterLayer === false && placement.isMaster) return false;
      if (layers.sceneLayer === false && !placement.isMaster) return false;
      return true;
    });

    return computeAdjacentDistanceGuides(activeItems, visibleLayerPlacements, catalogMap, {
      groupIds,
      maxDistance: Math.max(12, dimensions.width + dimensions.depth),
    });
  }, [
    isDraggingActive,
    draggingTarget,
    activeTouchTargetId,
    touchAllStartPositions,
    sceneryPlacements,
    catalogMap,
    layers,
    dimensions.width,
    dimensions.depth,
  ]);

  return {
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
  };
}
