import React, { useState, useRef, useCallback } from 'react';
import {
  LayerVisibility,
  Point,
  SceneryItem,
  SceneDifference,
  StagePlacement,
} from '../../types';
import { findPlacementsInMarqueeRect, mergeMarqueeSelection } from '../../utils/geometry';
import { triggerHaptic } from '../../utils/CollisionEngine';

export interface MarqueeSession {
  startClient: { x: number; y: number };
  currentClient: { x: number; y: number };
  startMeters: Point;
  currentMeters: Point;
  additive: boolean;
  baseSelectedIds: string[];
  clickedPlacementId?: string;
  hasMoved: boolean;
  matchedCount: number;
}

interface UseMarqueeSelectionOptions {
  clientToMeters: (clientX: number, clientY: number) => Point;
  catalogMap: Map<string, SceneryItem>;
  sceneryPlacementsRef: React.MutableRefObject<StagePlacement[]>;
  layersRef: React.MutableRefObject<LayerVisibility>;
  sceneDiffRef: React.MutableRefObject<SceneDifference | undefined>;
  highlightedDiffRef: React.MutableRefObject<{ instanceId: string; type: 'added' | 'removed' | 'moved' } | null | undefined>;
  selectedIdsRef: React.MutableRefObject<string[] | undefined>;
  onSelectRef: React.MutableRefObject<(id: string | null, multi?: boolean) => void>;
  onSelectIdsRef: React.MutableRefObject<((ids: string[]) => void) | undefined>;
  triggerBadgeTimer: () => void;
}

export function useMarqueeSelection({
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
}: UseMarqueeSelectionOptions) {
  const [marqueeSession, setMarqueeSession] = useState<MarqueeSession | null>(null);
  const marqueeSessionRef = useRef<MarqueeSession | null>(null);

  const commitMarqueeIds = useCallback(
    (ids: string[]) => {
      const unique = Array.from(new Set(ids));
      const current = selectedIdsRef.current || [];
      if (unique.length === current.length && unique.every((v, idx) => v === current[idx])) {
        return;
      }
      if (onSelectIdsRef.current) {
        onSelectIdsRef.current(unique);
      } else if (unique.length === 0) {
        onSelectRef.current(null, false);
      } else {
        onSelectRef.current(unique[0], false);
        for (let i = 1; i < unique.length; i++) {
          onSelectRef.current(unique[i], true);
        }
      }
    },
    [onSelectIdsRef, onSelectRef, selectedIdsRef]
  );

  const startMarqueeSession = useCallback(
    (clientX: number, clientY: number, additive: boolean, clickedPlacementId?: string) => {
      const startMeters = clientToMeters(clientX, clientY);
      const baseSelectedIds = additive ? [...(selectedIdsRef.current || [])] : [];
      const session: MarqueeSession = {
        startClient: { x: clientX, y: clientY },
        currentClient: { x: clientX, y: clientY },
        startMeters,
        currentMeters: startMeters,
        additive,
        baseSelectedIds,
        clickedPlacementId,
        hasMoved: false,
        matchedCount: 0,
      };
      marqueeSessionRef.current = session;
      setMarqueeSession(session);
    },
    [clientToMeters, selectedIdsRef]
  );

  const updateMarqueeSession = useCallback(
    (clientX: number, clientY: number) => {
      const session = marqueeSessionRef.current;
      if (!session) return;

      const distPx = Math.hypot(clientX - session.startClient.x, clientY - session.startClient.y);
      const hasMoved = session.hasMoved || distPx > 4;
      const currentMeters = clientToMeters(clientX, clientY);

      let matchedCount = session.matchedCount;
      if (hasMoved) {
        const matchedIds = findPlacementsInMarqueeRect(
          session.startMeters,
          currentMeters,
          sceneryPlacementsRef.current,
          catalogMap,
          {
            layers: layersRef.current,
            sceneDiff: sceneDiffRef.current,
            highlightedDiff: highlightedDiffRef.current,
          }
        );
        matchedCount = matchedIds.length;
        const nextIds = mergeMarqueeSelection(matchedIds, session.baseSelectedIds, session.additive);
        commitMarqueeIds(nextIds);
      }

      const nextSession: MarqueeSession = {
        ...session,
        currentClient: { x: clientX, y: clientY },
        currentMeters,
        hasMoved,
        matchedCount,
      };
      marqueeSessionRef.current = nextSession;
      setMarqueeSession(nextSession);
    },
    [
      clientToMeters,
      catalogMap,
      commitMarqueeIds,
      sceneryPlacementsRef,
      layersRef,
      sceneDiffRef,
      highlightedDiffRef,
    ]
  );

  const finishMarqueeSession = useCallback(() => {
    const session = marqueeSessionRef.current;
    if (!session) return false;

    marqueeSessionRef.current = null;
    setMarqueeSession(null);

    if (session.hasMoved) {
      const matchedIds = findPlacementsInMarqueeRect(
        session.startMeters,
        session.currentMeters,
        sceneryPlacementsRef.current,
        catalogMap,
        {
          layers: layersRef.current,
          sceneDiff: sceneDiffRef.current,
          highlightedDiff: highlightedDiffRef.current,
        }
      );
      const nextIds = mergeMarqueeSelection(matchedIds, session.baseSelectedIds, session.additive);
      commitMarqueeIds(nextIds);
      if (nextIds.length > 0) {
        triggerHaptic(10);
        triggerBadgeTimer();
      }
    } else if (session.clickedPlacementId) {
      onSelectRef.current(session.clickedPlacementId, session.additive);
    } else if (!session.additive) {
      commitMarqueeIds([]);
    }

    return true;
  }, [
    catalogMap,
    commitMarqueeIds,
    highlightedDiffRef,
    layersRef,
    onSelectRef,
    sceneDiffRef,
    sceneryPlacementsRef,
    triggerBadgeTimer,
  ]);

  return {
    marqueeSession,
    marqueeSessionRef,
    startMarqueeSession,
    updateMarqueeSession,
    finishMarqueeSession,
  };
}
