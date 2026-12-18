import React, { memo } from 'react';
import {
  LayerVisibility,
  SceneryItem,
  SceneDifference,
  StagePlacement,
  UserProfile,
} from '../../types';
import {
  LightingAnalysisResult,
  LightingPropIntersection,
  LightingRadiusAnalysisResult,
  getLightingBeamColor,
  isLightingItem,
} from '../../utils/lightingZones';
import { getCategoryOutlineColor, isCategoryVisibleInLayers } from '../../utils/layerVisibility';

interface LightingOverlaySvgProps {
  sortedSceneryPlacements: StagePlacement[];
  sceneryPlacements: StagePlacement[];
  catalogMap: Map<string, SceneryItem>;
  layers: LayerVisibility;
  selectedId: string | null;
  selectedIds?: string[];
  hoveredId: string | null;
  lightingAnalysis: LightingAnalysisResult;
  lightingRadiusAnalysis: LightingRadiusAnalysisResult;
  mergedLightingPropIntersections: LightingPropIntersection[];
  sceneDiff?: SceneDifference;
  highlightedDiff?: { instanceId: string; type: 'added' | 'removed' | 'moved' } | null;
  draggingTargetId?: string;
  isDraggingActive: boolean;
  isRotating: boolean;
  isHandPanMode: boolean;
  profile: UserProfile;
  isLight: boolean;
  scale: number;
  toSvgX: (meterX: number) => number;
  toSvgY: (meterY: number) => number;
  onHoverChange: (id: string | null, leavingId?: string) => void;
  onPlacementDoubleClick: (placement: StagePlacement, e: React.MouseEvent) => void;
  onPlacementMouseDown: (placement: StagePlacement, e: React.MouseEvent) => void;
  onPlacementContextMenu: (placement: StagePlacement, e: React.MouseEvent) => void;
  onUnlockClick: (placement: StagePlacement, e: React.MouseEvent) => void;
}

/**
 * Pure memoized SVG optical layer for spotlight radius pools, overlaps,
 * directional fixtures, and light-to-prop intersection polygons.
 */
export const LightingOverlaySvg = memo(function LightingOverlaySvg({
  sortedSceneryPlacements,
  sceneryPlacements,
  catalogMap,
  layers,
  selectedId,
  selectedIds,
  hoveredId,
  lightingAnalysis,
  lightingRadiusAnalysis,
  mergedLightingPropIntersections,
  sceneDiff,
  highlightedDiff,
  draggingTargetId,
  isDraggingActive,
  isRotating,
  isHandPanMode,
  profile,
  isLight,
  scale,
  toSvgX,
  toSvgY,
  onHoverChange,
  onPlacementDoubleClick,
  onPlacementMouseDown,
  onPlacementContextMenu,
  onUnlockClick,
}: LightingOverlaySvgProps) {
  return (
    <>
      {/* 5.22. LIGHTING RADIUS SEMI-TRANSPARENT CIRCLES & BEAM DIRECTION */}
      {lightingRadiusAnalysis.circles.length > 0 && (
        <g id="stage-lighting-radius-layer">
          {lightingRadiusAnalysis.circles.map((circle) => {
            const isSelected =
              (selectedIds && selectedIds.includes(circle.instanceId)) ||
              selectedId === circle.instanceId;
            const isHovered = hoveredId === circle.instanceId;
            const isActive = isSelected || isHovered;
            const placement = sceneryPlacements.find((p) => p.instanceId === circle.instanceId);
            const item = placement ? catalogMap.get(placement.elementId) : undefined;
            const isItemLocked = Boolean(
              placement?.isLocked || placement?.lock || placement?.locked
            );
            const cxSvg = toSvgX(circle.centerX);
            const cySvg = toSvgY(circle.centerY);
            const fxSvg = toSvgX(circle.fixtureX);
            const fySvg = toSvgY(circle.fixtureY);
            const rSvg = circle.radius * scale;
            const rotRad = (circle.rotationDeg * Math.PI) / 180;
            const dirX = Math.sin(rotRad);
            const dirY = -Math.cos(rotRad);
            const aimEndX = cxSvg + dirX * Math.max(10, rSvg * 0.78);
            const aimEndY = cySvg + dirY * Math.max(10, rSvg * 0.78);
            const overlapCount = (
              lightingRadiusAnalysis.overlapsByLightId.get(circle.instanceId) || []
            ).length;
            const showRadiusLabel =
              isActive ||
              (layers.sceneryLabels !== undefined
                ? layers.sceneryLabels
                : profile === 'technician');

            const dx = cxSvg - fxSvg;
            const dy = cySvg - fySvg;
            const distPx = Math.hypot(dx, dy);
            let conePath: string | null = null;
            if (circle.beamOffset > 0.05 && distPx > 4) {
              const nx = -dy / distPx;
              const ny = dx / distPx;
              const p1x = cxSvg + nx * rSvg * 0.88;
              const p1y = cySvg + ny * rSvg * 0.88;
              const p2x = cxSvg - nx * rSvg * 0.88;
              const p2y = cySvg - ny * rSvg * 0.88;
              conePath = `M ${fxSvg.toFixed(1)} ${fySvg.toFixed(1)} L ${p1x.toFixed(1)} ${p1y.toFixed(1)} L ${p2x.toFixed(1)} ${p2y.toFixed(1)} Z`;
            }

            return (
              <g
                key={`light-radius-${circle.instanceId}`}
                className={isActive ? undefined : 'sc-light-pool'}
                data-lighting-radius={circle.instanceId}
                data-radius-meters={circle.radius}
                data-center-x={circle.centerX}
                data-center-y={circle.centerY}
                data-rotation-deg={circle.rotationDeg}
                data-overlap-count={overlapCount}
                opacity={
                  circle.isMaster && layers.sceneLayer !== false && !isSelected
                    ? 0.55
                    : circle.opacity
                }
                onMouseEnter={() => onHoverChange(circle.instanceId)}
                onMouseLeave={() => onHoverChange(null, circle.instanceId)}
              >
                {conePath && (
                  <path
                    d={conePath}
                    fill={circle.beamColor}
                    fillOpacity={isActive ? 0.1 : 0.06}
                    stroke={circle.beamColor}
                    strokeOpacity={isActive ? 0.45 : 0.25}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                    className="pointer-events-none"
                  />
                )}

                <circle
                  cx={cxSvg}
                  cy={cySvg}
                  r={rSvg}
                  fill={circle.beamColor}
                  fillOpacity={isActive ? 0.22 : 0.15}
                  stroke="none"
                  className="pointer-events-none"
                />

                <circle
                  cx={cxSvg}
                  cy={cySvg}
                  r={rSvg * 0.36}
                  fill={circle.beamColor}
                  fillOpacity={isActive ? 0.16 : 0.1}
                  stroke="none"
                  className="pointer-events-none"
                />

                <circle
                  cx={cxSvg}
                  cy={cySvg}
                  r={rSvg}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={12}
                  pointerEvents="visibleStroke"
                  data-placement-id={circle.instanceId}
                  className={
                    isHandPanMode
                      ? 'cursor-grab'
                      : isItemLocked
                      ? 'cursor-pointer'
                      : 'cursor-grab active:cursor-grabbing'
                  }
                  onMouseDown={(e) => placement && onPlacementMouseDown(placement, e)}
                  onDoubleClick={(e) => placement && onPlacementDoubleClick(placement, e)}
                  onContextMenu={(e) => placement && onPlacementContextMenu(placement, e)}
                />

                <circle
                  cx={cxSvg}
                  cy={cySvg}
                  r={rSvg}
                  fill="none"
                  stroke={isSelected ? '#2563EB' : circle.beamColor}
                  strokeWidth={isActive ? 2 : 1.4}
                  strokeDasharray="5 4"
                  strokeOpacity={isActive ? 0.95 : 0.8}
                  className="pointer-events-none"
                />

                <g className="pointer-events-none">
                  {circle.beamOffset > 0.05 && (
                    <>
                      <line
                        x1={fxSvg}
                        y1={fySvg}
                        x2={cxSvg}
                        y2={cySvg}
                        stroke={isSelected ? '#2563EB' : circle.beamColor}
                        strokeWidth={1.4}
                        strokeDasharray="4 3"
                        strokeOpacity={0.8}
                      />
                      <circle
                        cx={cxSvg}
                        cy={cySvg}
                        r={3.5}
                        fill={circle.beamColor}
                        stroke="#FFFFFF"
                        strokeWidth={1}
                      />
                    </>
                  )}
                  {!(item?.shape === 'circle' && circle.beamOffset === 0 && !isActive) && (
                    <line
                      x1={cxSvg}
                      y1={cySvg}
                      x2={aimEndX}
                      y2={aimEndY}
                      stroke={isSelected ? '#2563EB' : circle.beamColor}
                      strokeWidth={1.2}
                      strokeDasharray="2 3"
                      strokeOpacity={isActive ? 0.85 : 0.45}
                    />
                  )}
                </g>

                {showRadiusLabel && (
                  <g
                    transform={`translate(${cxSvg}, ${cySvg + rSvg + 11})`}
                    className="pointer-events-none select-none"
                  >
                    <rect
                      x={-30}
                      y={-8}
                      width={60}
                      height={16}
                      rx={6}
                      fill={isLight ? 'rgba(255,255,255,0.95)' : 'rgba(24,22,20,0.92)'}
                      stroke={isSelected ? '#2563EB' : circle.beamColor}
                      strokeWidth={0.9}
                    />
                    <text
                      x={0}
                      y={3}
                      textAnchor="middle"
                      fill={
                        isSelected
                          ? isLight
                            ? '#1D4ED8'
                            : '#93C5FD'
                          : isLight
                          ? '#242424'
                          : '#F8FAFC'
                      }
                      fontSize="8"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      R {circle.radius.toFixed(1)} м
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      )}

      {/* 5.23. SPOTLIGHT-TO-SPOTLIGHT RADIUS OVERLAP ZONES */}
      {lightingRadiusAnalysis.lightOverlaps.length > 0 && (
        <g id="stage-lighting-radius-overlaps-layer" className="pointer-events-none select-none">
          {lightingRadiusAnalysis.lightOverlaps.map((overlap) => {
            const pointsAttr = overlap.polygon
              .map((pt) => `${toSvgX(pt.x).toFixed(1)},${toSvgY(pt.y).toFixed(1)}`)
              .join(' ');
            const isPairActive =
              selectedIds?.includes(overlap.lightAId) ||
              selectedIds?.includes(overlap.lightBId) ||
              selectedId === overlap.lightAId ||
              selectedId === overlap.lightBId ||
              hoveredId === overlap.lightAId ||
              hoveredId === overlap.lightBId;
            const cxSvg = toSvgX(overlap.centroid.x);
            const cySvg = toSvgY(overlap.centroid.y);

            return (
              <g
                key={`light-overlap-${overlap.lightAId}-${overlap.lightBId}`}
                data-lighting-radius-overlap={`${overlap.lightAId}:${overlap.lightBId}`}
                data-overlap-area={overlap.overlapAreaSqM}
              >
                <polygon
                  points={pointsAttr}
                  fill="#F59E0B"
                  fillOpacity={isPairActive ? 0.34 : 0.21}
                  stroke={isPairActive ? '#EA580C' : '#F59E0B'}
                  strokeWidth={isPairActive ? 2.1 : 1.4}
                  strokeDasharray="4 3"
                  strokeLinejoin="round"
                />
                {isPairActive && (
                  <g transform={`translate(${cxSvg}, ${cySvg})`}>
                    <rect
                      x={-48}
                      y={-9}
                      width={96}
                      height={18}
                      rx={6}
                      fill={isLight ? 'rgba(255,251,235,0.96)' : 'rgba(24,22,20,0.94)'}
                      stroke="#EA580C"
                      strokeWidth={1}
                    />
                    <text
                      x={0}
                      y={3}
                      textAnchor="middle"
                      fill={isLight ? '#9A3412' : '#FDBA74'}
                      fontSize="8.2"
                      fontWeight="700"
                      fontFamily="system-ui, sans-serif"
                    >
                      Перекриття · {overlap.overlapAreaSqM.toFixed(1)} м²
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      )}

      {/* 5.25. SPECIAL LIGHTING ZONES LAYER */}
      <g id="stage-lighting-zones-layer">
        {sortedSceneryPlacements.map((placement) => {
          const item = catalogMap.get(placement.elementId);
          if (!item || !placement.visible || !isLightingItem(item)) return null;

          if (!isCategoryVisibleInLayers(item.category, layers)) return null;
          if (layers.masterLayer === false && placement.isMaster) return null;
          if (layers.sceneLayer === false && !placement.isMaster) return null;

          const isSelected =
            (selectedIds && selectedIds.includes(placement.instanceId)) ||
            selectedId === placement.instanceId;
          const isHovered = hoveredId === placement.instanceId;
          const isItemLocked = Boolean(placement.isLocked || placement.lock || placement.locked);
          const isDiffHighlighted =
            !isItemLocked && highlightedDiff?.instanceId === placement.instanceId;
          const isMoved =
            !isItemLocked &&
            ((layers.showChanges &&
              sceneDiff?.sceneryMoved.some((m) => m.to.instanceId === placement.instanceId)) ||
              (isDiffHighlighted && highlightedDiff?.type === 'moved'));
          const isAdded =
            !isItemLocked &&
            ((layers.showChanges &&
              sceneDiff?.sceneryAdded.some((a) => a.instanceId === placement.instanceId)) ||
              (isDiffHighlighted && highlightedDiff?.type === 'added'));

          if (layers.showOnlyChanges && !isMoved && !isAdded && !isSelected) {
            return null;
          }

          const isSubdued = layers.showChanges && !isMoved && !isAdded && !isSelected;
          const w = (placement.customWidth || item.width) * (placement.scaleX || 1) * scale;
          const d = (placement.customDepth || item.depth) * (placement.scaleY || 1) * scale;
          const beamColor = getLightingBeamColor(placement, item);
          const categoryOutlineColor = getCategoryOutlineColor(item.category, layers);
          const illuminatedProps =
            lightingAnalysis.illuminatedPropsByLightId.get(placement.instanceId) || [];
          const radiusCircle = lightingRadiusAnalysis.circlesById.get(placement.instanceId);
          const hasConcentricRadiusCircle = Boolean(
            radiusCircle && item.shape === 'circle' && radiusCircle.beamOffset <= 0.05
          );
          const zoneOpacity = isSubdued ? 0.4 : (placement.opacity ?? 1);

          return (
            <g
              key={placement.instanceId}
              data-placement-id={placement.instanceId}
              data-lighting-zone="true"
              data-illuminated-count={illuminatedProps.length}
              transform={`translate(${toSvgX(placement.x)}, ${toSvgY(placement.y)})`}
              onMouseEnter={() => onHoverChange(placement.instanceId)}
              onMouseLeave={() => onHoverChange(null, placement.instanceId)}
              opacity={
                placement.isMaster && layers.sceneLayer !== false && !isSelected
                  ? 0.55
                  : zoneOpacity
              }
            >
              <g transform={`rotate(${placement.rotation || 0})`}>
                {item.shape === 'circle'
                  ? !hasConcentricRadiusCircle && (
                      <>
                        <ellipse
                          cx={0}
                          cy={0}
                          rx={w / 2}
                          ry={d / 2}
                          fill={beamColor}
                          fillOpacity={isSelected || isHovered ? 0.24 : 0.16}
                          stroke="none"
                          className="pointer-events-none"
                        />
                        <ellipse
                          cx={0}
                          cy={0}
                          rx={w * 0.28}
                          ry={d * 0.28}
                          fill={beamColor}
                          fillOpacity={isSelected || isHovered ? 0.18 : 0.12}
                          stroke="none"
                          className="pointer-events-none"
                        />
                        <ellipse
                          cx={0}
                          cy={0}
                          rx={w / 2}
                          ry={d / 2}
                          fill="none"
                          stroke="transparent"
                          strokeWidth={14}
                          pointerEvents="visibleStroke"
                          className={
                            isHandPanMode
                              ? 'cursor-grab'
                              : isItemLocked
                              ? 'cursor-pointer'
                              : 'cursor-grab active:cursor-grabbing'
                          }
                          onMouseDown={(e) => onPlacementMouseDown(placement, e)}
                          onDoubleClick={(e) => onPlacementDoubleClick(placement, e)}
                          onContextMenu={(e) => onPlacementContextMenu(placement, e)}
                        />
                        <ellipse
                          cx={0}
                          cy={0}
                          rx={w / 2}
                          ry={d / 2}
                          fill="none"
                          stroke={categoryOutlineColor || beamColor}
                          strokeWidth={isSelected || isHovered ? 2.2 : 1.5}
                          strokeDasharray="6 4"
                          strokeOpacity={0.9}
                          className="pointer-events-none"
                          data-category-outline={categoryOutlineColor ? item.category : undefined}
                        />
                      </>
                    )
                  : (
                    <>
                      <rect
                        x={-w / 2}
                        y={-d / 2}
                        width={w}
                        height={d}
                        rx={5}
                        fill={beamColor}
                        fillOpacity={isSelected || isHovered ? 0.23 : 0.15}
                        stroke="none"
                        className="pointer-events-none"
                      />
                      <rect
                        x={-w / 2}
                        y={-d / 2}
                        width={w}
                        height={d}
                        rx={5}
                        fill="none"
                        stroke="transparent"
                        strokeWidth={14}
                        pointerEvents="visibleStroke"
                        className={
                          isHandPanMode
                            ? 'cursor-grab'
                            : isItemLocked
                            ? 'cursor-pointer'
                            : 'cursor-grab active:cursor-grabbing'
                        }
                        onMouseDown={(e) => onPlacementMouseDown(placement, e)}
                        onDoubleClick={(e) => onPlacementDoubleClick(placement, e)}
                        onContextMenu={(e) => onPlacementContextMenu(placement, e)}
                      />
                      <rect
                        x={-w / 2}
                        y={-d / 2}
                        width={w}
                        height={d}
                        rx={5}
                        fill="none"
                        stroke={categoryOutlineColor || beamColor}
                        strokeWidth={isSelected || isHovered ? 2.2 : 1.5}
                        strokeDasharray="6 4"
                        strokeOpacity={0.9}
                        className="pointer-events-none"
                        data-category-outline={categoryOutlineColor ? item.category : undefined}
                      />
                    </>
                  )}

                {/* Center Fixture Emblem Handle */}
                <g
                  pointerEvents="auto"
                  className={
                    isHandPanMode
                      ? 'cursor-grab'
                      : isItemLocked
                      ? 'cursor-pointer'
                      : 'cursor-grab active:cursor-grabbing'
                  }
                  onMouseDown={(e) => onPlacementMouseDown(placement, e)}
                  onDoubleClick={(e) => onPlacementDoubleClick(placement, e)}
                  onContextMenu={(e) => onPlacementContextMenu(placement, e)}
                >
                  <circle r={18} fill="transparent" />
                  <circle
                    r={10.5}
                    fill={isLight ? 'rgba(255,255,255,0.94)' : 'rgba(24,22,20,0.92)'}
                    stroke={isSelected ? '#2563EB' : beamColor}
                    strokeWidth={isSelected ? 2 : 1.6}
                  />
                  <circle r={4.5} fill={beamColor} />
                  <line x1={0} y1={-7.5} x2={0} y2={-9.5} stroke={beamColor} strokeWidth={1.3} strokeLinecap="round" />
                  <line x1={0} y1={7.5} x2={0} y2={9.5} stroke={beamColor} strokeWidth={1.3} strokeLinecap="round" />
                  <line x1={-7.5} y1={0} x2={-9.5} y2={0} stroke={beamColor} strokeWidth={1.3} strokeLinecap="round" />
                  <line x1={7.5} y1={0} x2={9.5} y2={0} stroke={beamColor} strokeWidth={1.3} strokeLinecap="round" />

                  {illuminatedProps.length > 0 && (
                    <g
                      transform={`translate(10, -10) rotate(${-(placement.rotation || 0)})`}
                      className="pointer-events-none"
                    >
                      <circle r={7} fill="#F59E0B" stroke="#FFFFFF" strokeWidth={1.2} />
                      <text
                        x={0}
                        y={2.8}
                        textAnchor="middle"
                        fill="#FFFFFF"
                        fontSize="8"
                        fontWeight="800"
                        fontFamily="system-ui, sans-serif"
                      >
                        {illuminatedProps.length}
                      </text>
                    </g>
                  )}
                </g>

                {isSelected && (
                  <g className="pointer-events-none select-none">
                    <rect
                      x={-w / 2 - 2.5}
                      y={-d / 2 - 2.5}
                      width={w + 5}
                      height={d + 5}
                      rx={4}
                      fill="none"
                      stroke="#2563EB"
                      strokeWidth="1.4"
                    />
                    {[
                      { x: -w / 2 - 2.5, y: -d / 2 - 2.5 },
                      { x: w / 2 + 2.5, y: -d / 2 - 2.5 },
                      { x: -w / 2 - 2.5, y: d / 2 + 2.5 },
                      { x: w / 2 + 2.5, y: d / 2 + 2.5 },
                    ].map((hPos, idx) => (
                      <circle
                        key={`light-handle-${idx}`}
                        cx={hPos.x}
                        cy={hPos.y}
                        r="2.6"
                        fill="#FFFFFF"
                        stroke="#2563EB"
                        strokeWidth="1.3"
                      />
                    ))}
                  </g>
                )}

                {(() => {
                  const isItemDragged =
                    draggingTargetId === placement.instanceId || (isDraggingActive && isSelected);
                  if (isItemDragged || isRotating) return null;
                  const isTechLabels =
                    layers.sceneryLabels !== undefined
                      ? layers.sceneryLabels
                      : profile === 'technician';
                  if (!isTechLabels && !isSelected && !isHovered) return null;

                  const baseName = placement.name || item.name;
                  const labelText =
                    illuminatedProps.length > 0
                      ? `${baseName} · ${illuminatedProps.length} об.`
                      : placement.tag
                      ? `${baseName} · ${placement.tag}`
                      : baseName;
                  const rot = placement.rotation || 0;
                  const badgeW = Math.max(48, Math.min(176, labelText.length * 6.0 + 18));
                  const badgeH = 18;
                  const labelYOffset = -d / 2 - 14;

                  return (
                    <g
                      transform={`translate(0, ${labelYOffset}) rotate(${-rot})`}
                      className="pointer-events-none select-none"
                      filter="drop-shadow(0 1px 4px rgba(0,0,0,0.14))"
                    >
                      <rect
                        x={-badgeW / 2}
                        y={-badgeH / 2}
                        width={badgeW}
                        height={badgeH}
                        rx={7}
                        fill={isLight ? 'rgba(255,255,255,0.96)' : 'rgba(30,28,26,0.94)'}
                        stroke={isSelected ? '#2563EB' : '#EAB308'}
                        strokeWidth={isSelected ? 1.2 : 0.9}
                      />
                      <circle cx={-badgeW / 2 + 7} cy={0} r={2.8} fill={beamColor} />
                      <text
                        x={3}
                        y={3.2}
                        fill={
                          isSelected
                            ? isLight
                              ? '#1D4ED8'
                              : '#93C5FD'
                            : isLight
                            ? '#242424'
                            : '#F8FAFC'
                        }
                        fontSize="8.5"
                        fontWeight="600"
                        fontFamily="system-ui, -apple-system, sans-serif"
                        textAnchor="middle"
                        className="select-none tracking-tight"
                      >
                        {labelText.length > 25 ? `${labelText.slice(0, 24)}…` : labelText}
                      </text>
                    </g>
                  );
                })()}

                {isItemLocked && (isSelected || isHovered) && (
                  <g
                    transform={`translate(${w / 2 - 10}, ${-d / 2 + 10}) rotate(${-(placement.rotation || 0)})`}
                    className="cursor-pointer pointer-events-auto select-none"
                    onClick={(e) => onUnlockClick(placement, e)}
                  >
                    <circle
                      r="10"
                      fill={isLight ? '#fef3c7' : '#78350f'}
                      stroke="#f59e0b"
                      strokeWidth="1.5"
                    />
                    <path
                      d="M-3 -1.5 V-3.8 C-3 -5.5 3 -5.5 3 -3.8 V-1.5"
                      fill="none"
                      stroke={isLight ? '#b45309' : '#fbbf24'}
                      strokeWidth="1.3"
                      strokeLinecap="round"
                    />
                    <rect
                      x="-4.5"
                      y="-1.5"
                      width="9"
                      height="6.5"
                      rx="1.5"
                      fill={isLight ? '#d97706' : '#f59e0b'}
                    />
                  </g>
                )}
              </g>
            </g>
          );
        })}
      </g>

      {/* 5.35. LIGHTING-TO-PROP INTERSECTION OVERLAPS */}
      {mergedLightingPropIntersections.length > 0 && (
        <g id="stage-lighting-intersections-layer" className="pointer-events-none select-none">
          {mergedLightingPropIntersections.map((inter) => {
            const pointsAttr = inter.polygon
              .map((pt) => `${toSvgX(pt.x).toFixed(1)},${toSvgY(pt.y).toFixed(1)}`)
              .join(' ');
            const isPairSelected =
              selectedIds?.includes(inter.lightId) ||
              selectedIds?.includes(inter.propId) ||
              selectedId === inter.lightId ||
              selectedId === inter.propId;

            return (
              <g
                key={`light-hit-${inter.lightId}-${inter.propId}`}
                data-lighting-intersection={`${inter.lightId}:${inter.propId}`}
                data-overlap-area={inter.overlapAreaSqM}
              >
                <polygon
                  points={pointsAttr}
                  fill={inter.beamColor}
                  fillOpacity={isPairSelected ? 0.42 : 0.3}
                  stroke={isPairSelected ? '#EA580C' : '#F59E0B'}
                  strokeWidth={isPairSelected ? 2.4 : 1.7}
                  strokeDasharray="4 2.5"
                  strokeLinejoin="round"
                />
              </g>
            );
          })}
        </g>
      )}
    </>
  );
});
