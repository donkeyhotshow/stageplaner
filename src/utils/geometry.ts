import { 
  StageDimensions, 
  StagePlacement, 
  SceneryItem, 
  ActorPlacement, 
  ActorProfile,
  StageScene,
  SceneDifference,
  Point,
  EasingType,
  LayerVisibility
} from '../types';
import { isCategoryVisibleInLayers } from './layerVisibility';

export type { Point, EasingType };

/**
 * Canonical lock check unifying `isLocked` (primary) and legacy `lock` / `locked` aliases.
 */
export function isPlacementLocked(
  p?: Pick<StagePlacement, 'isLocked' | 'lock' | 'locked'> | null
): boolean {
  return Boolean(p && (p.isLocked || p.lock || p.locked));
}

/**
 * Normalizes all lock aliases on a StagePlacement to stay synchronized with `isLocked`.
 */
export function withNormalizedLock(
  p: StagePlacement,
  locked?: boolean
): StagePlacement {
  const nextLocked = locked !== undefined ? Boolean(locked) : isPlacementLocked(p);
  return {
    ...p,
    isLocked: nextLocked,
    lock: nextLocked,
    locked: nextLocked,
  };
}

/**
 * Returns the 4 corner vertices of a rotated rectangle in stage meter coordinates.
 */
export function getRotatedCorners(
  cx: number,
  cy: number,
  width: number,
  depth: number,
  rotationDeg: number
): Point[] {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const hw = width / 2;
  const hd = depth / 2;

  const corners = [
    { x: -hw, y: -hd },
    { x: hw, y: -hd },
    { x: hw, y: hd },
    { x: -hw, y: hd },
  ];

  return corners.map((p) => ({
    x: cx + (p.x * cos - p.y * sin),
    y: cy + (p.x * sin + p.y * cos),
  }));
}

/**
 * Checks if a 2D point (in stage meters) is inside a polygon.
 */
export function isPointInsidePolygon(point: Point, poly: Point[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Calculates physical Z-elevation for an actor or prop standing on stage.
 * Determines height strictly by the platform where the object's center (or greater part of the object)
 * actually rests.
 * If an object sits on the seam between two platforms of different heights, selects the platform
 * with the greater overlap area.
 */
export function calculatePhysicalZ(
  x: number,
  y: number,
  sceneryPlacements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  candidateDims?: { width?: number; depth?: number; rotation?: number }
): { z: number; platformName?: string } {
  const candidateWidth = Math.max(0.1, candidateDims?.width ?? 0.6);
  const candidateDepth = Math.max(0.1, candidateDims?.depth ?? 0.6);
  const candidateRot = candidateDims?.rotation ?? 0;

  // Generate 9 sample points across the candidate footprint (center, 4 corners, 4 edge midpoints)
  // to calculate proportional area overlap on platforms
  const rad = (candidateRot * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const halfW = candidateWidth / 2;
  const halfD = candidateDepth / 2;

  const sampleOffsets: Point[] = [
    { x: 0, y: 0 }, // Center
    { x: -halfW, y: -halfD },
    { x: halfW, y: -halfD },
    { x: halfW, y: halfD },
    { x: -halfW, y: halfD },
    { x: 0, y: -halfD },
    { x: 0, y: halfD },
    { x: -halfW, y: 0 },
    { x: halfW, y: 0 },
  ];

  const candidatePoints: Point[] = sampleOffsets.map((pt) => ({
    x: x + (pt.x * cos - pt.y * sin),
    y: y + (pt.x * sin + pt.y * cos),
  }));

  interface PlatformCandidate {
    topElevation: number;
    platformName?: string;
    containsCenter: boolean;
    coverageScore: number;
    baseZ: number;
  }

  const platforms: PlatformCandidate[] = [];

  for (const placement of sceneryPlacements) {
    if (!placement.visible) continue;
    const item = catalogMap.get(placement.elementId);
    if (!item || !item.isPlatform) continue;

    const width = item.width * (placement.scaleX || 1);
    const depth = item.depth * (placement.scaleY || 1);
    const poly = getRotatedCorners(placement.x, placement.y, width, depth, placement.rotation || 0);

    const containsCenter = isPointInsidePolygon({ x, y }, poly);
    
    // Count how many sample points fall inside this platform
    let coverageScore = 0;
    for (let i = 0; i < candidatePoints.length; i++) {
      if (isPointInsidePolygon(candidatePoints[i], poly)) {
        coverageScore += 1;
      }
    }

    // A platform qualifies as support surface strictly when candidate center falls on it
    // OR the majority (>= 5 out of 9 sample points) of the object rests on it
    if (containsCenter || coverageScore >= 5) {
      const pHeight = item.platformHeight ?? item.height ?? 0.4;
      const baseZ = placement.z || 0;
      const topElevation = baseZ + pHeight;

      platforms.push({
        topElevation,
        platformName: placement.name || item.name,
        containsCenter,
        coverageScore,
        baseZ,
      });
    }
  }

  if (platforms.length === 0) {
    return { z: 0, platformName: undefined };
  }

  if (platforms.length === 1) {
    return { z: platforms[0].topElevation, platformName: platforms[0].platformName };
  }

  // Multiple platform candidates:
  // 1. If multi-tier vertically stacked platforms, the top elevated surface (highest topElevation) takes precedence
  // 2. If at same elevation, platform with greater coverage wins (majority overlap on seam)
  // 3. If coverage equal, platform containing the center point wins
  platforms.sort((a, b) => {
    if (Math.abs(a.topElevation - b.topElevation) > 0.05) {
      const higher = a.topElevation > b.topElevation ? a : b;
      if (higher.containsCenter || higher.coverageScore >= 5) {
        return a === higher ? -1 : 1;
      }
    }
    if (a.coverageScore !== b.coverageScore) {
      return b.coverageScore - a.coverageScore;
    }
    if (a.containsCenter !== b.containsCenter) {
      return a.containsCenter ? -1 : 1;
    }
    return b.topElevation - a.topElevation;
  });

  const best = platforms[0];
  return { z: best.topElevation, platformName: best.platformName };
}

/**
 * Separating Axis Theorem (SAT) collision detection for 2D convex polygons.
 */
export function doPolygonsIntersect(polyA: Point[], polyB: Point[]): boolean {
  const polygons = [polyA, polyB];

  for (let i = 0; i < polygons.length; i++) {
    const polygon = polygons[i];
    for (let j = 0; j < polygon.length; j++) {
      const p1 = polygon[j];
      const p2 = polygon[(j + 1) % polygon.length];

      const edge = { x: p2.x - p1.x, y: p2.y - p1.y };
      const normal = { x: -edge.y, y: edge.x };

      const len = Math.hypot(normal.x, normal.y);
      if (len === 0) continue;
      const axis = { x: normal.x / len, y: normal.y / len };

      let minA = Infinity;
      let maxA = -Infinity;
      for (const p of polyA) {
        const proj = p.x * axis.x + p.y * axis.y;
        if (proj < minA) minA = proj;
        if (proj > maxA) maxA = proj;
      }

      let minB = Infinity;
      let maxB = -Infinity;
      for (const p of polyB) {
        const proj = p.x * axis.x + p.y * axis.y;
        if (proj < minB) minB = proj;
        if (proj > maxB) maxB = proj;
      }

      if (maxA < minB || maxB < minA) {
        return false; // Found separating axis
      }
    }
  }

  return true; // Polygons collide
}

/**
 * Checks all active stage placements for mutual collisions (ignoring platforms with stacked items).
 */
export function findCollidingInstances(
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>
): Set<string> {
  const colliding = new Set<string>();
  const active = placements.filter((p) => p.visible);

  const boxes: { instanceId: string; poly: Point[]; isPlatform: boolean }[] = [];

  for (const p of active) {
    const elem = catalogMap.get(p.elementId);
    if (elem?.category === 'lighting') continue;
    const width = (elem?.width || 1) * (p.scaleX || 1);
    const depth = (elem?.depth || 1) * (p.scaleY || 1);
    const poly = getRotatedCorners(p.x, p.y, width, depth, p.rotation || 0);
    boxes.push({ instanceId: p.instanceId, poly, isPlatform: !!elem?.isPlatform });
  }

  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      // If one is a platform and other is furniture sitting on it, that's intentional staging!
      if (boxes[i].isPlatform || boxes[j].isPlatform) {
        continue;
      }
      if (doPolygonsIntersect(boxes[i].poly, boxes[j].poly)) {
        colliding.add(boxes[i].instanceId);
        colliding.add(boxes[j].instanceId);
      }
    }
  }

  return colliding;
}

/**
 * Checks whether a candidate placement collides with any other visible object on stage.
 * Stacking non-platforms on top of platforms is permitted.
 */
export function checkItemCollides(
  candidate: { 
    x: number; 
    y: number; 
    z?: number;
    width: number; 
    depth: number; 
    rotation?: number; 
    isPlatform?: boolean; 
    instanceId?: string 
  },
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>
): { collides: boolean; collidingWith?: StagePlacement } {
  const candidatePoly = getRotatedCorners(
    candidate.x,
    candidate.y,
    candidate.width,
    candidate.depth,
    candidate.rotation || 0
  );

  for (const p of placements) {
    if (!p.visible) continue;
    if (candidate.instanceId && p.instanceId === candidate.instanceId) continue;

    const elem = catalogMap.get(p.elementId);
    if (elem?.category === 'lighting') continue;
    const pWidth = (elem?.width || 1) * (p.scaleX || 1);
    const pDepth = (elem?.depth || 1) * (p.scaleY || 1);
    const pIsPlatform = Boolean(elem?.isPlatform);

    // Stacking furniture on top of platforms is allowed
    if ((candidate.isPlatform && !pIsPlatform) || (!candidate.isPlatform && pIsPlatform)) {
      continue;
    }

    // Multi-tier riser stacking: platforms at significantly different elevation tiers do not collide
    if (candidate.isPlatform && pIsPlatform) {
      const zCand = candidate.z ?? 0;
      const zP = p.z ?? 0;
      const pHeight = elem?.platformHeight ?? elem?.height ?? 0.4;
      if (Math.abs(zCand - zP) >= 0.35 || zCand >= zP + pHeight - 0.08 || zP >= zCand + 0.35) {
        continue;
      }
    }

    const pPoly = getRotatedCorners(p.x, p.y, pWidth, pDepth, p.rotation || 0);
    if (doPolygonsIntersect(candidatePoly, pPoly)) {
      return { collides: true, collidingWith: p };
    }
  }

  return { collides: false };
}

/**
 * Finds the nearest available non-colliding position on the stage grid (0.5m step).
 * Prevents dropping or placing multiple items into the identical coordinates.
 */
export function findNearestFreePosition(
  candidate: { 
    width: number; 
    depth: number; 
    rotation?: number; 
    isPlatform?: boolean; 
    instanceId?: string 
  },
  preferredX: number,
  preferredY: number,
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  stageWidth: number = 12,
  stageDepth: number = 8,
  apronDepth: number = 1.5
): { x: number; y: number; wasAdjusted: boolean; resolved: boolean; collidingWith?: StagePlacement } {
  const roundedX = Number((Math.round(preferredX * 2) / 2).toFixed(2));
  const roundedY = Number((Math.round(preferredY * 2) / 2).toFixed(2));

  // Check if preferred position is free
  const initialCheck = checkItemCollides(
    { ...candidate, x: roundedX, y: roundedY },
    placements,
    catalogMap
  );

  if (!initialCheck.collides) {
    return { x: roundedX, y: roundedY, wasAdjusted: false, resolved: true };
  }

  // Calculate oriented bounding envelope accounting for arbitrary rotation
  const rotRad = ((candidate.rotation || 0) * Math.PI) / 180;
  const cosR = Math.abs(Math.cos(rotRad));
  const sinR = Math.abs(Math.sin(rotRad));
  const candHalfW = ((candidate.width || 1) * cosR + (candidate.depth || 1) * sinR) / 2;
  const candHalfD = ((candidate.width || 1) * sinR + (candidate.depth || 1) * cosR) / 2;

  // Keep object footprint strictly within stage limits (accounting for object dimensions and rotation)
  const maxSafeX = Math.max(0, stageWidth / 2 - candHalfW);
  const minSafeX = -maxSafeX;
  const maxSafeY = Math.max(0, stageDepth - candHalfD);
  const minSafeY = Math.min(0, -Math.max(0, apronDepth) + candHalfD);

  // Expanding concentric rings of 0.5m step sorted by Euclidean distance from origin
  const maxRadiusSteps = Math.max(4, Math.ceil(Math.max(stageWidth, stageDepth) / 0.5));
  const candidates: Array<{ dx: number; dy: number; distSq: number }> = [];
  for (let ix = -maxRadiusSteps; ix <= maxRadiusSteps; ix++) {
    for (let iy = -maxRadiusSteps; iy <= maxRadiusSteps; iy++) {
      if (ix === 0 && iy === 0) continue;
      const dx = ix * 0.5;
      const dy = iy * 0.5;
      candidates.push({ dx, dy, distSq: dx * dx + dy * dy });
    }
  }
  candidates.sort((a, b) => a.distSq - b.distSq);

  for (const offset of candidates) {
    const candidateX = Number((roundedX + offset.dx).toFixed(2));
    const candidateY = Number((roundedY + offset.dy).toFixed(2));

    if (candidateX < minSafeX || candidateX > maxSafeX) continue;
    if (candidateY < minSafeY || candidateY > maxSafeY) continue;

    const check = checkItemCollides(
      { ...candidate, x: candidateX, y: candidateY },
      placements,
      catalogMap
    );

    if (!check.collides) {
      return {
        x: candidateX,
        y: candidateY,
        wasAdjusted: true,
        resolved: true,
        collidingWith: initialCheck.collidingWith,
      };
    }
  }

  return {
    x: preferredX,
    y: preferredY,
    wasAdjusted: false,
    resolved: false,
    collidingWith: initialCheck.collidingWith,
  };
}

export function lerpAngle(a: number, b: number, t: number): number {
  const diff = ((b - a + 180) % 360) - 180;
  return a + diff * t;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

/**
 * Applies selected easing curve to a normalized progress value t [0, 1].
 * Supports 'linear', 'ease-in', 'ease-out', and 'ease-in-out'.
 */
export function applyEasing(t: number, easing: EasingType = 'ease-in-out'): number {
  const clampedT = Math.max(0, Math.min(1, t));
  const normalized = String(easing).toLowerCase();
  switch (normalized) {
    case 'linear':
      return clampedT;
    case 'ease-in':
      return Math.pow(clampedT, 3);
    case 'ease-out':
      return 1 - Math.pow(1 - clampedT, 3);
    case 'ease-in-out':
    default:
      return easeInOutCubic(clampedT);
  }
}

export function snap(val: number, step: number): number {
  return Math.round(val / step) * step;
}

/**
 * Evaluates actor position along a multi-waypoint path.
 */
export function evaluateWaypointPath(
  startPos: Point,
  waypoints: Point[] | undefined,
  endPos: Point,
  t: number
): Point {
  const points: Point[] = [startPos, ...(waypoints || []), endPos];
  if (points.length === 2) {
    return {
      x: lerp(points[0].x, points[1].x, t),
      y: lerp(points[0].y, points[1].y, t),
    };
  }

  // Calculate segment lengths
  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const d = Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
    segLengths.push(d);
    totalLength += d;
  }

  if (totalLength === 0) return points[0];

  const targetDist = t * totalLength;
  let accumulated = 0;

  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (accumulated + segLen >= targetDist || i === segLengths.length - 1) {
      const segT = segLen > 0 ? (targetDist - accumulated) / segLen : 0;
      return {
        x: lerp(points[i].x, points[i + 1].x, segT),
        y: lerp(points[i].y, points[i + 1].y, segT),
      };
    }
    accumulated += segLen;
  }

  return points[points.length - 1];
}

/**
 * Returns a concise direction arrow for moved objects on stage.
 * In stage coordinate space: +X is right (Stage Left), +Y is upstage (away from audience).
 */
export function getMovementDirectionArrow(
  from: Point,
  to: Point,
  rotDelta = 0,
  scaleDelta = 0
): string {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);

  if (dist < 0.05) {
    if (rotDelta > 2) return '↻';
    if (scaleDelta > 0.02) return '⤢';
    return '•';
  }

  // Angle in degrees: 0 is right, 90 is upstage, 180 is left, -90 is downstage
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

  if (angle >= -22.5 && angle < 22.5) return '→';
  if (angle >= 22.5 && angle < 67.5) return '↗';
  if (angle >= 67.5 && angle < 112.5) return '↑';
  if (angle >= 112.5 && angle < 157.5) return '↖';
  if (angle >= 157.5 || angle < -157.5) return '←';
  if (angle >= -157.5 && angle < -112.5) return '↙';
  if (angle >= -112.5 && angle < -67.5) return '↓';
  if (angle >= -67.5 && angle < -22.5) return '↘';
  return '→';
}

/**
 * Computes exact scene differences between two consecutive scenes.
 * Locked objects (lock / locked) are treated as permanent stage fixtures and excluded from diffs.
 */
export function computeSceneDifference(
  prevScene: StageScene | null | undefined,
  currentScene: StageScene | null | undefined
): SceneDifference {
  if (!currentScene) {
    return {
      sceneryAdded: [],
      sceneryRemoved: [],
      sceneryMoved: [],
      sceneryStatic: [],
      actorsAdded: [],
      actorsRemoved: [],
      actorsMoved: [],
      actorsStatic: [],
    };
  }

  const isLocked = (p: StagePlacement) => isPlacementLocked(p);

  if (!prevScene) {
    return {
      sceneryAdded: currentScene.sceneryProps.filter((p) => !isLocked(p)),
      sceneryRemoved: [],
      sceneryMoved: [],
      sceneryStatic: currentScene.sceneryProps.filter((p) => isLocked(p)),
      actorsAdded: currentScene.actors,
      actorsRemoved: [],
      actorsMoved: [],
      actorsStatic: [],
    };
  }

  const prevSceneryMap = new Map(prevScene.sceneryProps.map((p) => [p.instanceId, p]));
  const currSceneryMap = new Map(currentScene.sceneryProps.map((p) => [p.instanceId, p]));

  const sceneryAdded: StagePlacement[] = [];
  const sceneryRemoved: StagePlacement[] = [];
  const sceneryMoved: { from: StagePlacement; to: StagePlacement; distance: number; rotDelta: number }[] = [];
  const sceneryStatic: StagePlacement[] = [];

  for (const [id, curr] of currSceneryMap.entries()) {
    // Locked items are excluded from diff lists (Requirement 6)
    if (isLocked(curr)) {
      sceneryStatic.push(curr);
      continue;
    }

    const prev = prevSceneryMap.get(id);
    if (!prev) {
      sceneryAdded.push(curr);
    } else if (isLocked(prev)) {
      sceneryStatic.push(curr);
    } else {
      const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      const rotDelta = Math.abs(((curr.rotation - prev.rotation + 180) % 360) - 180);
      const scaleDelta = Math.abs((curr.scaleX || 1) - (prev.scaleX || 1)) + Math.abs((curr.scaleY || 1) - (prev.scaleY || 1));

      if (dist > 0.05 || rotDelta > 2 || scaleDelta > 0.02) {
        sceneryMoved.push({
          from: prev,
          to: curr,
          distance: Number(dist.toFixed(2)),
          rotDelta: Math.round(rotDelta),
        });
      } else {
        sceneryStatic.push(curr);
      }
    }
  }

  for (const [id, prev] of prevSceneryMap.entries()) {
    // If previously locked, don't report as strike/removed
    if (isLocked(prev)) continue;

    if (!currSceneryMap.has(id)) {
      sceneryRemoved.push(prev);
    }
  }

  // Actors diff
  const prevActorsMap = new Map(prevScene.actors.map((a) => [a.actorId, a]));
  const currActorsMap = new Map(currentScene.actors.map((a) => [a.actorId, a]));

  const actorsAdded: ActorPlacement[] = [];
  const actorsRemoved: ActorPlacement[] = [];
  const actorsMoved: { from: ActorPlacement; to: ActorPlacement; distance: number }[] = [];
  const actorsStatic: ActorPlacement[] = [];

  for (const [id, curr] of currActorsMap.entries()) {
    const prev = prevActorsMap.get(id);
    if (!prev) {
      actorsAdded.push(curr);
    } else {
      const dist = Math.hypot(curr.x - prev.x, curr.y - prev.y);
      if (dist > 0.05) {
        actorsMoved.push({ from: prev, to: curr, distance: Number(dist.toFixed(2)) });
      } else {
        actorsStatic.push(curr);
      }
    }
  }

  for (const [id, prev] of prevActorsMap.entries()) {
    if (!currActorsMap.has(id)) {
      actorsRemoved.push(prev);
    }
  }

  return {
    sceneryAdded,
    sceneryRemoved,
    sceneryMoved,
    sceneryStatic,
    actorsAdded,
    actorsRemoved,
    actorsMoved,
    actorsStatic,
  };
}

/**
 * Fast fingerprint for a stage scene state to detect mutations
 */
export function getSceneFingerprint(scene: StageScene | null | undefined): string {
  if (!scene) return 'null';
  // Include scene id, scenery count, and compact representation of each placement
  const sceneryFingerprint = (scene.sceneryProps || [])
    .map((p) => `${p.instanceId}:${p.elementId}:${p.x.toFixed(2)}:${p.y.toFixed(2)}:${p.rotation}:${p.z || 0}:${p.zOrder ?? 0}:${isPlacementLocked(p) ? 1 : 0}:${p.scaleX || 1}:${p.scaleY || 1}:${p.dropShadow === false ? 0 : 1}:${p.colorLabel || ''}:${p.tag || ''}`)
    .join('|');
  const actorFingerprint = (scene.actors || [])
    .map((a) => `${a.actorId}:${a.x.toFixed(2)}:${a.y.toFixed(2)}:${a.rotation}:${a.z || 0}`)
    .join('|');
  return `${scene.id}#${sceneryFingerprint}#${actorFingerprint}`;
}

const sceneDiffCache = new Map<string, SceneDifference>();
const MAX_DIFF_CACHE_SIZE = 120;

/**
 * Returns cached SceneDifference for a pair of scenes.
 * Recalculates only when real state changes (added, removed, moved, updated).
 */
export function getCachedSceneDifference(
  prevScene: StageScene | null | undefined,
  currentScene: StageScene | null | undefined
): SceneDifference {
  if (!currentScene) {
    return computeSceneDifference(prevScene, currentScene);
  }
  const key = `${getSceneFingerprint(prevScene)}->${getSceneFingerprint(currentScene)}`;
  const cached = sceneDiffCache.get(key);
  if (cached) {
    return cached;
  }

  const result = computeSceneDifference(prevScene, currentScene);
  if (sceneDiffCache.size >= MAX_DIFF_CACHE_SIZE) {
    const firstKey = sceneDiffCache.keys().next().value;
    if (firstKey) sceneDiffCache.delete(firstKey);
  }
  sceneDiffCache.set(key, result);
  return result;
}

export function clearSceneDiffCache(): void {
  sceneDiffCache.clear();
}

/**
 * Rotates an array of stage placements around a target group center point by deltaAngle degrees (clockwise).
 * If a single placement is selected, rotates in-place around its own center without position shift.
 * When 2+ objects are selected, calculates common bounding-box center and rotates all items relative to it.
 * Snaps all resulting coordinates to the 0.5m grid.
 */
export function rotatePlacementsGroup(
  placements: StagePlacement[],
  selectedIds: string[],
  deltaAngle: number = 90,
  catalogMap?: Map<string, SceneryItem>
): StagePlacement[] {
  if (selectedIds.length === 0) return placements;

  // Single item: rotate in place without shifting position
  if (selectedIds.length === 1) {
    return placements.map((p) => {
      if (p.instanceId !== selectedIds[0]) return p;
      if (isPlacementLocked(p)) return p;
      const nextRot = (((p.rotation || 0) + deltaAngle) % 360 + 360) % 360;
      let nextZ = p.z || 0;
      if (catalogMap) {
        const item = catalogMap.get(p.elementId);
        if (item && !item.isPlatform) {
          const w = (item.width || 1) * (p.scaleX || 1);
          const d = (item.depth || 1) * (p.scaleY || 1);
          const calc = calculatePhysicalZ(p.x, p.y, placements, catalogMap, {
            width: w,
            depth: d,
            rotation: nextRot,
          });
          nextZ = calc.z;
        }
      }
      return { ...p, rotation: nextRot, z: nextZ };
    });
  }

  // 2+ items: calculate common group bounding-box center
  const targetItems = placements.filter((p) => selectedIds.includes(p.instanceId));
  if (targetItems.length === 0) return placements;

  const minX = Math.min(...targetItems.map((p) => p.x));
  const maxX = Math.max(...targetItems.map((p) => p.x));
  const minY = Math.min(...targetItems.map((p) => p.y));
  const maxY = Math.max(...targetItems.map((p) => p.y));

  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  const rad = (deltaAngle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  return placements.map((p) => {
    if (!selectedIds.includes(p.instanceId)) return p;
    if (isPlacementLocked(p)) return p;

    // Vector relative to group center
    const dx = p.x - centerX;
    const dy = p.y - centerY;

    // Clockwise rotation in theatrical stage coordinates (X: stage right, Y: upstage)
    const rotatedDx = dx * cos + dy * sin;
    const rotatedDy = -dx * sin + dy * cos;

    // Snap resulting position to 0.5m grid
    const newX = snap(centerX + rotatedDx, 0.5);
    const newY = snap(centerY + rotatedDy, 0.5);
    const nextRot = (((p.rotation || 0) + deltaAngle) % 360 + 360) % 360;

    let nextZ = p.z || 0;
    if (catalogMap) {
      const item = catalogMap.get(p.elementId);
      if (item && !item.isPlatform) {
        const w = (item.width || 1) * (p.scaleX || 1);
        const d = (item.depth || 1) * (p.scaleY || 1);
        const calc = calculatePhysicalZ(newX, newY, placements, catalogMap, {
          width: w,
          depth: d,
          rotation: nextRot,
        });
        nextZ = calc.z;
      }
    }

    return {
      ...p,
      x: newX,
      y: newY,
      rotation: nextRot,
      z: nextZ,
    };
  });
}

/**
 * Calculates axis-aligned bounding box (width and depth) for an item considering rotation.
 */
export function getPlacementAABB(p: StagePlacement, catalogMap?: Map<string, SceneryItem>) {
  const cat = catalogMap?.get(p.elementId);
  const rawW = p.customWidth || cat?.width || 1;
  const rawD = p.customDepth || cat?.depth || 1;
  const rot = p.rotation || 0;
  const rad = (rot * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const w = Math.max(0.2, rawW * cos + rawD * sin);
  const d = Math.max(0.2, rawW * sin + rawD * cos);
  return { w, d, hw: w / 2, hd: d / 2, rawW, rawD };
}

export type AlignmentType = 
  | 'left' 
  | 'center-h' 
  | 'right' 
  | 'top' 
  | 'center-v' 
  | 'bottom';

export type DistributionType = 'horizontal' | 'vertical';

/**
 * Aligns a group of 2+ selected scenery placements to their common bounding envelope:
 * - 'left': Stage Left boundary (minimum X edge)
 * - 'center-h': Horizontal Center (symmetrical X midpoint)
 * - 'right': Stage Right boundary (maximum X edge)
 * - 'top': Upstage boundary (maximum Y / back wall edge)
 * - 'center-v': Vertical Depth Center (symmetrical Y midpoint)
 * - 'bottom': Downstage boundary (minimum Y / apron edge)
 * 
 * Respects isLocked: locked objects serve as fixed spatial anchors and are never moved.
 */
export function alignPlacementsGroup(
  placements: StagePlacement[],
  selectedIds: string[],
  alignment: AlignmentType,
  catalogMap?: Map<string, SceneryItem>
): StagePlacement[] {
  if (!selectedIds || selectedIds.length < 2) return placements;

  const targetItems = placements.filter((p) => selectedIds.includes(p.instanceId));
  if (targetItems.length < 2) return placements;

  const itemBounds = new Map<string, ReturnType<typeof getPlacementAABB>>();
  targetItems.forEach((p) => {
    itemBounds.set(p.instanceId, getPlacementAABB(p, catalogMap));
  });

  // Calculate target anchor line from collective group envelope
  let targetAnchor = 0;

  if (alignment === 'left') {
    targetAnchor = Math.min(...targetItems.map((p) => p.x - (itemBounds.get(p.instanceId)?.hw || 0.5)));
  } else if (alignment === 'center-h') {
    const minL = Math.min(...targetItems.map((p) => p.x - (itemBounds.get(p.instanceId)?.hw || 0.5)));
    const maxR = Math.max(...targetItems.map((p) => p.x + (itemBounds.get(p.instanceId)?.hw || 0.5)));
    targetAnchor = (minL + maxR) / 2;
  } else if (alignment === 'right') {
    targetAnchor = Math.max(...targetItems.map((p) => p.x + (itemBounds.get(p.instanceId)?.hw || 0.5)));
  } else if (alignment === 'top') {
    targetAnchor = Math.max(...targetItems.map((p) => p.y + (itemBounds.get(p.instanceId)?.hd || 0.5)));
  } else if (alignment === 'center-v') {
    const minD = Math.min(...targetItems.map((p) => p.y - (itemBounds.get(p.instanceId)?.hd || 0.5)));
    const maxU = Math.max(...targetItems.map((p) => p.y + (itemBounds.get(p.instanceId)?.hd || 0.5)));
    targetAnchor = (minD + maxU) / 2;
  } else if (alignment === 'bottom') {
    targetAnchor = Math.min(...targetItems.map((p) => p.y - (itemBounds.get(p.instanceId)?.hd || 0.5)));
  }

  return placements.map((p) => {
    if (!selectedIds.includes(p.instanceId)) return p;
    if (p.isLocked || p.lock || p.locked) return p;

    const bounds = itemBounds.get(p.instanceId) || getPlacementAABB(p, catalogMap);
    let nextX = p.x;
    let nextY = p.y;

    if (alignment === 'left') {
      nextX = targetAnchor + bounds.hw;
    } else if (alignment === 'center-h') {
      nextX = targetAnchor;
    } else if (alignment === 'right') {
      nextX = targetAnchor - bounds.hw;
    } else if (alignment === 'top') {
      nextY = targetAnchor - bounds.hd;
    } else if (alignment === 'center-v') {
      nextY = targetAnchor;
    } else if (alignment === 'bottom') {
      nextY = targetAnchor + bounds.hd;
    }

    nextX = Number(nextX.toFixed(2));
    nextY = Number(nextY.toFixed(2));

    let nextZ = p.z || 0;
    if (catalogMap) {
      const item = catalogMap.get(p.elementId);
      if (item && !item.isPlatform) {
        const calc = calculatePhysicalZ(nextX, nextY, placements, catalogMap, {
          width: bounds.rawW,
          depth: bounds.rawD,
          rotation: p.rotation,
        });
        nextZ = calc.z;
      }
    }

    return {
      ...p,
      x: nextX,
      y: nextY,
      z: nextZ,
    };
  });
}

/**
 * Distributes 3+ selected scenery placements with professional equidistant spacing:
 * - 'horizontal': Distributes along X axis between leftmost and rightmost extremes
 * - 'vertical': Distributes along Y depth axis between downstage and upstage extremes
 * 
 * Automatically calculates gap between silhouettes; if tight/overlapping, distributes center pitch evenly.
 * Respects isLocked: locked objects are skipped and preserved in place.
 */
export function distributePlacementsGroup(
  placements: StagePlacement[],
  selectedIds: string[],
  distribution: DistributionType,
  catalogMap?: Map<string, SceneryItem>
): StagePlacement[] {
  if (!selectedIds || selectedIds.length < 3) return placements;

  const targetItems = placements.filter((p) => selectedIds.includes(p.instanceId));
  if (targetItems.length < 3) return placements;

  const itemBounds = new Map<string, ReturnType<typeof getPlacementAABB>>();
  targetItems.forEach((p) => {
    itemBounds.set(p.instanceId, getPlacementAABB(p, catalogMap));
  });

  const updatedPositions = new Map<string, { x: number; y: number }>();

  if (distribution === 'horizontal') {
    // Sort from leftmost to rightmost by center X
    const sorted = [...targetItems].sort((a, b) => a.x - b.x);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];

    const firstLeft = first.x - (itemBounds.get(first.instanceId)?.hw || 0.5);
    const lastRight = last.x + (itemBounds.get(last.instanceId)?.hw || 0.5);
    const totalSpan = lastRight - firstLeft;

    const totalWidths = sorted.reduce((sum, p) => sum + (itemBounds.get(p.instanceId)?.w || 1), 0);
    const totalGap = totalSpan - totalWidths;

    if (totalGap >= 0) {
      // Distribute equal spacing gaps between adjacent elements
      const gap = totalGap / (sorted.length - 1);
      let currentEdge = firstLeft;

      sorted.forEach((p, idx) => {
        const bw = itemBounds.get(p.instanceId)?.w || 1;
        const bhw = itemBounds.get(p.instanceId)?.hw || 0.5;
        if (idx === 0) {
          updatedPositions.set(p.instanceId, { x: p.x, y: p.y });
          currentEdge = firstLeft + bw;
        } else if (idx === sorted.length - 1) {
          updatedPositions.set(p.instanceId, { x: p.x, y: p.y });
        } else {
          const nextCenter = currentEdge + gap + bhw;
          updatedPositions.set(p.instanceId, { x: Number(nextCenter.toFixed(2)), y: p.y });
          currentEdge = nextCenter + bhw;
        }
      });
    } else {
      // Overlapping items: distribute center-to-center pitch evenly
      const startX = first.x;
      const endX = last.x;
      const step = (endX - startX) / (sorted.length - 1);

      sorted.forEach((p, idx) => {
        if (idx === 0 || idx === sorted.length - 1) {
          updatedPositions.set(p.instanceId, { x: p.x, y: p.y });
        } else {
          updatedPositions.set(p.instanceId, { x: Number((startX + idx * step).toFixed(2)), y: p.y });
        }
      });
    }
  } else {
    // Vertical distribution: from downstage (min Y) to upstage (max Y)
    const sorted = [...targetItems].sort((a, b) => a.y - b.y);
    const first = sorted[0];
    const last = sorted[sorted.length - 1];

    const firstBottom = first.y - (itemBounds.get(first.instanceId)?.hd || 0.5);
    const lastTop = last.y + (itemBounds.get(last.instanceId)?.hd || 0.5);
    const totalSpanY = lastTop - firstBottom;

    const totalDepths = sorted.reduce((sum, p) => sum + (itemBounds.get(p.instanceId)?.d || 1), 0);
    const totalGapY = totalSpanY - totalDepths;

    if (totalGapY >= 0) {
      const gapY = totalGapY / (sorted.length - 1);
      let currentEdgeY = firstBottom;

      sorted.forEach((p, idx) => {
        const bd = itemBounds.get(p.instanceId)?.d || 1;
        const bhd = itemBounds.get(p.instanceId)?.hd || 0.5;
        if (idx === 0) {
          updatedPositions.set(p.instanceId, { x: p.x, y: p.y });
          currentEdgeY = firstBottom + bd;
        } else if (idx === sorted.length - 1) {
          updatedPositions.set(p.instanceId, { x: p.x, y: p.y });
        } else {
          const nextCenterY = currentEdgeY + gapY + bhd;
          updatedPositions.set(p.instanceId, { x: p.x, y: Number(nextCenterY.toFixed(2)) });
          currentEdgeY = nextCenterY + bhd;
        }
      });
    } else {
      // Overlapping items: distribute center-to-center pitch evenly
      const startY = first.y;
      const endY = last.y;
      const stepY = (endY - startY) / (sorted.length - 1);

      sorted.forEach((p, idx) => {
        if (idx === 0 || idx === sorted.length - 1) {
          updatedPositions.set(p.instanceId, { x: p.x, y: p.y });
        } else {
          updatedPositions.set(p.instanceId, { x: p.x, y: Number((startY + idx * stepY).toFixed(2)) });
        }
      });
    }
  }

  return placements.map((p) => {
    if (!selectedIds.includes(p.instanceId)) return p;
    if (p.isLocked || p.lock || p.locked) return p;

    const newPos = updatedPositions.get(p.instanceId);
    if (!newPos) return p;

    const bounds = itemBounds.get(p.instanceId) || getPlacementAABB(p, catalogMap);
    let nextZ = p.z || 0;
    if (catalogMap) {
      const item = catalogMap.get(p.elementId);
      if (item && !item.isPlatform) {
        const calc = calculatePhysicalZ(newPos.x, newPos.y, placements, catalogMap, {
          width: bounds.rawW,
          depth: bounds.rawD,
          rotation: p.rotation,
        });
        nextZ = calc.z;
      }
    }

    return {
      ...p,
      x: newPos.x,
      y: newPos.y,
      z: nextZ,
    };
  });
}

/**
 * Sorts stage scenery placements by ascending zOrder (then physical z elevation)
 * so overlapping elements render in exact manual stacking order on the SVG stage.
 */
export function sortPlacementsByZOrder(placements: StagePlacement[]): StagePlacement[] {
  return [...placements].sort((a, b) => {
    const orderA = a.zOrder ?? 0;
    const orderB = b.zOrder ?? 0;
    if (orderA !== orderB) return orderA - orderB;
    const zA = a.z ?? 0;
    const zB = b.z ?? 0;
    return zA - zB;
  });
}

/**
 * Computes next integer zOrder when manually stepping up (+1) or down (-1).
 */
export function adjustPlacementZOrder(currentZOrder: number | undefined, delta: number): number {
  const base = Number.isFinite(currentZOrder) ? Math.round(currentZOrder as number) : 0;
  return base + delta;
}

/**
 * Groups visible stage placements by their normalized integer zOrder value.
 */
export function getZOrderIndexMap(placements: StagePlacement[]): Map<number, StagePlacement[]> {
  const map = new Map<number, StagePlacement[]>();
  for (const p of placements) {
    if (!p || p.visible === false) continue;
    const zVal = Number.isFinite(p.zOrder) ? Math.round(p.zOrder) : 0;
    const list = map.get(zVal);
    if (list) {
      list.push(p);
    } else {
      map.set(zVal, [p]);
    }
  }
  return map;
}

/**
 * Finds all other visible scenery placements sharing the same zOrder as the target item.
 */
export function findSameZOrderPeers(
  target: StagePlacement | null | undefined,
  allPlacements: StagePlacement[]
): StagePlacement[] {
  if (!target) return [];
  const targetZ = Number.isFinite(target.zOrder) ? Math.round(target.zOrder) : 0;
  return allPlacements.filter((p) => {
    if (!p || p.visible === false) return false;
    if (p.instanceId === target.instanceId) return false;
    const peerZ = Number.isFinite(p.zOrder) ? Math.round(p.zOrder) : 0;
    return peerZ === targetZ;
  });
}

/**
 * Reorders stage placements globally by moving `draggedId` to insertion slot `insertAtIndex`
 * within the current top-to-bottom visual stacking order (0 = topmost, N = bottommost).
 * Assigns contiguous unique integer zOrder values from 1 (bottommost) to N (topmost).
 */
export function reorderLayerStack(
  placements: StagePlacement[],
  draggedId: string,
  insertAtIndex: number
): {
  orderedTopToBottom: StagePlacement[];
  zOrderById: Record<string, number>;
  changedIds: string[];
} {
  const currentTopToBottom = sortPlacementsByZOrder(placements).reverse();
  const fromIndex = currentTopToBottom.findIndex((p) => p.instanceId === draggedId);

  if (fromIndex === -1 || currentTopToBottom.length === 0) {
    const fallbackMap: Record<string, number> = {};
    currentTopToBottom.forEach((p, idx) => {
      fallbackMap[p.instanceId] = currentTopToBottom.length - idx;
    });
    return {
      orderedTopToBottom: currentTopToBottom,
      zOrderById: fallbackMap,
      changedIds: [],
    };
  }

  const clampedInsert = Math.max(0, Math.min(currentTopToBottom.length, insertAtIndex));
  let adjustedTargetIndex = fromIndex < clampedInsert ? clampedInsert - 1 : clampedInsert;
  adjustedTargetIndex = Math.max(0, Math.min(currentTopToBottom.length - 1, adjustedTargetIndex));

  const nextTopToBottom = [...currentTopToBottom];
  const [movedItem] = nextTopToBottom.splice(fromIndex, 1);
  nextTopToBottom.splice(adjustedTargetIndex, 0, movedItem);

  const total = nextTopToBottom.length;
  const zOrderById: Record<string, number> = {};
  const changedIds: string[] = [];

  const updatedOrdered = nextTopToBottom.map((p, idx) => {
    const nextZOrder = total - idx; // Topmost (idx 0) -> N, Bottommost (idx N-1) -> 1
    zOrderById[p.instanceId] = nextZOrder;
    if ((p.zOrder ?? 0) !== nextZOrder) {
      changedIds.push(p.instanceId);
    }
    return {
      ...p,
      zOrder: nextZOrder,
    };
  });

  return {
    orderedTopToBottom: updatedOrdered,
    zOrderById,
    changedIds,
  };
}

export interface ScaledPlacementAABB {
  centerX: number;
  centerY: number;
  w: number;
  d: number;
  hw: number;
  hd: number;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Calculates axis-aligned bounding box in stage meters for a placement,
 * accounting for customWidth/customDepth, scaleX/scaleY, and rotation.
 */
export function getScaledPlacementAABB(
  p: StagePlacement,
  catalogMap?: Map<string, SceneryItem>
): ScaledPlacementAABB {
  const cat = catalogMap?.get(p.elementId);
  const rawW = (p.customWidth || cat?.width || 1) * (p.scaleX || 1);
  const rawD = (p.customDepth || cat?.depth || 1) * (p.scaleY || 1);
  const rot = p.rotation || 0;
  const rad = (rot * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const w = Math.max(0.2, rawW * cos + rawD * sin);
  const d = Math.max(0.2, rawW * sin + rawD * cos);
  const hw = w / 2;
  const hd = d / 2;
  return {
    centerX: p.x,
    centerY: p.y,
    w,
    d,
    hw,
    hd,
    minX: p.x - hw,
    maxX: p.x + hw,
    minY: p.y - hd,
    maxY: p.y + hd,
  };
}

export type AdjacentDirection = 'left' | 'right' | 'upstage' | 'downstage';

export interface AdjacentDistanceGuide {
  id: string;
  axis: 'x' | 'y';
  direction: AdjacentDirection;
  distance: number;
  label: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  witnessLine?: {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  };
  targetId: string;
  targetName: string;
  isFlush: boolean;
  isFallbackDiagonal?: boolean;
}

/**
 * Computes edge-to-edge distances from a dragged placement (or group of placements)
 * to the nearest visible adjacent objects along each cardinal axis (left, right, upstage, downstage).
 * Falls back to orthogonal X/Y clearances to the single closest diagonal neighbor when no
 * cardinal sightline neighbor exists.
 */
export function computeAdjacentDistanceGuides(
  activeItems: StagePlacement | StagePlacement[] | null | undefined,
  allPlacements: StagePlacement[],
  catalogMap?: Map<string, SceneryItem>,
  options?: {
    maxDistance?: number;
    groupIds?: string[];
  }
): AdjacentDistanceGuide[] {
  if (!activeItems) return [];
  const activeList = Array.isArray(activeItems) ? activeItems : [activeItems];
  if (activeList.length === 0) return [];

  const maxDistance = options?.maxDistance ?? 12;
  const excludedIds = new Set<string>(
    options?.groupIds && options.groupIds.length > 0
      ? options.groupIds
      : activeList.map((item) => item.instanceId)
  );
  // Ensure all activeItems are always excluded
  activeList.forEach((item) => excludedIds.add(item.instanceId));

  // Compute collective bounding envelope for the dragged item(s)
  let aMinX = Infinity;
  let aMaxX = -Infinity;
  let aMinY = Infinity;
  let aMaxY = -Infinity;

  for (const item of activeList) {
    const box = getScaledPlacementAABB(item, catalogMap);
    aMinX = Math.min(aMinX, box.minX);
    aMaxX = Math.max(aMaxX, box.maxX);
    aMinY = Math.min(aMinY, box.minY);
    aMaxY = Math.max(aMaxY, box.maxY);
  }

  if (!Number.isFinite(aMinX)) return [];

  const aCenterX = (aMinX + aMaxX) / 2;
  const aCenterY = (aMinY + aMaxY) / 2;

  const bestCardinal: Partial<Record<AdjacentDirection, AdjacentDistanceGuide>> = {};

  interface CandidateBox {
    placement: StagePlacement;
    box: ScaledPlacementAABB;
    name: string;
  }

  const candidates: CandidateBox[] = [];

  for (const other of allPlacements) {
    if (!other || other.visible === false) continue;
    if (excludedIds.has(other.instanceId)) continue;

    const box = getScaledPlacementAABB(other, catalogMap);
    const name = other.name || catalogMap?.get(other.elementId)?.name || 'Обʼєкт';
    candidates.push({ placement: other, box, name });

    // 1. Check horizontal corridor (overlapping Y span)
    const overlapMinY = Math.max(aMinY, box.minY);
    const overlapMaxY = Math.min(aMaxY, box.maxY);
    if (overlapMaxY - overlapMinY >= 0.01) {
      const lineY = Number(((overlapMinY + overlapMaxY) / 2).toFixed(3));

      // Neighbor is to the LEFT (-X)
      if (box.maxX <= aMinX + 0.005) {
        const rawGap = Math.max(0, aMinX - box.maxX);
        if (rawGap <= maxDistance) {
          const prev = bestCardinal.left;
          if (!prev || rawGap < prev.distance) {
            const rounded = Number(rawGap.toFixed(2));
            bestCardinal.left = {
              id: `adj-left-${other.instanceId}`,
              axis: 'x',
              direction: 'left',
              distance: rounded,
              label: `${rounded.toFixed(2)} м`,
              x1: box.maxX,
              y1: lineY,
              x2: aMinX,
              y2: lineY,
              targetId: other.instanceId,
              targetName: name,
              isFlush: rounded < 0.01,
            };
          }
        }
      }
      // Neighbor is to the RIGHT (+X)
      else if (box.minX >= aMaxX - 0.005) {
        const rawGap = Math.max(0, box.minX - aMaxX);
        if (rawGap <= maxDistance) {
          const prev = bestCardinal.right;
          if (!prev || rawGap < prev.distance) {
            const rounded = Number(rawGap.toFixed(2));
            bestCardinal.right = {
              id: `adj-right-${other.instanceId}`,
              axis: 'x',
              direction: 'right',
              distance: rounded,
              label: `${rounded.toFixed(2)} м`,
              x1: aMaxX,
              y1: lineY,
              x2: box.minX,
              y2: lineY,
              targetId: other.instanceId,
              targetName: name,
              isFlush: rounded < 0.01,
            };
          }
        }
      }
    }

    // 2. Check vertical corridor (overlapping X span)
    const overlapMinX = Math.max(aMinX, box.minX);
    const overlapMaxX = Math.min(aMaxX, box.maxX);
    if (overlapMaxX - overlapMinX >= 0.01) {
      const lineX = Number(((overlapMinX + overlapMaxX) / 2).toFixed(3));

      // Neighbor is UPSTAGE (+Y)
      if (box.minY >= aMaxY - 0.005) {
        const rawGap = Math.max(0, box.minY - aMaxY);
        if (rawGap <= maxDistance) {
          const prev = bestCardinal.upstage;
          if (!prev || rawGap < prev.distance) {
            const rounded = Number(rawGap.toFixed(2));
            bestCardinal.upstage = {
              id: `adj-upstage-${other.instanceId}`,
              axis: 'y',
              direction: 'upstage',
              distance: rounded,
              label: `${rounded.toFixed(2)} м`,
              x1: lineX,
              y1: aMaxY,
              x2: lineX,
              y2: box.minY,
              targetId: other.instanceId,
              targetName: name,
              isFlush: rounded < 0.01,
            };
          }
        }
      }
      // Neighbor is DOWNSTAGE (-Y)
      else if (box.maxY <= aMinY + 0.005) {
        const rawGap = Math.max(0, aMinY - box.maxY);
        if (rawGap <= maxDistance) {
          const prev = bestCardinal.downstage;
          if (!prev || rawGap < prev.distance) {
            const rounded = Number(rawGap.toFixed(2));
            bestCardinal.downstage = {
              id: `adj-downstage-${other.instanceId}`,
              axis: 'y',
              direction: 'downstage',
              distance: rounded,
              label: `${rounded.toFixed(2)} м`,
              x1: lineX,
              y1: box.maxY,
              x2: lineX,
              y2: aMinY,
              targetId: other.instanceId,
              targetName: name,
              isFlush: rounded < 0.01,
            };
          }
        }
      }
    }
  }

  const cardinalGuides: AdjacentDistanceGuide[] = (['left', 'right', 'upstage', 'downstage'] as AdjacentDirection[])
    .map((dir) => bestCardinal[dir])
    .filter((g): g is AdjacentDistanceGuide => Boolean(g));

  if (cardinalGuides.length > 0 || candidates.length === 0) {
    return cardinalGuides;
  }

  // 3. Diagonal fallback: find single closest non-overlapping neighbor and project X & Y clearances
  let closestCandidate: CandidateBox | null = null;
  let minEuclid = Infinity;

  for (const cand of candidates) {
    const dxGap =
      cand.box.minX > aMaxX
        ? cand.box.minX - aMaxX
        : aMinX > cand.box.maxX
        ? aMinX - cand.box.maxX
        : 0;
    const dyGap =
      cand.box.minY > aMaxY
        ? cand.box.minY - aMaxY
        : aMinY > cand.box.maxY
        ? aMinY - cand.box.maxY
        : 0;
    if (dxGap === 0 && dyGap === 0) continue; // Currently overlapping
    const dist = Math.hypot(dxGap, dyGap);
    if (dist <= maxDistance && dist < minEuclid) {
      minEuclid = dist;
      closestCandidate = cand;
    }
  }

  if (!closestCandidate) return [];

  const fallbackGuides: AdjacentDistanceGuide[] = [];
  const { placement: nPlacement, box: nBox, name: nName } = closestCandidate;

  // Horizontal orthogonal gap from active facing edge to neighbor facing edge at activeCenterY
  if (nBox.maxX < aMinX - 0.005) {
    const gapX = Number((aMinX - nBox.maxX).toFixed(2));
    fallbackGuides.push({
      id: `adj-diag-left-${nPlacement.instanceId}`,
      axis: 'x',
      direction: 'left',
      distance: gapX,
      label: `${gapX.toFixed(2)} м`,
      x1: nBox.maxX,
      y1: aCenterY,
      x2: aMinX,
      y2: aCenterY,
      witnessLine: {
        x1: nBox.maxX,
        y1: nBox.centerY,
        x2: nBox.maxX,
        y2: aCenterY,
      },
      targetId: nPlacement.instanceId,
      targetName: nName,
      isFlush: false,
      isFallbackDiagonal: true,
    });
  } else if (nBox.minX > aMaxX + 0.005) {
    const gapX = Number((nBox.minX - aMaxX).toFixed(2));
    fallbackGuides.push({
      id: `adj-diag-right-${nPlacement.instanceId}`,
      axis: 'x',
      direction: 'right',
      distance: gapX,
      label: `${gapX.toFixed(2)} м`,
      x1: aMaxX,
      y1: aCenterY,
      x2: nBox.minX,
      y2: aCenterY,
      witnessLine: {
        x1: nBox.minX,
        y1: nBox.centerY,
        x2: nBox.minX,
        y2: aCenterY,
      },
      targetId: nPlacement.instanceId,
      targetName: nName,
      isFlush: false,
      isFallbackDiagonal: true,
    });
  }

  // Vertical orthogonal gap from active facing edge to neighbor facing edge at activeCenterX
  if (nBox.minY > aMaxY + 0.005) {
    const gapY = Number((nBox.minY - aMaxY).toFixed(2));
    fallbackGuides.push({
      id: `adj-diag-upstage-${nPlacement.instanceId}`,
      axis: 'y',
      direction: 'upstage',
      distance: gapY,
      label: `${gapY.toFixed(2)} м`,
      x1: aCenterX,
      y1: aMaxY,
      x2: aCenterX,
      y2: nBox.minY,
      witnessLine: {
        x1: nBox.centerX,
        y1: nBox.minY,
        x2: aCenterX,
        y2: nBox.minY,
      },
      targetId: nPlacement.instanceId,
      targetName: nName,
      isFlush: false,
      isFallbackDiagonal: true,
    });
  } else if (nBox.maxY < aMinY - 0.005) {
    const gapY = Number((aMinY - nBox.maxY).toFixed(2));
    fallbackGuides.push({
      id: `adj-diag-downstage-${nPlacement.instanceId}`,
      axis: 'y',
      direction: 'downstage',
      distance: gapY,
      label: `${gapY.toFixed(2)} м`,
      x1: aCenterX,
      y1: nBox.maxY,
      x2: aCenterX,
      y2: aMinY,
      witnessLine: {
        x1: nBox.centerX,
        y1: nBox.maxY,
        x2: aCenterX,
        y2: nBox.maxY,
      },
      targetId: nPlacement.instanceId,
      targetName: nName,
      isFlush: false,
      isFallbackDiagonal: true,
    });
  }

  return fallbackGuides;
}

export interface DropShadowFilterOptions {
  isSelected?: boolean;
  isLight?: boolean;
  globalDropShadowsEnabled?: boolean;
  isMasterSubdued?: boolean;
}

/**
 * Computes an elevation- and height-aware CSS/SVG drop-shadow filter string
 * to enhance 2D depth perception on the stage plan.
 * Respects both per-item `placement.dropShadow` and global `globalDropShadowsEnabled`.
 */
export function computePlacementDropShadowFilter(
  placement: Pick<StagePlacement, 'z' | 'zOrder' | 'dropShadow' | 'isMaster'>,
  catalogItem?: Pick<SceneryItem, 'height' | 'isPlatform'> | null,
  options: DropShadowFilterOptions = {}
): string {
  const {
    isSelected = false,
    isLight = true,
    globalDropShadowsEnabled = true,
    isMasterSubdued = false,
  } = options;

  if (isMasterSubdued && !isSelected) {
    return 'none';
  }

  const itemShadowEnabled = placement.dropShadow !== false;
  const effectiveShadowEnabled = globalDropShadowsEnabled !== false && itemShadowEnabled;

  if (!effectiveShadowEnabled) {
    if (isSelected) {
      return isLight
        ? 'drop-shadow(0 0 8px rgba(245,158,11,0.42))'
        : 'drop-shadow(0 0 10px rgba(245,158,11,0.55))';
    }
    return 'none';
  }

  const elevation = Math.max(0, Number.isFinite(placement.z) ? (placement.z as number) : 0);
  const itemHeight = Math.max(0.05, Number.isFinite(catalogItem?.height) ? (catalogItem!.height as number) : 0.8);

  // Higher elevation (on platforms) and taller scenery cast deeper, softer 2D shadows
  const offsetX = Number(Math.min(6, 1 + elevation * 2 + Math.min(1.5, itemHeight * 0.4)).toFixed(1));
  const offsetY = Number(Math.min(12, 2 + elevation * 4.5 + Math.min(2.5, itemHeight * 0.8)).toFixed(1));
  const blur = Number(Math.min(16, 4 + elevation * 6 + Math.min(3, itemHeight * 1.1)).toFixed(1));

  const castAlpha = isLight
    ? Number(Math.min(0.28, 0.14 + elevation * 0.08 + Math.min(0.06, itemHeight * 0.02)).toFixed(2))
    : Number(Math.min(0.65, 0.36 + elevation * 0.12 + Math.min(0.1, itemHeight * 0.03)).toFixed(2));
  const contactAlpha = isLight ? 0.1 : 0.24;
  const rgb = isLight ? '28,25,23' : '0,0,0';

  const depthShadow = `drop-shadow(${offsetX}px ${offsetY}px ${blur}px rgba(${rgb},${castAlpha})) drop-shadow(0 1px 2px rgba(${rgb},${contactAlpha}))`;

  if (isSelected) {
    const haloAlpha = isLight ? 0.42 : 0.58;
    return `drop-shadow(0 0 10px rgba(245,158,11,${haloAlpha})) ${depthShadow}`;
  }

  return depthShadow;
}

export type GroupResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

export interface GroupBoundingBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  depth: number;
  centerX: number;
  centerY: number;
}

export interface GroupItemSnapshot {
  instanceId: string;
  x: number;
  y: number;
  rotation: number;
  scaleX: number;
  scaleY: number;
  isLocked: boolean;
}

/**
 * Computes the tight collective axis-aligned bounding box (in stage meters)
 * for a selection of placements, accounting for custom dimensions, scaleX/scaleY, and rotation.
 */
export function getGroupBoundingBox(
  items: StagePlacement[],
  catalogMap?: Map<string, SceneryItem>
): GroupBoundingBox | null {
  if (!items || items.length === 0) return null;

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const item of items) {
    const box = getScaledPlacementAABB(item, catalogMap);
    minX = Math.min(minX, box.minX);
    maxX = Math.max(maxX, box.maxX);
    minY = Math.min(minY, box.minY);
    maxY = Math.max(maxY, box.maxY);
  }

  if (!Number.isFinite(minX)) return null;

  return {
    minX,
    maxX,
    minY,
    maxY,
    width: maxX - minX,
    depth: maxY - minY,
    centerX: (minX + maxX) / 2,
    centerY: (minY + maxY) / 2,
  };
}

/**
 * Captures an immutable initial transform snapshot for each selected placement
 * at the beginning of a group resize or rotation gesture.
 */
export function createGroupItemSnapshots(items: StagePlacement[]): GroupItemSnapshot[] {
  return items.map((p) => ({
    instanceId: p.instanceId,
    x: p.x,
    y: p.y,
    rotation: p.rotation || 0,
    scaleX: p.scaleX || 1,
    scaleY: p.scaleY || 1,
    isLocked: Boolean(p.isLocked || p.lock || p.locked),
  }));
}

/**
 * Computes rigid-body rotation updates for all unlocked snapshots around a shared group center.
 * Uses theatrical stage clockwise rotation (+X = stage right, +Y = upstage).
 */
export function computeGroupRotationUpdates(
  snapshots: GroupItemSnapshot[],
  center: { x: number; y: number },
  deltaDeg: number
): Record<string, Partial<StagePlacement>> {
  const updates: Record<string, Partial<StagePlacement>> = {};
  const rad = (deltaDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const round2 = (n: number) => Number(n.toFixed(2)) || 0;

  for (const snap of snapshots) {
    if (snap.isLocked) continue;

    const dx = snap.x - center.x;
    const dy = snap.y - center.y;

    const rotatedDx = dx * cos + dy * sin;
    const rotatedDy = -dx * sin + dy * cos;

    const rawRot = (snap.rotation || 0) + deltaDeg;
    const normalizedRot = (((Math.round(rawRot * 10) / 10) % 360) + 360) % 360;

    updates[snap.instanceId] = {
      x: round2(center.x + rotatedDx),
      y: round2(center.y + rotatedDy),
      rotation: Number(normalizedRot.toFixed(1)) || 0,
    };
  }

  return updates;
}

export interface GroupResizeOptions {
  preserveAspect?: boolean;
  minGroupSize?: number;
  minScaleFactor?: number;
  maxScaleFactor?: number;
}

export interface GroupResizeResult {
  updates: Record<string, Partial<StagePlacement>>;
  factorX: number;
  factorY: number;
  nextWidth: number;
  nextDepth: number;
}

/**
 * Computes group resize updates around the opposite fixed anchor corner/edge.
 * - Corner handles preserve the collective aspect ratio by default (pass preserveAspect: false for free stretch).
 * - Edge handles ('n', 's', 'e', 'w') scale strictly along their axis.
 * - Accounts for each item's individual rotation so local scaleX/scaleY map cleanly onto world X/Y stretch.
 * - Respects locked items (never modifies them).
 */
export function computeGroupResizeUpdates(
  snapshots: GroupItemSnapshot[],
  startBounds: GroupBoundingBox,
  handle: GroupResizeHandle,
  pointerMeters: { x: number; y: number },
  options: GroupResizeOptions = {}
): GroupResizeResult {
  const isCorner = handle === 'nw' || handle === 'ne' || handle === 'se' || handle === 'sw';
  const preserveAspect = options.preserveAspect ?? isCorner;
  const minGroupSize = options.minGroupSize ?? 0.3;
  const minFactor = options.minScaleFactor ?? 0.25;
  const maxFactor = options.maxScaleFactor ?? 4.0;
  const round2 = (n: number) => Number(n.toFixed(2)) || 0;

  const affectsX = handle.includes('w') || handle.includes('e');
  const affectsY = handle.includes('n') || handle.includes('s');

  // Fixed anchor on the opposite side of the dragged handle (in theatrical meters: +Y is N/upstage, -Y is S/downstage)
  const anchorX = handle.includes('w')
    ? startBounds.maxX
    : handle.includes('e')
    ? startBounds.minX
    : startBounds.centerX;

  const anchorY = handle.includes('n')
    ? startBounds.minY
    : handle.includes('s')
    ? startBounds.maxY
    : startBounds.centerY;

  const baseWidth = Math.max(0.1, startBounds.width);
  const baseDepth = Math.max(0.1, startBounds.depth);

  let factorX = 1;
  let factorY = 1;

  if (affectsX) {
    const rawTargetW = handle.includes('w')
      ? anchorX - pointerMeters.x
      : pointerMeters.x - anchorX;
    const clampedW = Math.max(minGroupSize, rawTargetW);
    factorX = Math.max(minFactor, Math.min(maxFactor, clampedW / baseWidth));
  }

  if (affectsY) {
    const rawTargetD = handle.includes('n')
      ? pointerMeters.y - anchorY
      : anchorY - pointerMeters.y;
    const clampedD = Math.max(minGroupSize, rawTargetD);
    factorY = Math.max(minFactor, Math.min(maxFactor, clampedD / baseDepth));
  }

  if (isCorner && preserveAspect) {
    const uniform =
      Math.abs(factorX - 1) >= Math.abs(factorY - 1) ? factorX : factorY;
    const minUniformForSize = Math.max(minGroupSize / baseWidth, minGroupSize / baseDepth);
    const clampedUniform = Math.max(
      Math.max(minFactor, minUniformForSize),
      Math.min(maxFactor, uniform)
    );
    factorX = clampedUniform;
    factorY = clampedUniform;
  }

  const updates: Record<string, Partial<StagePlacement>> = {};

  for (const snap of snapshots) {
    if (snap.isLocked) continue;

    const newX = anchorX + (snap.x - anchorX) * factorX;
    const newY = anchorY + (snap.y - anchorY) * factorY;

    const rad = ((snap.rotation || 0) * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    const localMulX = Math.hypot(factorX * cos, factorY * sin);
    const localMulY = Math.hypot(factorX * sin, factorY * cos);

    const nextScaleX = Math.max(0.1, Math.min(5.0, (snap.scaleX || 1) * localMulX));
    const nextScaleY = Math.max(0.1, Math.min(5.0, (snap.scaleY || 1) * localMulY));

    updates[snap.instanceId] = {
      x: round2(newX),
      y: round2(newY),
      scaleX: round2(nextScaleX),
      scaleY: round2(nextScaleY),
    };
  }

  return {
    updates,
    factorX,
    factorY,
    nextWidth: round2(startBounds.width * factorX),
    nextDepth: round2(startBounds.depth * factorY),
  };
}

// ============================================================================
// COLOR LABEL & TAG VISUAL ORGANIZATION HELPERS
// ============================================================================

export interface ColorLabelPreset {
  id: string;
  name: string;
  hex: string;
}

export const COLOR_LABEL_PRESETS: ColorLabelPreset[] = [
  { id: 'cobalt', name: 'Кобальт', hex: '#2563EB' },
  { id: 'sky', name: 'Небо', hex: '#0284C7' },
  { id: 'indigo', name: 'Індиго', hex: '#4F46E5' },
  { id: 'violet', name: 'Фіолет', hex: '#7C3AED' },
  { id: 'plum', name: 'Маджента', hex: '#A21CAF' },
  { id: 'teal', name: 'Бірюза', hex: '#0D9488' },
  { id: 'forest', name: 'Хвоя', hex: '#15803D' },
  { id: 'slate', name: 'Графіт', hex: '#475569' },
];

export const DEFAULT_TAG_PRESETS: string[] = [
  'Акт I',
  'Акт II',
  'Авансцена',
  'Станки',
  'Реквізит',
  'Швидка зміна',
];

export interface StageTagSummary {
  key: string;
  tag: string;
  colorLabel?: string;
  count: number;
  instanceIds: string[];
}

/**
 * Builds an atomic batch update map to apply (or clear) a shared colorLabel / tag
 * across multiple selected scenery placements. Respects locked placements.
 */
export function buildBatchColorTagUpdates(
  targetIds: string[],
  placements: StagePlacement[],
  patch: { colorLabel?: string | null; tag?: string | null }
): {
  updates: Record<string, Partial<StagePlacement>>;
  appliedIds: string[];
  skippedLockedIds: string[];
} {
  const idSet = new Set(targetIds);
  const updates: Record<string, Partial<StagePlacement>> = {};
  const appliedIds: string[] = [];
  const skippedLockedIds: string[] = [];

  const normalizedTag =
    patch.tag === null
      ? undefined
      : patch.tag !== undefined
      ? patch.tag.trim() || undefined
      : undefined;

  const normalizedColor =
    patch.colorLabel === null
      ? undefined
      : patch.colorLabel !== undefined
      ? patch.colorLabel.trim() || undefined
      : undefined;

  for (const p of placements) {
    if (!idSet.has(p.instanceId)) continue;
    const isLocked = Boolean(p.isLocked || p.lock || p.locked);
    if (isLocked) {
      skippedLockedIds.push(p.instanceId);
      continue;
    }

    const itemPatch: Partial<StagePlacement> = {};
    if (patch.colorLabel !== undefined) {
      itemPatch.colorLabel = normalizedColor;
    }
    if (patch.tag !== undefined) {
      itemPatch.tag = normalizedTag;
    }

    if (Object.keys(itemPatch).length > 0) {
      updates[p.instanceId] = itemPatch;
      appliedIds.push(p.instanceId);
    }
  }

  return { updates, appliedIds, skippedLockedIds };
}

/**
 * Aggregates existing tags and color labels on the stage for quick selection and visual legend.
 */
export function collectStageTagsSummary(placements: StagePlacement[]): StageTagSummary[] {
  const groups = new Map<string, StageTagSummary>();

  for (const p of placements) {
    const cleanTag = p.tag?.trim() || '';
    const cleanColor = p.colorLabel?.trim() || '';
    if (!cleanTag && !cleanColor) continue;

    const key = cleanTag ? `tag:${cleanTag.toLowerCase()}` : `color:${cleanColor.toLowerCase()}`;
    const existing = groups.get(key);
    if (existing) {
      existing.count += 1;
      existing.instanceIds.push(p.instanceId);
      if (!existing.colorLabel && cleanColor) {
        existing.colorLabel = cleanColor;
      }
    } else {
      groups.set(key, {
        key,
        tag: cleanTag,
        colorLabel: cleanColor || undefined,
        count: 1,
        instanceIds: [p.instanceId],
      });
    }
  }

  return Array.from(groups.values()).sort((a, b) => b.count - a.count);
}

// ============================================================================
// MARQUEE (RECTANGLE BOX) MULTI-SELECTION HELPERS
// ============================================================================

export interface MarqueeRect {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Normalizes any two corner points (in stage meters) into an ordered MarqueeRect.
 */
export function normalizeMarqueeRect(a: Point, b: Point): MarqueeRect {
  return {
    minX: Math.min(a.x, b.x),
    maxX: Math.max(a.x, b.x),
    minY: Math.min(a.y, b.y),
    maxY: Math.max(a.y, b.y),
  };
}

/**
 * Checks whether a placement's rotated footprint intersects a marquee rectangle
 * in theatrical stage meter coordinates using exact SAT polygon intersection.
 */
export function doesPlacementIntersectMarquee(
  placement: StagePlacement,
  marquee: MarqueeRect,
  catalogMap?: Map<string, SceneryItem>
): boolean {
  const cat = catalogMap?.get(placement.elementId);
  const width = Math.max(0.15, (placement.customWidth || cat?.width || 1) * (placement.scaleX || 1));
  const depth = Math.max(0.15, (placement.customDepth || cat?.depth || 1) * (placement.scaleY || 1));
  const itemPoly = getRotatedCorners(
    placement.x,
    placement.y,
    width,
    depth,
    placement.rotation || 0
  );

  // Guard degenerate zero-area marquee points by treating min size >= 1e-4
  const eps = 1e-4;
  const maxX = Math.max(marquee.maxX, marquee.minX + eps);
  const maxY = Math.max(marquee.maxY, marquee.minY + eps);
  const marqueePoly: Point[] = [
    { x: marquee.minX, y: marquee.minY },
    { x: maxX, y: marquee.minY },
    { x: maxX, y: maxY },
    { x: marquee.minX, y: maxY },
  ];

  return doPolygonsIntersect(itemPoly, marqueePoly);
}

export interface FindMarqueeOptions {
  layers?: LayerVisibility;
  sceneDiff?: SceneDifference;
  highlightedDiff?: { instanceId: string; type: 'added' | 'removed' | 'moved' } | null;
  excludeLocked?: boolean;
}

/**
 * Returns instanceIds of all visible stage placements intersecting the marquee rectangle.
 * Respects placement.visible, category layer filters, Master/Scene layer toggles, and showOnlyChanges.
 */
export function findPlacementsInMarqueeRect(
  startMeters: Point,
  endMeters: Point,
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  options: FindMarqueeOptions = {}
): string[] {
  const { layers, sceneDiff, highlightedDiff, excludeLocked = false } = options;
  const rect = normalizeMarqueeRect(startMeters, endMeters);
  const selected: string[] = [];

  for (const placement of placements) {
    if (!placement || placement.visible === false) continue;

    const item = catalogMap.get(placement.elementId);
    if (!item) continue;

    const isItemLocked = Boolean(placement.isLocked || placement.lock || placement.locked);
    if (excludeLocked && isItemLocked) continue;

    if (layers) {
      if (!isCategoryVisibleInLayers(item.category, layers)) continue;
      if (layers.masterLayer === false && placement.isMaster) continue;
      if (layers.sceneLayer === false && !placement.isMaster) continue;

      if (layers.showOnlyChanges) {
        const isDiffHighlighted = !isItemLocked && highlightedDiff?.instanceId === placement.instanceId;
        const isMoved =
          !isItemLocked &&
          ((layers.showChanges &&
            Boolean(sceneDiff?.sceneryMoved.some((m) => m.to.instanceId === placement.instanceId))) ||
            (isDiffHighlighted && highlightedDiff?.type === 'moved'));
        const isAdded =
          !isItemLocked &&
          ((layers.showChanges &&
            Boolean(sceneDiff?.sceneryAdded.some((a) => a.instanceId === placement.instanceId))) ||
            (isDiffHighlighted && highlightedDiff?.type === 'added'));
        if (!isMoved && !isAdded) continue;
      }
    }

    if (doesPlacementIntersectMarquee(placement, rect, catalogMap)) {
      selected.push(placement.instanceId);
    }
  }

  return selected;
}

/**
 * Combines newly matched marquee IDs with an existing base selection when additive (Shift/Ctrl/Meta) is active.
 */
export function mergeMarqueeSelection(
  matchedIds: string[],
  baseIds: string[] = [],
  additive: boolean = false
): string[] {
  if (!additive) {
    return Array.from(new Set(matchedIds));
  }
  const merged = new Set<string>(baseIds);
  for (const id of matchedIds) {
    merged.add(id);
  }
  return Array.from(merged);
}


