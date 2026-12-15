import { StagePlacement, SceneryItem, Point, ActorPlacement } from '../types';
import { getRotatedCorners, doPolygonsIntersect, snap, isPointInsidePolygon } from './geometry';

let audioHapticCtx: AudioContext | null = null;

/**
 * Safe Haptic Feedback Helper
 * Uses navigator.vibrate(pattern) when available in browser / Android.
 * Falls back to synthetic Web Audio 65Hz tactile pulse on iOS / iPadOS Safari.
 */
export function triggerHaptic(pattern: number | number[] = 10): boolean {
  // 1. Native Vibration API (Android / PWA / Chromium)
  if (typeof window !== 'undefined' && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    try {
      if (navigator.vibrate(pattern)) return true;
    } catch {
      // Browser permissions or platform policy might suppress vibration
    }
  }

  // 2. Web Audio Haptic Pulse Fallback for iOS / iPadOS Safari
  if (typeof window !== 'undefined') {
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        if (!audioHapticCtx) {
          audioHapticCtx = new AudioCtx();
        }
        if (audioHapticCtx.state === 'suspended') {
          audioHapticCtx.resume();
        }
        const osc = audioHapticCtx.createOscillator();
        const gain = audioHapticCtx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(65, audioHapticCtx.currentTime);
        gain.gain.setValueAtTime(0.04, audioHapticCtx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, audioHapticCtx.currentTime + 0.015);
        osc.connect(gain);
        gain.connect(audioHapticCtx.destination);
        osc.start();
        osc.stop(audioHapticCtx.currentTime + 0.016);
        return true;
      }
    } catch {
      // AudioContext unavailable or blocked by user gesture policy
    }
  }

  return false;
}

/**
 * Checks if two stage objects can stack vertically without triggering collision.
 * If one object is a platform/riser (isPlatform: true) or category 'structure',
 * and the other is placed on top (or has elevation difference >= 0.35m),
 * they do NOT collide (intentional stage stacking).
 */
export function canObjectsStack(
  placementA: StagePlacement,
  itemA: SceneryItem | undefined,
  placementB: StagePlacement,
  itemB: SceneryItem | undefined
): boolean {
  // If one is marked as platform (поміст, станок, підйомник)
  const isPlatformA = Boolean(itemA?.isPlatform || itemA?.category === 'structure');
  const isPlatformB = Boolean(itemB?.isPlatform || itemB?.category === 'structure');

  const zA = placementA.z || 0;
  const zB = placementB.z || 0;
  const zDiff = Math.abs(zA - zB);

  // If there is significant physical elevation difference between objects
  const minHeight = Math.min(
    itemA?.platformHeight ?? itemA?.height ?? 0.3,
    itemB?.platformHeight ?? itemB?.height ?? 0.3
  );
  if (zDiff >= Math.max(0.18, minHeight - 0.05)) {
    return true;
  }

  // Multi-tier riser stacking: one platform resting on top of another platform
  if (isPlatformA && isPlatformB) {
    const heightA = itemA?.platformHeight ?? itemA?.height ?? 0.4;
    const heightB = itemB?.platformHeight ?? itemB?.height ?? 0.4;
    if (zB >= zA + heightA - 0.08 || zA >= zB + heightB - 0.08) {
      return true;
    }
  }

  // Stacking: furniture/actors/scenery on top of a platform
  // Only valid if the non-platform object rests on or near the platform top surface
  if (isPlatformA && !isPlatformB) {
    const pHeight = itemA?.platformHeight ?? itemA?.height ?? 0.4;
    if (zB >= zA + pHeight - 0.1) {
      return true;
    }
  } else if (isPlatformB && !isPlatformA) {
    const pHeight = itemB?.platformHeight ?? itemB?.height ?? 0.4;
    if (zA >= zB + pHeight - 0.1) {
      return true;
    }
  }

  return false;
}

export interface CollisionResult {
  collidingIds: Set<string>;
  collisionPairs: Array<[string, string]>;
  hasWarningCollision: boolean;
}

// Memory of previous collision count to avoid continuous vibration spam
let lastCollisionCount = 0;

/**
 * Detects soft-warning collisions across all active stage placements.
 * Unlike hard-blocking, soft collisions do NOT freeze or reject dragging;
 * instead, they flag colliding IDs for warning styling (pulse / glow)
 * and trigger tactile haptic vibration feedback.
 */
export function detectSoftCollisions(
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  options?: { triggerHapticsOnNew?: boolean }
): CollisionResult {
  const collidingIds = new Set<string>();
  const collisionPairs: Array<[string, string]> = [];
  const active = placements.filter((p) => p.visible);

  interface BoundingBox {
    placement: StagePlacement;
    item?: SceneryItem;
    poly: Point[];
  }

  const boxes: BoundingBox[] = [];

  for (const p of active) {
    const item = catalogMap.get(p.elementId);
    if (item?.category === 'lighting') continue;
    const width = (item?.width || 1) * (p.scaleX || 1);
    const depth = (item?.depth || 1) * (p.scaleY || 1);
    const poly = getRotatedCorners(p.x, p.y, width, depth, p.rotation || 0);
    boxes.push({ placement: p, item, poly });
  }

  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      const a = boxes[i];
      const b = boxes[j];

      // Vertical Stacking Rule: Skip if stacked on platform or elevated
      if (canObjectsStack(a.placement, a.item, b.placement, b.item)) {
        continue;
      }

      if (doPolygonsIntersect(a.poly, b.poly)) {
        collidingIds.add(a.placement.instanceId);
        collidingIds.add(b.placement.instanceId);
        collisionPairs.push([a.placement.instanceId, b.placement.instanceId]);
      }
    }
  }

  const currentCount = collidingIds.size;

  // Physical haptic pulse when a new soft warning collision occurs
  if (options?.triggerHapticsOnNew !== false && currentCount > lastCollisionCount) {
    triggerHaptic(10);
  }
  lastCollisionCount = currentCount;

  return {
    collidingIds,
    collisionPairs,
    hasWarningCollision: collidingIds.size > 0,
  };
}

/**
 * Helper to auto-snap position to grid (0.5m) when rotating +90°.
 * Prevents rotated elements from drifting off-grid.
 */
export function snapAfterRotation(
  currentX: number,
  currentY: number,
  gridStep: number = 0.5
): { x: number; y: number } {
  return {
    x: Number(snap(currentX, gridStep).toFixed(2)),
    y: Number(snap(currentY, gridStep).toFixed(2)),
  };
}

/**
 * Returns the name of the object colliding with instanceId, if any.
 */
export function getCollisionPartnerName(
  instanceId: string,
  collisionPairs: Array<[string, string]>,
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>
): string | undefined {
  for (const [idA, idB] of collisionPairs) {
    let otherId: string | null = null;
    if (idA === instanceId) otherId = idB;
    else if (idB === instanceId) otherId = idA;

    if (otherId) {
      const p = placements.find((item) => item.instanceId === otherId);
      const cat = p ? catalogMap.get(p.elementId) : undefined;
      return p?.name || cat?.name || 'іншою декорацією';
    }
  }
  return undefined;
}

export interface ActorCollisionInfo {
  actorInstanceId: string;
  sceneryInstanceId: string;
  sceneryName: string;
  message: string;
}

/**
 * Detects whether any actor overlaps solid furniture or props
 * (e.g. tables, chests, walls) without being on a platform or chair.
 */
export function detectActorSceneryCollisions(
  actors: ActorPlacement[],
  scenery: StagePlacement[],
  catalogMap: Map<string, SceneryItem>
): Map<string, ActorCollisionInfo> {
  const collisions = new Map<string, ActorCollisionInfo>();

  for (const act of actors) {
    if (!act.visible) continue;

    for (const sc of scenery) {
      if (!sc.visible) continue;
      const elem = catalogMap.get(sc.elementId);
      if (!elem) continue;

      // 1. If scenery is a platform/riser and actor stands on it (z close to or >= platform top)
      const isPlatform = Boolean(elem.isPlatform || elem.category === 'structure');
      if (isPlatform) {
        const topElevation = (sc.z || 0) + (elem.platformHeight ?? elem.height ?? 0.4);
        if (Math.abs(act.z - topElevation) < 0.15 || act.z >= topElevation - 0.1) {
          continue; // Actor stands on platform surface - valid theatrical staging
        }
      }

      // 2. Chairs and seating: actors can sit or interact with seating
      const lowerName = (sc.name || elem.name || '').toLowerCase();
      const isSeating = elem.category === 'furniture' && (
        lowerName.includes('стілець') || 
        lowerName.includes('крісло') || 
        lowerName.includes('трон') || 
        lowerName.includes('лавка') ||
        lowerName.includes('диван') ||
        elem.id.includes('chair') ||
        elem.id.includes('armchair') ||
        elem.id.includes('throne')
      );
      if (isSeating) {
        continue;
      }

      // 3. Obstacles: tables, chests, columns, cupboards, backdrops
      const width = (elem.width || 1) * (sc.scaleX || 1);
      const depth = (elem.depth || 1) * (sc.scaleY || 1);
      const poly = getRotatedCorners(sc.x, sc.y, width, depth, sc.rotation || 0);

      // Check actor footprint (center + 4 cardinal points at 0.2m radius)
      const testPoints: Point[] = [
        { x: act.x, y: act.y },
        { x: act.x + 0.2, y: act.y },
        { x: act.x - 0.2, y: act.y },
        { x: act.x, y: act.y + 0.2 },
        { x: act.x, y: act.y - 0.2 },
      ];

      const hits = testPoints.some((pt) => isPointInsidePolygon(pt, poly));
      if (hits) {
        const scName = sc.name || elem.name || 'Декорація';
        collisions.set(act.instanceId, {
          actorInstanceId: act.instanceId,
          sceneryInstanceId: sc.instanceId,
          sceneryName: scName,
          message: `Актор перекриває «${scName}»`,
        });
        break;
      }
    }
  }

  return collisions;
}
