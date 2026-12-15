import {
  ElementCategory,
  LayerVisibility,
  Point,
  SceneryItem,
  StagePlacement,
} from '../types';
import { getRotatedCorners } from './geometry';
import { isCategoryVisibleInLayers, normalizeElementCategory } from './layerVisibility';

export function isLightingItem(
  item?: Pick<SceneryItem, 'category'> | null
): boolean {
  return item?.category === 'lighting';
}

export function getLightingBeamColor(
  placement: StagePlacement,
  item?: SceneryItem | null
): string {
  return placement.customColor || item?.color || '#FACC15';
}

export function isLightingRadiusVisible(layers?: LayerVisibility): boolean {
  if (!layers) return true;
  if (!isCategoryVisibleInLayers('lighting', layers)) return false;
  return layers.lightingRadius !== false;
}

/**
 * Builds an oriented convex polygon approximating either a rectangle/line
 * or a circular/elliptical spotlight footprint in stage meters.
 */
export function getPlacementFootprintPolygon(
  placement: StagePlacement,
  item: SceneryItem,
  circleSegments: number = 24
): Point[] {
  const width = Math.max(0.05, (placement.customWidth || item.width || 1) * (placement.scaleX || 1));
  const depth = Math.max(0.05, (placement.customDepth || item.depth || 1) * (placement.scaleY || 1));
  const rotDeg = placement.rotation || 0;

  if (item.shape !== 'circle') {
    return getRotatedCorners(placement.x, placement.y, width, depth, rotDeg);
  }

  const rx = width / 2;
  const ry = depth / 2;
  const rad = (rotDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const pts: Point[] = [];

  for (let i = 0; i < circleSegments; i++) {
    const theta = (2 * Math.PI * i) / circleSegments;
    const lx = rx * Math.cos(theta);
    const ly = ry * Math.sin(theta);
    pts.push({
      x: placement.x + (lx * cos - ly * sin),
      y: placement.y + (lx * sin + ly * cos),
    });
  }

  return pts;
}

/**
 * Builds a counter-clockwise convex polygon approximating a circle in stage meters.
 */
export function getCirclePolygon(
  cx: number,
  cy: number,
  radius: number,
  segments: number = 32
): Point[] {
  const r = Math.max(0.05, radius);
  const pts: Point[] = [];
  for (let i = 0; i < segments; i++) {
    const theta = (2 * Math.PI * i) / segments;
    pts.push({
      x: cx + r * Math.cos(theta),
      y: cy + r * Math.sin(theta),
    });
  }
  return pts;
}

function polygonSignedArea(poly: Point[]): number {
  let area = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    area += a.x * b.y - b.x * a.y;
  }
  return area / 2;
}

function polygonCentroid(poly: Point[]): Point {
  if (poly.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const pt of poly) {
    sx += pt.x;
    sy += pt.y;
  }
  return { x: sx / poly.length, y: sy / poly.length };
}

function ensureCCW(poly: Point[]): Point[] {
  if (poly.length < 3) return poly;
  return polygonSignedArea(poly) < 0 ? [...poly].reverse() : poly;
}

/**
 * Exact Sutherland-Hodgman convex polygon clipping.
 * Returns the intersection polygon in stage meter coordinates, or [] if disjoint.
 */
export function intersectConvexPolygons(
  subjectInput: Point[],
  clipInput: Point[]
): Point[] {
  if (subjectInput.length < 3 || clipInput.length < 3) return [];

  let output = ensureCCW(subjectInput);
  const clip = ensureCCW(clipInput);

  const isInside = (p: Point, edgeStart: Point, edgeEnd: Point) =>
    (edgeEnd.x - edgeStart.x) * (p.y - edgeStart.y) -
      (edgeEnd.y - edgeStart.y) * (p.x - edgeStart.x) >=
    -1e-9;

  const computeIntersection = (
    a: Point,
    b: Point,
    edgeStart: Point,
    edgeEnd: Point
  ): Point => {
    const dcX = edgeStart.x - edgeEnd.x;
    const dcY = edgeStart.y - edgeEnd.y;
    const dpX = a.x - b.x;
    const dpY = a.y - b.y;
    const n1 = edgeStart.x * edgeEnd.y - edgeStart.y * edgeEnd.x;
    const n2 = a.x * b.y - a.y * b.x;
    const denom = dcX * dpY - dcY * dpX;

    if (Math.abs(denom) < 1e-10) {
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    }

    return {
      x: (n1 * dpX - n2 * dcX) / denom,
      y: (n1 * dpY - n2 * dcY) / denom,
    };
  };

  for (let i = 0; i < clip.length; i++) {
    const edgeStart = clip[i];
    const edgeEnd = clip[(i + 1) % clip.length];
    const inputList = output;
    output = [];

    if (inputList.length === 0) break;

    let prev = inputList[inputList.length - 1];
    for (const curr of inputList) {
      if (isInside(curr, edgeStart, edgeEnd)) {
        if (!isInside(prev, edgeStart, edgeEnd)) {
          output.push(computeIntersection(prev, curr, edgeStart, edgeEnd));
        }
        output.push(curr);
      } else if (isInside(prev, edgeStart, edgeEnd)) {
        output.push(computeIntersection(prev, curr, edgeStart, edgeEnd));
      }
      prev = curr;
    }
  }

  if (output.length < 3) return [];
  if (Math.abs(polygonSignedArea(output)) < 1e-4) return [];
  return output;
}

/**
 * Exact analytical intersection area of two circles with radii r1, r2 and center distance d.
 */
export function computeCircleIntersectionArea(
  r1: number,
  r2: number,
  dist: number
): number {
  if (r1 <= 0 || r2 <= 0) return 0;
  if (dist >= r1 + r2) return 0;
  if (dist <= Math.abs(r1 - r2)) {
    const minR = Math.min(r1, r2);
    return Math.PI * minR * minR;
  }

  const r1Sq = r1 * r1;
  const r2Sq = r2 * r2;
  const dSq = dist * dist;

  const cos1 = Math.max(-1, Math.min(1, (dSq + r1Sq - r2Sq) / (2 * dist * r1)));
  const cos2 = Math.max(-1, Math.min(1, (dSq + r2Sq - r1Sq) / (2 * dist * r2)));

  const part1 = r1Sq * Math.acos(cos1);
  const part2 = r2Sq * Math.acos(cos2);
  const part3 = 0.5 * Math.sqrt(
    Math.max(0, (-dist + r1 + r2) * (dist + r1 - r2) * (dist - r1 + r2) * (dist + r1 + r2))
  );

  return Math.max(0, part1 + part2 - part3);
}

export interface LightingPropIntersection {
  lightId: string;
  propId: string;
  lightName: string;
  propName: string;
  propCategory: ElementCategory;
  beamColor: string;
  polygon: Point[];
  overlapAreaSqM: number;
}

export interface IlluminatedPropSummary {
  propId: string;
  propName: string;
  category: ElementCategory;
  overlapAreaSqM: number;
}

export interface IlluminatingLightSummary {
  lightId: string;
  lightName: string;
  beamColor: string;
}

export interface LightingAnalysisResult {
  intersections: LightingPropIntersection[];
  illuminatedPropsByLightId: Map<string, IlluminatedPropSummary[]>;
  lightsByPropId: Map<string, IlluminatingLightSummary[]>;
  illuminatedPropIds: Set<string>;
}

export interface LightingRadiusCircle {
  instanceId: string;
  name: string;
  fixtureX: number;
  fixtureY: number;
  centerX: number;
  centerY: number;
  radius: number;
  beamOffset: number;
  rotationDeg: number;
  beamColor: string;
  opacity: number;
  isMaster: boolean;
}

export interface LightingCircleOverlap {
  lightAId: string;
  lightBId: string;
  lightAName: string;
  lightBName: string;
  colorA: string;
  colorB: string;
  polygon: Point[];
  centroid: Point;
  overlapAreaSqM: number;
}

export interface LightingCircleOverlapSummary {
  otherLightId: string;
  otherLightName: string;
  otherBeamColor: string;
  overlapAreaSqM: number;
}

export interface LightingRadiusAnalysisResult {
  circles: LightingRadiusCircle[];
  circlesById: Map<string, LightingRadiusCircle>;
  lightOverlaps: LightingCircleOverlap[];
  overlapsByLightId: Map<string, LightingCircleOverlapSummary[]>;
  propOverlaps: LightingPropIntersection[];
  propHitsByLightId: Map<string, IlluminatedPropSummary[]>;
  lightsByPropId: Map<string, IlluminatingLightSummary[]>;
}

/**
 * Computes the effective circular illumination radius and forward-aimed beam center
 * for a lighting placement based on its coordinates, rotation, scale, and radius settings.
 * Forward rotation convention matches StageCanvas: 0° = +Y (upstage), 90° = +X (stage left/right).
 */
export function getSpotlightRadiusSpec(
  placement: StagePlacement,
  item: SceneryItem
): LightingRadiusCircle {
  const avgScale = Math.max(0.1, ((placement.scaleX || 1) + (placement.scaleY || 1)) / 2);

  let radius: number;
  if (typeof placement.lightRadius === 'number' && Number.isFinite(placement.lightRadius) && placement.lightRadius > 0) {
    radius = placement.lightRadius;
  } else if (placement.customWidth !== undefined || placement.customDepth !== undefined) {
    const w = (placement.customWidth || item.width || 1) * (placement.scaleX || 1);
    const d = (placement.customDepth || item.depth || 1) * (placement.scaleY || 1);
    radius = Math.max(w, d) / 2;
  } else if (typeof item.defaultLightRadius === 'number' && item.defaultLightRadius > 0) {
    radius = item.defaultLightRadius * avgScale;
  } else {
    const w = (item.width || 1) * (placement.scaleX || 1);
    const d = (item.depth || 1) * (placement.scaleY || 1);
    radius = Math.max(w, d) / 2;
  }

  const clampedRadius = Number(Math.max(0.2, radius).toFixed(3));
  const rawOffset =
    typeof placement.lightBeamOffset === 'number' && Number.isFinite(placement.lightBeamOffset)
      ? placement.lightBeamOffset
      : item.defaultBeamOffset ?? 0;
  const beamOffset = Number(Math.max(0, rawOffset).toFixed(3));

  const rotationDeg = placement.rotation || 0;
  const rad = (rotationDeg * Math.PI) / 180;
  const centerX = Number((placement.x + Math.sin(rad) * beamOffset).toFixed(4));
  const centerY = Number((placement.y + Math.cos(rad) * beamOffset).toFixed(4));

  return {
    instanceId: placement.instanceId,
    name: placement.name || item.name,
    fixtureX: placement.x,
    fixtureY: placement.y,
    centerX,
    centerY,
    radius: clampedRadius,
    beamOffset,
    rotationDeg,
    beamColor: getLightingBeamColor(placement, item),
    opacity: placement.opacity ?? 1,
    isMaster: Boolean(placement.isMaster),
  };
}

/**
 * Computes all geometric intersections between visible lighting zones (spotlights)
 * and visible non-lighting scenery/props on the stage.
 */
export function computeLightingIntersections(
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  layers?: LayerVisibility
): LightingAnalysisResult {
  const intersections: LightingPropIntersection[] = [];
  const illuminatedPropsByLightId = new Map<string, IlluminatedPropSummary[]>();
  const lightsByPropId = new Map<string, IlluminatingLightSummary[]>();
  const illuminatedPropIds = new Set<string>();

  const isVisible = (placement: StagePlacement, item?: SceneryItem): boolean => {
    if (!item || placement.visible === false) return false;
    if (!layers) return true;
    if (!isCategoryVisibleInLayers(item.category, layers)) return false;
    if (layers.masterLayer === false && placement.isMaster) return false;
    if (layers.sceneLayer === false && !placement.isMaster) return false;
    return true;
  };

  const lightNodes: Array<{
    placement: StagePlacement;
    item: SceneryItem;
    poly: Point[];
    beamColor: string;
    name: string;
  }> = [];

  const propNodes: Array<{
    placement: StagePlacement;
    item: SceneryItem;
    poly: Point[];
    category: ElementCategory;
    name: string;
  }> = [];

  for (const placement of placements) {
    const item = catalogMap.get(placement.elementId);
    if (!isVisible(placement, item) || !item) continue;

    if (isLightingItem(item)) {
      lightNodes.push({
        placement,
        item,
        poly: getPlacementFootprintPolygon(placement, item, 24),
        beamColor: getLightingBeamColor(placement, item),
        name: placement.name || item.name,
      });
    } else {
      propNodes.push({
        placement,
        item,
        poly: getPlacementFootprintPolygon(placement, item, 16),
        category: normalizeElementCategory(item.category),
        name: placement.name || item.name,
      });
    }
  }

  for (const light of lightNodes) {
    const lightId = light.placement.instanceId;
    const hitList: IlluminatedPropSummary[] = [];

    for (const prop of propNodes) {
      const overlapPoly = intersectConvexPolygons(prop.poly, light.poly);
      if (overlapPoly.length < 3) continue;

      const area = Number(Math.abs(polygonSignedArea(overlapPoly)).toFixed(2));
      const propId = prop.placement.instanceId;

      intersections.push({
        lightId,
        propId,
        lightName: light.name,
        propName: prop.name,
        propCategory: prop.category,
        beamColor: light.beamColor,
        polygon: overlapPoly,
        overlapAreaSqM: area,
      });

      hitList.push({
        propId,
        propName: prop.name,
        category: prop.category,
        overlapAreaSqM: area,
      });

      illuminatedPropIds.add(propId);
      const existingLights = lightsByPropId.get(propId) || [];
      existingLights.push({
        lightId,
        lightName: light.name,
        beamColor: light.beamColor,
      });
      lightsByPropId.set(propId, existingLights);
    }

    if (hitList.length > 0) {
      illuminatedPropsByLightId.set(lightId, hitList);
    }
  }

  return {
    intersections,
    illuminatedPropsByLightId,
    lightsByPropId,
    illuminatedPropIds,
  };
}

/**
 * Computes semi-transparent lighting radius circles for all visible spotlights,
 * pairwise spotlight-to-spotlight overlap lenses, and props inside each radius circle.
 */
export function computeLightingRadiusOverlaps(
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  layers?: LayerVisibility
): LightingRadiusAnalysisResult {
  const circles: LightingRadiusCircle[] = [];
  const circlesById = new Map<string, LightingRadiusCircle>();
  const lightOverlaps: LightingCircleOverlap[] = [];
  const overlapsByLightId = new Map<string, LightingCircleOverlapSummary[]>();
  const propOverlaps: LightingPropIntersection[] = [];
  const propHitsByLightId = new Map<string, IlluminatedPropSummary[]>();
  const lightsByPropId = new Map<string, IlluminatingLightSummary[]>();

  if (!isLightingRadiusVisible(layers)) {
    return {
      circles,
      circlesById,
      lightOverlaps,
      overlapsByLightId,
      propOverlaps,
      propHitsByLightId,
      lightsByPropId,
    };
  }

  const isVisible = (placement: StagePlacement, item?: SceneryItem): boolean => {
    if (!item || placement.visible === false) return false;
    if (!layers) return true;
    if (!isCategoryVisibleInLayers(item.category, layers)) return false;
    if (layers.masterLayer === false && placement.isMaster) return false;
    if (layers.sceneLayer === false && !placement.isMaster) return false;
    return true;
  };

  const circlePolys: Point[][] = [];
  const propNodes: Array<{
    placement: StagePlacement;
    poly: Point[];
    category: ElementCategory;
    name: string;
  }> = [];

  for (const placement of placements) {
    const item = catalogMap.get(placement.elementId);
    if (!isVisible(placement, item) || !item) continue;

    if (isLightingItem(item)) {
      const spec = getSpotlightRadiusSpec(placement, item);
      circles.push(spec);
      circlesById.set(spec.instanceId, spec);
      circlePolys.push(getCirclePolygon(spec.centerX, spec.centerY, spec.radius, 32));
    } else {
      propNodes.push({
        placement,
        poly: getPlacementFootprintPolygon(placement, item, 16),
        category: normalizeElementCategory(item.category),
        name: placement.name || item.name,
      });
    }
  }

  // 1. Pairwise spotlight-to-spotlight radius overlaps
  for (let i = 0; i < circles.length; i++) {
    for (let j = i + 1; j < circles.length; j++) {
      const a = circles[i];
      const b = circles[j];
      const dist = Math.hypot(b.centerX - a.centerX, b.centerY - a.centerY);
      if (dist >= a.radius + b.radius - 1e-4) continue;

      const overlapPoly = intersectConvexPolygons(circlePolys[i], circlePolys[j]);
      if (overlapPoly.length < 3) continue;

      const exactArea = Number(computeCircleIntersectionArea(a.radius, b.radius, dist).toFixed(2));
      if (exactArea <= 0) continue;

      const overlap: LightingCircleOverlap = {
        lightAId: a.instanceId,
        lightBId: b.instanceId,
        lightAName: a.name,
        lightBName: b.name,
        colorA: a.beamColor,
        colorB: b.beamColor,
        polygon: overlapPoly,
        centroid: polygonCentroid(overlapPoly),
        overlapAreaSqM: exactArea,
      };
      lightOverlaps.push(overlap);

      const listA = overlapsByLightId.get(a.instanceId) || [];
      listA.push({
        otherLightId: b.instanceId,
        otherLightName: b.name,
        otherBeamColor: b.beamColor,
        overlapAreaSqM: exactArea,
      });
      overlapsByLightId.set(a.instanceId, listA);

      const listB = overlapsByLightId.get(b.instanceId) || [];
      listB.push({
        otherLightId: a.instanceId,
        otherLightName: a.name,
        otherBeamColor: a.beamColor,
        overlapAreaSqM: exactArea,
      });
      overlapsByLightId.set(b.instanceId, listB);
    }
  }

  // 2. Props falling within each spotlight's radius circle
  for (let i = 0; i < circles.length; i++) {
    const light = circles[i];
    const lightPoly = circlePolys[i];
    const hits: IlluminatedPropSummary[] = [];

    for (const prop of propNodes) {
      const overlapPoly = intersectConvexPolygons(prop.poly, lightPoly);
      if (overlapPoly.length < 3) continue;

      const area = Number(Math.abs(polygonSignedArea(overlapPoly)).toFixed(2));
      const propId = prop.placement.instanceId;

      propOverlaps.push({
        lightId: light.instanceId,
        propId,
        lightName: light.name,
        propName: prop.name,
        propCategory: prop.category,
        beamColor: light.beamColor,
        polygon: overlapPoly,
        overlapAreaSqM: area,
      });

      hits.push({
        propId,
        propName: prop.name,
        category: prop.category,
        overlapAreaSqM: area,
      });

      const existingLights = lightsByPropId.get(propId) || [];
      existingLights.push({
        lightId: light.instanceId,
        lightName: light.name,
        beamColor: light.beamColor,
      });
      lightsByPropId.set(propId, existingLights);
    }

    if (hits.length > 0) {
      propHitsByLightId.set(light.instanceId, hits);
    }
  }

  return {
    circles,
    circlesById,
    lightOverlaps,
    overlapsByLightId,
    propOverlaps,
    propHitsByLightId,
    lightsByPropId,
  };
}
