import { SceneryItem, StageDimensions, StagePlacement } from '../types';
import { PhysicsSafetySettings } from '../types/settings';
import {
  BoundaryViolation,
  ClearanceCorridor,
  PlacementActionGuardResult,
  PlatformLoadReport,
  StageBoundaryZone,
  StageSafetyReport,
} from '../types/safety';
import {
  calculatePhysicalZ,
  checkItemCollides,
  doPolygonsIntersect,
  findNearestFreePosition,
  getRotatedCorners,
  getScaledPlacementAABB,
  isPlacementLocked,
} from './geometry';

const MAX_SAFETY_CACHE_SIZE = 24;
const safetyReportCache = new Map<string, StageSafetyReport>();

export function clearSafetyReportCache(): void {
  safetyReportCache.clear();
}

export function isItemLoadBearing(item: SceneryItem | undefined): boolean {
  if (!item) return false;
  return Boolean(item.isLoadBearing || item.isPlatform || item.category === 'structure');
}

export function getDefaultMaxLoadKg(
  item: SceneryItem | undefined,
  placement?: Pick<StagePlacement, 'customWidth' | 'customDepth' | 'scaleX' | 'scaleY'>
): number {
  if (item?.maxLoadKg !== undefined && Number.isFinite(item.maxLoadKg) && item.maxLoadKg > 0) {
    return Math.round(item.maxLoadKg);
  }
  if (!isItemLoadBearing(item)) return 0;

  const w = (placement?.customWidth || item?.width || 1) * (placement?.scaleX || 1);
  const d = (placement?.customDepth || item?.depth || 1) * (placement?.scaleY || 1);
  const areaSqM = Math.max(0.25, w * d);
  // Theatrical stage deck standard (~250 kg/m², clamped safely between 180 kg and 1500 kg)
  return Math.max(180, Math.min(1500, Math.round(areaSqM * 250)));
}

export function computeSafetyCacheKey(
  placements: StagePlacement[],
  dimensions: StageDimensions,
  settings: PhysicsSafetySettings,
  forceClearanceCheck: boolean = false
): string {
  const placementsSig = placements
    .filter(Boolean)
    .map(
      (p) =>
        `${p.instanceId}:${p.elementId}:${p.x.toFixed(2)}:${p.y.toFixed(2)}:${(p.z || 0).toFixed(2)}:${Math.round(p.rotation || 0)}:${(p.scaleX || 1).toFixed(2)}:${(p.scaleY || 1).toFixed(2)}:${p.customWidth ?? ''}:${p.customDepth ?? ''}:${p.ignoredSafetyFlags?.overload ? 1 : 0}:${p.ignoredSafetyFlags?.boundary ? 1 : 0}`
    )
    .join('|');

  const dimsSig = `${dimensions.width}:${dimensions.depth}:${dimensions.prosceniumWidth}:${dimensions.wingsWidth}:${dimensions.apronDepth}:${dimensions.rearDepth}:${dimensions.maxTotalWeightKg ?? ''}:${dimensions.maxHeightZ ?? ''}`;
  const settingsSig = `${settings.masterEnabled ? 1 : 0}:${settings.loadCalculationEnabled ? 1 : 0}:${settings.stageLimitsEnabled ? 1 : 0}:${settings.boundaryWarningsEnabled ? 1 : 0}:${settings.clearanceCheckEnabled || forceClearanceCheck ? 1 : 0}:${settings.minClearanceMeters.toFixed(2)}`;

  return `${settingsSig}#${dimsSig}#${placementsSig}`;
}

interface ClearanceSliceResult {
  minWidth: number;
  blockingIds: string[];
}

function measureAxisCorridorClearance(
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  axis: 'vertical' | 'horizontal',
  centerCoord: number,
  spanStart: number,
  spanEnd: number,
  requiredWidth: number
): ClearanceSliceResult {
  const halfBand = requiredWidth; // inspect within +/- requiredWidth of corridor centerline
  const bandMin = centerCoord - halfBand;
  const bandMax = centerCoord + halfBand;

  interface BoxItem {
    id: string;
    longMin: number;
    longMax: number;
    crossMin: number;
    crossMax: number;
  }

  const obstacles: BoxItem[] = [];
  const breakpoints = new Set<number>([spanStart, spanEnd]);

  for (const p of placements) {
    if (!p) continue;
    const cat = catalogMap.get(p.elementId);
    if (cat?.category === 'lighting') continue;
    // Thin textile legs/backdrops along perimeter or low flat carpets <= 0.05m don't block walk paths
    if (cat && cat.height <= 0.05) continue;

    const aabb = getScaledPlacementAABB(p, catalogMap);
    const longMin = axis === 'vertical' ? aabb.minY : aabb.minX;
    const longMax = axis === 'vertical' ? aabb.maxY : aabb.maxX;
    const crossMin = axis === 'vertical' ? aabb.minX : aabb.minY;
    const crossMax = axis === 'vertical' ? aabb.maxX : aabb.maxY;

    if (longMax <= spanStart + 0.02 || longMin >= spanEnd - 0.02) continue;
    if (crossMax <= bandMin + 0.02 || crossMin >= bandMax - 0.02) continue;

    obstacles.push({
      id: p.instanceId,
      longMin: Math.max(spanStart, longMin),
      longMax: Math.min(spanEnd, longMax),
      crossMin,
      crossMax,
    });
    breakpoints.add(Math.max(spanStart, longMin));
    breakpoints.add(Math.min(spanEnd, longMax));
  }

  if (obstacles.length === 0) {
    return { minWidth: Number((halfBand * 2).toFixed(2)), blockingIds: [] };
  }

  const sortedPts = Array.from(breakpoints).sort((a, b) => a - b);
  let globalMinGap = halfBand * 2;
  const blockingSet = new Set<string>();

  for (let i = 0; i < sortedPts.length - 1; i++) {
    const segMid = (sortedPts[i] + sortedPts[i + 1]) / 2;
    if (sortedPts[i + 1] - sortedPts[i] < 0.02) continue;

    const active = obstacles.filter((o) => o.longMin <= segMid && o.longMax >= segMid);
    if (active.length === 0) continue;

    // Merge blocked cross-axis intervals inside [bandMin, bandMax]
    const intervals = active
      .map((o) => ({
        id: o.id,
        start: Math.max(bandMin, o.crossMin),
        end: Math.min(bandMax, o.crossMax),
      }))
      .filter((iv) => iv.end > iv.start)
      .sort((a, b) => a.start - b.start);

    let cursor = bandMin;
    let widestFreeGapInSlice = 0;
    for (const iv of intervals) {
      if (iv.start > cursor) {
        widestFreeGapInSlice = Math.max(widestFreeGapInSlice, iv.start - cursor);
      }
      cursor = Math.max(cursor, iv.end);
    }
    if (bandMax > cursor) {
      widestFreeGapInSlice = Math.max(widestFreeGapInSlice, bandMax - cursor);
    }

    if (widestFreeGapInSlice < globalMinGap) {
      globalMinGap = widestFreeGapInSlice;
    }

    if (widestFreeGapInSlice < requiredWidth - 0.01) {
      // Only attribute obstacles that intrude into the core +/- requiredWidth/2 passage
      const coreMin = centerCoord - requiredWidth / 2;
      const coreMax = centerCoord + requiredWidth / 2;
      for (const o of active) {
        if (o.crossMax > coreMin && o.crossMin < coreMax) {
          blockingSet.add(o.id);
        }
      }
      if (blockingSet.size === 0) {
        active.forEach((o) => blockingSet.add(o.id));
      }
    }
  }

  return {
    minWidth: Number(Math.max(0, globalMinGap).toFixed(2)),
    blockingIds: Array.from(blockingSet),
  };
}

export function computeClearanceCorridors(
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  dimensions: StageDimensions,
  minClearanceMeters: number
): ClearanceCorridor[] {
  const halfW = dimensions.width / 2;
  const depth = Math.max(2, dimensions.depth);

  const defs: Array<{
    id: string;
    axisLabel: ClearanceCorridor['axis'];
    label: string;
    axis: 'vertical' | 'horizontal';
    center: number;
    spanStart: number;
    spanEnd: number;
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }> = [
    {
      id: 'corridor-cl',
      axisLabel: 'center-line',
      label: 'Центральний прохід (CL)',
      axis: 'vertical',
      center: 0,
      spanStart: 0.2,
      spanEnd: Math.max(0.5, depth - 0.2),
      x1: 0,
      y1: 0.2,
      x2: 0,
      y2: Math.max(0.5, depth - 0.2),
    },
    {
      id: 'corridor-pl',
      axisLabel: 'plaster-line',
      label: 'Поперечний прохід біля порталу (PL)',
      axis: 'horizontal',
      center: 0.6,
      spanStart: -halfW,
      spanEnd: halfW,
      x1: -halfW,
      y1: 0.6,
      x2: halfW,
      y2: 0.6,
    },
    {
      id: 'corridor-wing-l',
      axisLabel: 'wing-left',
      label: 'Ліва куліса (вхід)',
      axis: 'vertical',
      center: -halfW,
      spanStart: 0.2,
      spanEnd: Math.max(0.5, depth - 0.2),
      x1: -halfW,
      y1: 0.2,
      x2: -halfW,
      y2: Math.max(0.5, depth - 0.2),
    },
    {
      id: 'corridor-wing-r',
      axisLabel: 'wing-right',
      label: 'Права куліса (вхід)',
      axis: 'vertical',
      center: halfW,
      spanStart: 0.2,
      spanEnd: Math.max(0.5, depth - 0.2),
      x1: halfW,
      y1: 0.2,
      x2: halfW,
      y2: Math.max(0.5, depth - 0.2),
    },
  ];

  return defs.map((d) => {
    const res = measureAxisCorridorClearance(
      placements,
      catalogMap,
      d.axis,
      d.center,
      d.spanStart,
      d.spanEnd,
      minClearanceMeters
    );
    return {
      id: d.id,
      axis: d.axisLabel,
      label: d.label,
      x1: d.x1,
      y1: d.y1,
      x2: d.x2,
      y2: d.y2,
      requiredWidthMeters: minClearanceMeters,
      actualMinWidthMeters: res.minWidth,
      isBlocked: res.minWidth < minClearanceMeters - 0.01,
      blockingInstanceIds: res.blockingIds,
    };
  });
}

/**
 * Computes comprehensive lazy physics & safety report with deterministic caching.
 * Recomputes only when visible placements, stage dimensions, or safety settings change.
 */
export function computeStageSafetyReport(
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  dimensions: StageDimensions,
  settings: PhysicsSafetySettings,
  options: { forceClearanceCheck?: boolean } = {}
): StageSafetyReport {
  const forceClearance = Boolean(options.forceClearanceCheck);
  const cacheKey = computeSafetyCacheKey(placements, dimensions, settings, forceClearance);

  const cached = safetyReportCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  if (!settings.masterEnabled) {
    const disabledReport: StageSafetyReport = {
      cacheKey,
      computedAt: Date.now(),
      totalStageWeightKg: 0,
      maxTotalWeightKg: dimensions.maxTotalWeightKg ?? null,
      maxStageElevationZ: 0,
      maxHeightZ: dimensions.maxHeightZ ?? null,
      weightLimitExceeded: false,
      heightLimitExceeded: false,
      overloadedPlatforms: [],
      platformLoadsById: {},
      boundaryViolations: [],
      clearanceCorridors: [],
      hasBlockingViolation: false,
    };
    cacheReport(cacheKey, disabledReport);
    return disabledReport;
  }

  // Layer/object visual visibility must never remove physical scenery from safety checks
  const visiblePlacements = placements.filter(
    (p) => p && catalogMap.get(p.elementId)?.category !== 'lighting'
  );

  let totalStageWeightKg = 0;
  let maxStageElevationZ = 0;

  for (const p of visiblePlacements) {
    const cat = catalogMap.get(p.elementId);
    totalStageWeightKg += Math.max(0, Number(cat?.weight) || 0);
    const topZ = (p.z || 0) + Math.max(0, Number(cat?.height) || 0);
    if (topZ > maxStageElevationZ) {
      maxStageElevationZ = topZ;
    }
  }
  totalStageWeightKg = Math.round(totalStageWeightKg);
  maxStageElevationZ = Number(maxStageElevationZ.toFixed(2));

  // 1. Platform Load Calculation
  const platformLoadsById: Record<string, PlatformLoadReport> = {};
  const overloadedPlatforms: PlatformLoadReport[] = [];

  if (settings.loadCalculationEnabled) {
    const platforms = visiblePlacements
      .map((p) => {
        const cat = catalogMap.get(p.elementId);
        if (!isItemLoadBearing(cat)) return null;
        const platH = cat?.platformHeight ?? cat?.height ?? 0.4;
        const topZ = (p.z || 0) + platH;
        const corners = getRotatedCorners(
          p.x,
          p.y,
          (p.customWidth || cat?.width || 1) * (p.scaleX || 1),
          (p.customDepth || cat?.depth || 1) * (p.scaleY || 1),
          p.rotation || 0
        );
        return {
          placement: p,
          cat,
          topZ,
          corners,
          maxLoadKg: getDefaultMaxLoadKg(cat, p),
          currentLoadKg: 0,
          supportedInstanceIds: [] as string[],
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null)
      .sort((a, b) => b.topZ - a.topZ); // Prefer highest supporting platform when stacked

    for (const p of visiblePlacements) {
      const cat = catalogMap.get(p.elementId);
      const weight = Math.max(0, Number(cat?.weight) || 0);
      if (weight <= 0) continue;

      const itemZ = p.z || 0;
      const itemCorners = getRotatedCorners(
        p.x,
        p.y,
        (p.customWidth || cat?.width || 1) * (p.scaleX || 1),
        (p.customDepth || cat?.depth || 1) * (p.scaleY || 1),
        p.rotation || 0
      );

      for (const plat of platforms) {
        if (plat.placement.instanceId === p.instanceId) continue;
        // Item rests on top surface of this platform
        if (itemZ >= plat.topZ - 0.12 && itemZ <= plat.topZ + 0.18) {
          if (doPolygonsIntersect(itemCorners, plat.corners)) {
            plat.currentLoadKg += weight;
            plat.supportedInstanceIds.push(p.instanceId);
            break;
          }
        }
      }
    }

    for (const plat of platforms) {
      const currentLoadKg = Math.round(plat.currentLoadKg);
      const maxLoadKg = Math.max(1, plat.maxLoadKg);
      const isOverloaded = currentLoadKg > maxLoadKg;
      const report: PlatformLoadReport = {
        platformInstanceId: plat.placement.instanceId,
        platformName: plat.placement.name || plat.cat?.name || 'Станок',
        maxLoadKg,
        currentLoadKg,
        utilizationRatio: Number((currentLoadKg / maxLoadKg).toFixed(2)),
        isOverloaded,
        supportedInstanceIds: plat.supportedInstanceIds,
        isIgnored: Boolean(plat.placement.ignoredSafetyFlags?.overload),
      };
      platformLoadsById[plat.placement.instanceId] = report;
      if (isOverloaded) {
        overloadedPlatforms.push(report);
      }
    }
  }

  // 2. Stage Weight & Height Limits
  const maxTotalWeightKg =
    typeof dimensions.maxTotalWeightKg === 'number' && dimensions.maxTotalWeightKg > 0
      ? dimensions.maxTotalWeightKg
      : null;
  const maxHeightZ =
    typeof dimensions.maxHeightZ === 'number' && dimensions.maxHeightZ > 0
      ? dimensions.maxHeightZ
      : null;

  const weightLimitExceeded = Boolean(
    settings.stageLimitsEnabled && maxTotalWeightKg !== null && totalStageWeightKg > maxTotalWeightKg
  );
  const heightLimitExceeded = Boolean(
    settings.stageLimitsEnabled && maxHeightZ !== null && maxStageElevationZ > maxHeightZ
  );

  // 3. Stage Boundary Warnings (proscenium, wings, rear, apron)
  const boundaryViolations: BoundaryViolation[] = [];
  if (settings.boundaryWarningsEnabled) {
    const halfActingW = dimensions.width / 2;
    const halfWingsTotalW = halfActingW + (dimensions.wingsWidth || 0);
    const halfProscenium = (dimensions.prosceniumWidth || dimensions.width * 0.85) / 2;
    const maxUpstageY = dimensions.depth + (dimensions.rearDepth || 0);
    const minDownstageY = -(dimensions.apronDepth || 0);

    for (const p of visiblePlacements) {
      if (p.ignoredSafetyFlags?.boundary) continue;
      const cat = catalogMap.get(p.elementId);
      const aabb = getScaledPlacementAABB(p, catalogMap);
      const zones: StageBoundaryZone[] = [];
      let overflow = 0;

      if (aabb.minX < -halfWingsTotalW - 0.02) {
        zones.push('wings-left');
        overflow = Math.max(overflow, -halfWingsTotalW - aabb.minX);
      }
      if (aabb.maxX > halfWingsTotalW + 0.02) {
        zones.push('wings-right');
        overflow = Math.max(overflow, aabb.maxX - halfWingsTotalW);
      }
      if (aabb.maxY > maxUpstageY + 0.02) {
        zones.push('upstage-rear');
        overflow = Math.max(overflow, aabb.maxY - maxUpstageY);
      }
      if (aabb.minY < minDownstageY - 0.02) {
        zones.push('apron');
        overflow = Math.max(overflow, minDownstageY - aabb.minY);
      }
      // Proscenium opening interference check near Plaster Line (Y in [-0.2, 0.8])
      if (
        cat?.category !== 'textile' &&
        aabb.minY < 0.8 &&
        aabb.maxY > -0.2 &&
        (aabb.minX < -halfProscenium - 0.05 && aabb.maxX > -halfProscenium + 0.05 ||
          aabb.maxX > halfProscenium + 0.05 && aabb.minX < halfProscenium - 0.05)
      ) {
        zones.push('proscenium');
        overflow = Math.max(overflow, 0.1);
      }

      if (zones.length > 0) {
        boundaryViolations.push({
          instanceId: p.instanceId,
          itemName: p.name || cat?.name || 'Об’єкт',
          violatedZones: zones,
          overflowMeters: Number(overflow.toFixed(2)),
        });
      }
    }
  }

  // 4. Clearance Check (lazy: runs only if enabled or explicitly triggered)
  const clearanceCorridors =
    settings.clearanceCheckEnabled || forceClearance
      ? computeClearanceCorridors(
          visiblePlacements,
          catalogMap,
          dimensions,
          settings.minClearanceMeters
        )
      : [];

  const report: StageSafetyReport = {
    cacheKey,
    computedAt: Date.now(),
    totalStageWeightKg,
    maxTotalWeightKg,
    maxStageElevationZ,
    maxHeightZ,
    weightLimitExceeded,
    heightLimitExceeded,
    overloadedPlatforms,
    platformLoadsById,
    boundaryViolations,
    clearanceCorridors,
    hasBlockingViolation: weightLimitExceeded || heightLimitExceeded,
  };

  cacheReport(cacheKey, report);
  return report;
}

function cacheReport(key: string, report: StageSafetyReport): void {
  if (safetyReportCache.size >= MAX_SAFETY_CACHE_SIZE) {
    const firstKey = safetyReportCache.keys().next().value;
    if (firstKey) safetyReportCache.delete(firstKey);
  }
  safetyReportCache.set(key, report);
}

/**
 * Guards adding or modifying an object against hard stage weight/height limits.
 */
export function guardPlacementLimit(
  candidateItem: SceneryItem | undefined,
  candidateZ: number,
  currentPlacements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  dimensions: StageDimensions,
  settings: PhysicsSafetySettings,
  existingInstanceId?: string
): PlacementActionGuardResult {
  if (!settings.masterEnabled || !settings.stageLimitsEnabled || !candidateItem || candidateItem.category === 'lighting') {
    return { allowed: true, severity: 'info', code: 'ok' };
  }

  // Height Z check
  if (typeof dimensions.maxHeightZ === 'number' && dimensions.maxHeightZ > 0) {
    const candidateTopZ = Number(((candidateZ || 0) + (candidateItem.height || 0)).toFixed(2));
    if (candidateTopZ > dimensions.maxHeightZ) {
      return {
        allowed: false,
        severity: 'blocking',
        code: 'stage-height-exceeded',
        reason: `Перевищено максимальну висоту сцени (${candidateTopZ} м > ${dimensions.maxHeightZ} м).`,
      };
    }
  }

  // Total Stage Weight check (only when adding new item, not when moving existing)
  if (!existingInstanceId && typeof dimensions.maxTotalWeightKg === 'number' && dimensions.maxTotalWeightKg > 0) {
    const currentWeight = currentPlacements.reduce(
      (acc, p) => acc + (catalogMap.get(p.elementId)?.weight || 0),
      0
    );
    const nextWeight = Math.round(currentWeight + (candidateItem.weight || 0));
    if (nextWeight > dimensions.maxTotalWeightKg) {
      return {
        allowed: false,
        severity: 'blocking',
        code: 'stage-weight-exceeded',
        reason: `Перевищено ліміт ваги сцени (${nextWeight} кг > ${dimensions.maxTotalWeightKg} кг).`,
      };
    }
  }

  return { allowed: true, severity: 'info', code: 'ok' };
}

export interface CollisionSeparationResult {
  ok: boolean;
  reason?: 'not-found' | 'locked' | 'lighting' | 'no-space' | 'safety-violation';
  x?: number;
  y?: number;
  z?: number;
  message: string;
}

/**
 * Resolves a collision for a single stage placement and validates admissibility:
 * 1) Never moves locked objects;
 * 2) Guarantees resulting footprint has zero remaining collisions;
 * 3) Respects stage boundaries, Z-height limits, and load-bearing platform capacities.
 */
export function resolveSafeCollisionSeparation(
  instanceId: string,
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  dimensions: StageDimensions,
  settings: PhysicsSafetySettings
): CollisionSeparationResult {
  const target = placements.find((p) => p.instanceId === instanceId);
  if (!target) {
    return { ok: false, reason: 'not-found', message: 'Обʼєкт не знайдено на сцені.' };
  }

  if (isPlacementLocked(target)) {
    return {
      ok: false,
      reason: 'locked',
      message: `Обʼєкт «${target.name || 'Декорація'}» заблокований — спершу розблокуйте (L).`,
    };
  }

  const catItem = catalogMap.get(target.elementId);
  if (catItem?.category === 'lighting') {
    return {
      ok: false,
      reason: 'lighting',
      message: 'Світлові зони не створюють фізичних колізій.',
    };
  }

  const candW = (target.customWidth || catItem?.width || 1) * (target.scaleX || 1);
  const candD = (target.customDepth || catItem?.depth || 1) * (target.scaleY || 1);

  const pos = findNearestFreePosition(
    {
      width: candW,
      depth: candD,
      rotation: target.rotation || 0,
      isPlatform: Boolean(catItem?.isPlatform),
      instanceId: target.instanceId,
    },
    target.x,
    target.y,
    placements,
    catalogMap,
    dimensions.width,
    dimensions.depth,
    dimensions.apronDepth ?? 1.5
  );

  if (!pos.resolved) {
    return {
      ok: false,
      reason: 'no-space',
      message: 'Не знайдено безпечного вільного місця в межах планшета сцени.',
    };
  }

  // Re-verify zero residual collisions at the resolved coordinate
  const residualCheck = checkItemCollides(
    {
      x: pos.x,
      y: pos.y,
      z: target.z,
      width: candW,
      depth: candD,
      rotation: target.rotation || 0,
      isPlatform: Boolean(catItem?.isPlatform),
      instanceId: target.instanceId,
    },
    placements,
    catalogMap
  );
  if (residualCheck.collides) {
    return {
      ok: false,
      reason: 'no-space',
      message: 'Усі сусідні позиції зайняті іншими декораціями.',
    };
  }

  // Compute physical Z stacking at destination & validate height limit
  let nextZ = target.z || 0;
  if (catItem && !catItem.isPlatform) {
    const { z: physicalZ } = calculatePhysicalZ(pos.x, pos.y, placements, catalogMap, {
      width: candW,
      depth: candD,
      rotation: target.rotation || 0,
    });
    nextZ = physicalZ;
  }

  const limitGuard = guardPlacementLimit(
    catItem,
    nextZ,
    placements,
    catalogMap,
    dimensions,
    settings,
    target.instanceId
  );
  if (!limitGuard.allowed) {
    return {
      ok: false,
      reason: 'safety-violation',
      message: limitGuard.reason || 'Переміщення порушує фізичні обмеження сцени.',
    };
  }

  // Validate post-move stage safety report (boundaries & platform load)
  const simulatedPlacements = placements.map((p) =>
    p.instanceId === instanceId ? { ...p, x: pos.x, y: pos.y, z: nextZ } : p
  );
  const simulatedReport = computeStageSafetyReport(
    simulatedPlacements,
    catalogMap,
    dimensions,
    settings
  );

  const hasTargetBoundaryViolation = simulatedReport.boundaryViolations.some(
    (bv) => bv.instanceId === instanceId
  );
  if (hasTargetBoundaryViolation) {
    return {
      ok: false,
      reason: 'safety-violation',
      message: 'Вільна позиція виходить за допустимі межі планшета сцени.',
    };
  }

  const causedPlatformOverload = simulatedReport.overloadedPlatforms.some(
    (plat) => !plat.isIgnored && plat.supportedInstanceIds.includes(instanceId)
  );
  if (causedPlatformOverload) {
    return {
      ok: false,
      reason: 'safety-violation',
      message: 'Переміщення на вибраний поміст перевищує його допустиме навантаження.',
    };
  }

  return {
    ok: true,
    x: pos.x,
    y: pos.y,
    z: nextZ,
    message: `Обʼєкт безпечно розведено (X: ${pos.x}м, Y: ${pos.y}м)`,
  };
}

