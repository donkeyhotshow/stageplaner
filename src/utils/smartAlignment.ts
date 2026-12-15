import { StageDimensions, StagePlacement, SceneryItem } from '../types';

export interface SmartGuide {
  id: string;
  type: 'x' | 'y';
  pos: number;
  start: number;
  end: number;
  label: string;
  category?: 'axis-cl' | 'axis-pl' | 'axis-stage' | 'object' | 'spacing';
  targetId?: string;
  targetName?: string;
  alignmentType?: 'center' | 'min' | 'max' | 'flush' | 'spacing' | 'edge-min' | 'edge-max';
  contactPoints?: { x: number; y: number }[];
  spacingData?: {
    distance: number;
    intervalStart: number;
    intervalEnd: number;
    crossPos: number;
  };
}

/**
 * Calculates exact axis-aligned bounding box for any scenery item,
 * accurately projecting rotated rectangles for any angle (0° - 360°).
 */
export function getPlacementBounds(
  placement: StagePlacement | undefined,
  catalogMap: Map<string, SceneryItem>
) {
  if (!placement) return { w: 1, d: 1, hw: 0.5, hd: 0.5, rawW: 1, rawD: 1 };
  const cat = catalogMap.get(placement.elementId);
  const rawW = placement.customWidth || cat?.width || 1;
  const rawD = placement.customDepth || cat?.depth || 1;
  const rot = placement.rotation || 0;
  const rotRad = (rot * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rotRad));
  const sin = Math.abs(Math.sin(rotRad));
  const w = Math.max(0.2, rawW * cos + rawD * sin);
  const d = Math.max(0.2, rawW * sin + rawD * cos);
  return { w, d, hw: w / 2, hd: d / 2, rawW, rawD };
}

/**
 * Professional Smart Alignment Engine:
 * Computes magnetic snapping and visual guidelines for:
 * 1. Stage Center Line (CL, X = 0.00m)
 * 2. Stage Plaster Line (PL, Y = 0.00m)
 * 3. Architectural stage lines (Quarter lines, stage boundary, apron edge, midstage, back wall)
 * 4. Relative to other scenery items (center-to-center, edge-to-edge, flush contact)
 * 5. Equidistant spacing distribution (smart spacing brackets)
 */
export function computeSmartSnap(
  candidateX: number,
  candidateY: number,
  draggingId: string,
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  dimensions: StageDimensions,
  threshold = 0.16
): { snappedX: number; snappedY: number; guides: SmartGuide[] } {
  let snappedX = candidateX;
  let snappedY = candidateY;
  const guides: SmartGuide[] = [];

  const dragPlacement = placements.find((p) => p.instanceId === draggingId);
  const dragBounds = getPlacementBounds(dragPlacement, catalogMap);
  const hw = dragBounds.hw;
  const hd = dragBounds.hd;

  const halfW = dimensions.width / 2;
  const apron = dimensions.apronDepth || 1.5;
  const depth = dimensions.depth;

  const xCandidates = [
    { pt: candidateX, offset: 0, edge: 'center' as const },
    { pt: candidateX - hw, offset: -hw, edge: 'min' as const },
    { pt: candidateX + hw, offset: hw, edge: 'max' as const },
  ];

  const yCandidates = [
    { pt: candidateY, offset: 0, edge: 'center' as const },
    { pt: candidateY - hd, offset: -hd, edge: 'min' as const },
    { pt: candidateY + hd, offset: hd, edge: 'max' as const },
  ];

  interface XTarget {
    pos: number;
    label: string;
    category: 'axis-cl' | 'axis-stage' | 'object';
    targetEdge: 'center' | 'min' | 'max';
    priority: number;
    targetId?: string;
    targetName?: string;
    otherY?: number;
    otherHd?: number;
  }

  interface YTarget {
    pos: number;
    label: string;
    category: 'axis-pl' | 'axis-stage' | 'object';
    targetEdge: 'center' | 'min' | 'max';
    priority: number;
    targetId?: string;
    targetName?: string;
    otherX?: number;
    otherHw?: number;
  }

  const xTargets: XTarget[] = [
    { pos: 0, label: 'CL 0.00м', category: 'axis-cl', targetEdge: 'center', priority: 1 },
    { pos: -halfW / 2, label: `¼ Ліва (${(-halfW / 2).toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'center', priority: 2 },
    { pos: halfW / 2, label: `¼ Права (+${(halfW / 2).toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'center', priority: 2 },
    { pos: -halfW, label: `Ліва лінія (${(-halfW).toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'min', priority: 2 },
    { pos: halfW, label: `Права лінія (+${halfW.toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'max', priority: 2 },
  ];

  if (dimensions.prosceniumWidth && Math.abs(dimensions.prosceniumWidth - dimensions.width) > 0.4) {
    const pW2 = dimensions.prosceniumWidth / 2;
    xTargets.push(
      { pos: -pW2, label: `Дзеркало L (${(-pW2).toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'min', priority: 2 },
      { pos: pW2, label: `Дзеркало R (+${pW2.toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'max', priority: 2 }
    );
  }

  const yTargets: YTarget[] = [
    { pos: 0, label: 'PL 0.00м', category: 'axis-pl', targetEdge: 'center', priority: 1 },
    { pos: -apron, label: `Авансцена (-${apron.toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'min', priority: 2 },
    { pos: depth / 2, label: `Середина сцени (${(depth / 2).toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'center', priority: 2 },
    { pos: depth, label: `Задня лінія (+${depth.toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'max', priority: 2 },
  ];

  if (dimensions.rearDepth && dimensions.rearDepth > 0) {
    const rearY = depth + dimensions.rearDepth;
    yTargets.push({ pos: rearY, label: `Арьєрсцена (+${rearY.toFixed(2)}м)`, category: 'axis-stage', targetEdge: 'max', priority: 2 });
  }

  const otherItemsData: { id: string; name: string; x: number; y: number; bounds: ReturnType<typeof getPlacementBounds> }[] = [];

  placements.forEach((other) => {
    if (other.instanceId === draggingId) return;
    const oBounds = getPlacementBounds(other, catalogMap);
    const oName = other.name || catalogMap.get(other.elementId)?.name || 'обʼєкт';
    otherItemsData.push({ id: other.instanceId, name: oName, x: other.x, y: other.y, bounds: oBounds });

    xTargets.push(
      {
        pos: other.x,
        label: `${oName} (центр)`,
        category: 'object',
        targetEdge: 'center',
        priority: 3,
        targetId: other.instanceId,
        targetName: oName,
        otherY: other.y,
        otherHd: oBounds.hd,
      },
      {
        pos: other.x - oBounds.hw,
        label: `${oName} (лівий край)`,
        category: 'object',
        targetEdge: 'min',
        priority: 3,
        targetId: other.instanceId,
        targetName: oName,
        otherY: other.y,
        otherHd: oBounds.hd,
      },
      {
        pos: other.x + oBounds.hw,
        label: `${oName} (правий край)`,
        category: 'object',
        targetEdge: 'max',
        priority: 3,
        targetId: other.instanceId,
        targetName: oName,
        otherY: other.y,
        otherHd: oBounds.hd,
      }
    );

    yTargets.push(
      {
        pos: other.y,
        label: `${oName} (центр)`,
        category: 'object',
        targetEdge: 'center',
        priority: 3,
        targetId: other.instanceId,
        targetName: oName,
        otherX: other.x,
        otherHw: oBounds.hw,
      },
      {
        pos: other.y - oBounds.hd,
        label: `${oName} (передній край)`,
        category: 'object',
        targetEdge: 'min',
        priority: 3,
        targetId: other.instanceId,
        targetName: oName,
        otherX: other.x,
        otherHw: oBounds.hw,
      },
      {
        pos: other.y + oBounds.hd,
        label: `${oName} (задній край)`,
        category: 'object',
        targetEdge: 'max',
        priority: 3,
        targetId: other.instanceId,
        targetName: oName,
        otherX: other.x,
        otherHw: oBounds.hw,
      }
    );
  });

  let bestDistX = Infinity;
  let bestTargetX: XTarget | null = null;
  let bestCandidateX: (typeof xCandidates)[0] | null = null;

  for (const c of xCandidates) {
    for (const t of xTargets) {
      const dist = Math.abs(c.pt - t.pos);
      if (dist <= threshold) {
        const isBetter =
          dist < bestDistX - 0.03 ||
          (Math.abs(dist - bestDistX) <= 0.03 && bestTargetX && t.priority < bestTargetX.priority) ||
          dist < bestDistX;
        if (isBetter) {
          bestDistX = dist;
          bestTargetX = t;
          bestCandidateX = c;
        }
      }
    }
  }

  if (bestTargetX && bestCandidateX) {
    snappedX = bestTargetX.pos - bestCandidateX.offset;

    let guideLabel = bestTargetX.label;
    let alignmentType: SmartGuide['alignmentType'] = 'center';

    if (bestTargetX.category === 'axis-cl') {
      alignmentType = bestCandidateX.edge === 'center' ? 'center' : bestCandidateX.edge === 'min' ? 'edge-min' : 'edge-max';
      guideLabel = bestCandidateX.edge === 'center' ? 'CL 0.00м (Центр)' : bestCandidateX.edge === 'min' ? 'CL 0.00м (Лівий край)' : 'CL 0.00м (Правий край)';
    } else if (bestTargetX.category === 'object' && bestTargetX.targetName) {
      const name = bestTargetX.targetName;
      if (bestCandidateX.edge === 'center' && bestTargetX.targetEdge === 'center') {
        guideLabel = `${name}: центр-в-центр`;
        alignmentType = 'center';
      } else if (bestCandidateX.edge === 'min' && bestTargetX.targetEdge === 'min') {
        guideLabel = `${name}: по лівому краю`;
        alignmentType = 'edge-min';
      } else if (bestCandidateX.edge === 'max' && bestTargetX.targetEdge === 'max') {
        guideLabel = `${name}: по правому краю`;
        alignmentType = 'edge-max';
      } else if (bestCandidateX.edge === 'min' && bestTargetX.targetEdge === 'max') {
        guideLabel = `${name}: стик край-у-край`;
        alignmentType = 'flush';
      } else if (bestCandidateX.edge === 'max' && bestTargetX.targetEdge === 'min') {
        guideLabel = `${name}: стик край-у-край`;
        alignmentType = 'flush';
      } else {
        guideLabel = `${name}: вирівнювання`;
      }
    }

    let start = -apron - 0.5;
    let end = depth + 0.8;
    let contactPoints: { x: number; y: number }[] | undefined;

    if (bestTargetX.category === 'object' && bestTargetX.otherY !== undefined && bestTargetX.otherHd !== undefined) {
      start = Math.min(candidateY - hd, bestTargetX.otherY - bestTargetX.otherHd) - 0.4;
      end = Math.max(candidateY + hd, bestTargetX.otherY + bestTargetX.otherHd) + 0.4;
      contactPoints = [
        { x: bestTargetX.pos, y: candidateY },
        { x: bestTargetX.pos, y: bestTargetX.otherY },
      ];
    }

    guides.push({
      id: `guide-x-${bestTargetX.pos.toFixed(2)}-${bestTargetX.category}`,
      type: 'x',
      pos: bestTargetX.pos,
      start,
      end,
      label: guideLabel,
      category: bestTargetX.category,
      targetId: bestTargetX.targetId,
      targetName: bestTargetX.targetName,
      alignmentType,
      contactPoints,
    });
  }

  if (!bestTargetX || bestTargetX.category !== 'object') {
    const nearbyItems = otherItemsData.filter((item) => Math.abs(item.y - candidateY) <= Math.max(dragBounds.d * 2, 2.5));
    const leftNeighbors = nearbyItems.filter((item) => item.x + item.bounds.hw <= candidateX - hw + 0.05);
    const rightNeighbors = nearbyItems.filter((item) => item.x - item.bounds.hw >= candidateX + hw - 0.05);

    if (leftNeighbors.length > 0 && rightNeighbors.length > 0) {
      const closestLeft = leftNeighbors.reduce((prev, curr) => (curr.x > prev.x ? curr : prev));
      const closestRight = rightNeighbors.reduce((prev, curr) => (curr.x < prev.x ? curr : prev));

      const leftRightEdge = closestLeft.x + closestLeft.bounds.hw;
      const rightLeftEdge = closestRight.x - closestRight.bounds.hw;
      const candidateLeft = candidateX - hw;
      const candidateRight = candidateX + hw;

      const gapLeft = candidateLeft - leftRightEdge;
      const gapRight = rightLeftEdge - candidateRight;

      if (gapLeft > 0.2 && gapRight > 0.2) {
        const targetCenterX = (leftRightEdge + rightLeftEdge) / 2;
        if (Math.abs(candidateX - targetCenterX) <= threshold) {
          snappedX = targetCenterX;
          const equalGap = rightLeftEdge - (targetCenterX + hw);
          guides.push({
            id: `guide-spacing-x-${targetCenterX.toFixed(2)}`,
            type: 'x',
            pos: targetCenterX,
            start: Math.min(candidateY, closestLeft.y, closestRight.y) - 0.3,
            end: Math.max(candidateY, closestLeft.y, closestRight.y) + 0.3,
            label: `↔ ${equalGap.toFixed(2)}м = ${equalGap.toFixed(2)}м`,
            category: 'spacing',
            alignmentType: 'spacing',
            spacingData: {
              distance: equalGap,
              intervalStart: leftRightEdge,
              intervalEnd: rightLeftEdge,
              crossPos: candidateY,
            },
          });
        }
      }
    }
  }

  let bestDistY = Infinity;
  let bestTargetY: YTarget | null = null;
  let bestCandidateY: (typeof yCandidates)[0] | null = null;

  for (const c of yCandidates) {
    for (const t of yTargets) {
      const dist = Math.abs(c.pt - t.pos);
      if (dist <= threshold) {
        const isBetter =
          dist < bestDistY - 0.03 ||
          (Math.abs(dist - bestDistY) <= 0.03 && bestTargetY && t.priority < bestTargetY.priority) ||
          dist < bestDistY;
        if (isBetter) {
          bestDistY = dist;
          bestTargetY = t;
          bestCandidateY = c;
        }
      }
    }
  }

  if (bestTargetY && bestCandidateY) {
    snappedY = bestTargetY.pos - bestCandidateY.offset;

    let guideLabel = bestTargetY.label;
    let alignmentType: SmartGuide['alignmentType'] = 'center';

    if (bestTargetY.category === 'axis-pl') {
      alignmentType = bestCandidateY.edge === 'center' ? 'center' : bestCandidateY.edge === 'min' ? 'edge-min' : 'edge-max';
      guideLabel = bestCandidateY.edge === 'center' ? 'PL 0.00м (Червона лінія)' : bestCandidateY.edge === 'min' ? 'PL 0.00м (По рампі)' : 'PL 0.00м (Задня грань)';
    } else if (bestTargetY.category === 'object' && bestTargetY.targetName) {
      const name = bestTargetY.targetName;
      if (bestCandidateY.edge === 'center' && bestTargetY.targetEdge === 'center') {
        guideLabel = `${name}: центр-в-центр`;
        alignmentType = 'center';
      } else if (bestCandidateY.edge === 'min' && bestTargetY.targetEdge === 'min') {
        guideLabel = `${name}: по передньому краю`;
        alignmentType = 'edge-min';
      } else if (bestCandidateY.edge === 'max' && bestTargetY.targetEdge === 'max') {
        guideLabel = `${name}: по задньому краю`;
        alignmentType = 'edge-max';
      } else if (bestCandidateY.edge === 'min' && bestTargetY.targetEdge === 'max') {
        guideLabel = `${name}: стик перед-зад`;
        alignmentType = 'flush';
      } else if (bestCandidateY.edge === 'max' && bestTargetY.targetEdge === 'min') {
        guideLabel = `${name}: стик зад-перед`;
        alignmentType = 'flush';
      } else {
        guideLabel = `${name}: вирівнювання`;
      }
    }

    let start = -halfW - 1;
    let end = halfW + 1;
    let contactPoints: { x: number; y: number }[] | undefined;

    if (bestTargetY.category === 'object' && bestTargetY.otherX !== undefined && bestTargetY.otherHw !== undefined) {
      start = Math.min(candidateX - hw, bestTargetY.otherX - bestTargetY.otherHw) - 0.4;
      end = Math.max(candidateX + hw, bestTargetY.otherX + bestTargetY.otherHw) + 0.4;
      contactPoints = [
        { x: candidateX, y: bestTargetY.pos },
        { x: bestTargetY.otherX, y: bestTargetY.pos },
      ];
    }

    guides.push({
      id: `guide-y-${bestTargetY.pos.toFixed(2)}-${bestTargetY.category}`,
      type: 'y',
      pos: bestTargetY.pos,
      start,
      end,
      label: guideLabel,
      category: bestTargetY.category,
      targetId: bestTargetY.targetId,
      targetName: bestTargetY.targetName,
      alignmentType,
      contactPoints,
    });
  }

  return { snappedX, snappedY, guides };
}

/**
 * Group Smart Alignment Engine:
 * Snaps multi-selected object bounding box to Stage Axes & unselected scenery.
 */
export function computeGroupSmartSnap(
  dx: number,
  dy: number,
  groupIds: string[],
  groupStartPositions: { [id: string]: { x: number; y: number } },
  placements: StagePlacement[],
  catalogMap: Map<string, SceneryItem>,
  dimensions: StageDimensions,
  threshold = 0.16
): { effectiveDx: number; effectiveDy: number; guides: SmartGuide[] } {
  let effectiveDx = dx;
  let effectiveDy = dy;
  const guides: SmartGuide[] = [];

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  groupIds.forEach((id) => {
    const pos = groupStartPositions[id];
    const p = placements.find((item) => item.instanceId === id);
    if (!pos || !p) return;
    const bounds = getPlacementBounds(p, catalogMap);
    minX = Math.min(minX, pos.x - bounds.hw);
    maxX = Math.max(maxX, pos.x + bounds.hw);
    minY = Math.min(minY, pos.y - bounds.hd);
    maxY = Math.max(maxY, pos.y + bounds.hd);
  });

  if (minX === Infinity) {
    return { effectiveDx: dx, effectiveDy: dy, guides: [] };
  }

  const groupCenterX = (minX + maxX) / 2;
  const groupCenterY = (minY + maxY) / 2;
  const groupHalfW = (maxX - minX) / 2;
  const groupHalfD = (maxY - minY) / 2;

  const currentGroupCenterX = groupCenterX + dx;
  const currentGroupCenterY = groupCenterY + dy;

  const halfW = dimensions.width / 2;
  const apron = dimensions.apronDepth || 1.5;
  const depth = dimensions.depth;

  const xCandidates = [
    { pt: currentGroupCenterX, offset: 0, edge: 'center' as const, label: 'Група (CL)' },
    { pt: currentGroupCenterX - groupHalfW, offset: -groupHalfW, edge: 'min' as const, label: 'Група (лівий край)' },
    { pt: currentGroupCenterX + groupHalfW, offset: groupHalfW, edge: 'max' as const, label: 'Група (правий край)' },
  ];

  const xTargets: { pos: number; label: string; category: SmartGuide['category']; targetId?: string; targetName?: string }[] = [
    { pos: 0, label: 'CL 0.00м (Центр)', category: 'axis-cl' },
    { pos: -halfW / 2, label: `¼ Ліва (${(-halfW / 2).toFixed(2)}м)`, category: 'axis-stage' },
    { pos: halfW / 2, label: `¼ Права (+${(halfW / 2).toFixed(2)}м)`, category: 'axis-stage' },
    { pos: -halfW, label: `Ліва лінія (${(-halfW).toFixed(2)}м)`, category: 'axis-stage' },
    { pos: halfW, label: `Права лінія (+${halfW.toFixed(2)}м)`, category: 'axis-stage' },
  ];

  const yCandidates = [
    { pt: currentGroupCenterY, offset: 0, edge: 'center' as const, label: 'Група (PL)' },
    { pt: currentGroupCenterY - groupHalfD, offset: -groupHalfD, edge: 'min' as const, label: 'Група (авансцена)' },
    { pt: currentGroupCenterY + groupHalfD, offset: groupHalfD, edge: 'max' as const, label: 'Група (задній край)' },
  ];

  const yTargets: { pos: number; label: string; category: SmartGuide['category']; targetId?: string; targetName?: string }[] = [
    { pos: 0, label: 'PL 0.00м (Червона лінія)', category: 'axis-pl' },
    { pos: depth / 2, label: `Середина сцени (${(depth / 2).toFixed(2)}м)`, category: 'axis-stage' },
    { pos: depth, label: `Задня лінія (+${depth.toFixed(2)}м)`, category: 'axis-stage' },
    { pos: -apron, label: `Край авансцени (-${apron.toFixed(2)}м)`, category: 'axis-stage' },
  ];

  placements.forEach((other) => {
    if (groupIds.includes(other.instanceId)) return;
    const oBounds = getPlacementBounds(other, catalogMap);
    const name = other.name || catalogMap.get(other.elementId)?.name || 'обʼєкт';
    xTargets.push(
      { pos: other.x, label: `${name} (центр)`, category: 'object', targetId: other.instanceId, targetName: name },
      { pos: other.x - oBounds.hw, label: `${name} (лівий край)`, category: 'object', targetId: other.instanceId, targetName: name },
      { pos: other.x + oBounds.hw, label: `${name} (правий край)`, category: 'object', targetId: other.instanceId, targetName: name }
    );
    yTargets.push(
      { pos: other.y, label: `${name} (центр)`, category: 'object', targetId: other.instanceId, targetName: name },
      { pos: other.y - oBounds.hd, label: `${name} (передній край)`, category: 'object', targetId: other.instanceId, targetName: name },
      { pos: other.y + oBounds.hd, label: `${name} (задній край)`, category: 'object', targetId: other.instanceId, targetName: name }
    );
  });

  let bestDistX = Infinity;
  let bestTargetX: (typeof xTargets)[0] | null = null;
  let bestOffsetX = 0;
  for (const c of xCandidates) {
    for (const t of xTargets) {
      const dist = Math.abs(c.pt - t.pos);
      if (dist <= threshold && dist < bestDistX) {
        bestDistX = dist;
        bestTargetX = t;
        bestOffsetX = c.offset;
      }
    }
  }

  if (bestTargetX) {
    const snappedGroupCenterX = bestTargetX.pos - bestOffsetX;
    effectiveDx = snappedGroupCenterX - groupCenterX;
    guides.push({
      id: `guide-grp-x-${bestTargetX.pos.toFixed(2)}`,
      type: 'x',
      pos: bestTargetX.pos,
      start: -apron - 0.5,
      end: depth + 0.8,
      label: bestTargetX.label,
      category: bestTargetX.category,
      targetId: bestTargetX.targetId,
      targetName: bestTargetX.targetName,
    });
  }

  let bestDistY = Infinity;
  let bestTargetY: (typeof yTargets)[0] | null = null;
  let bestOffsetY = 0;
  for (const c of yCandidates) {
    for (const t of yTargets) {
      const dist = Math.abs(c.pt - t.pos);
      if (dist <= threshold && dist < bestDistY) {
        bestDistY = dist;
        bestTargetY = t;
        bestOffsetY = c.offset;
      }
    }
  }

  if (bestTargetY) {
    const snappedGroupCenterY = bestTargetY.pos - bestOffsetY;
    effectiveDy = snappedGroupCenterY - groupCenterY;
    guides.push({
      id: `guide-grp-y-${bestTargetY.pos.toFixed(2)}`,
      type: 'y',
      pos: bestTargetY.pos,
      start: -halfW - 1,
      end: halfW + 1,
      label: bestTargetY.label,
      category: bestTargetY.category,
      targetId: bestTargetY.targetId,
      targetName: bestTargetY.targetName,
    });
  }

  return { effectiveDx, effectiveDy, guides };
}
