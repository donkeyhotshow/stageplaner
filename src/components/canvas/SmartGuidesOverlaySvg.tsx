import { memo } from 'react';
import { SceneryItem, StagePlacement } from '../../types';
import { StageSafetyReport } from '../../types/safety';
import { AdjacentDistanceGuide } from '../../utils/geometry';
import { SmartGuide, getPlacementBounds } from '../../utils/smartAlignment';

interface SmartGuidesOverlaySvgProps {
  safetyReport?: StageSafetyReport;
  smartGuides: SmartGuide[];
  adjacentDistanceGuides: AdjacentDistanceGuide[];
  isDraggingActive: boolean;
  activeDragPlacement: StagePlacement | null;
  activeTouchTargetId?: string;
  draggingTargetId?: string;
  sceneryPlacements: StagePlacement[];
  catalogMap: Map<string, SceneryItem>;
  isLight: boolean;
  scale: number;
  toSvgX: (meterX: number) => number;
  toSvgY: (meterY: number) => number;
}

/**
 * Pure memoized SVG overlay for clearance corridors, smart alignment hairlines,
 * equidistant spacing brackets, adjacent distance gauges, and CL/PL precision snap reticles.
 */
export const SmartGuidesOverlaySvg = memo(function SmartGuidesOverlaySvg({
  safetyReport,
  smartGuides,
  adjacentDistanceGuides,
  isDraggingActive,
  activeDragPlacement,
  activeTouchTargetId,
  draggingTargetId,
  sceneryPlacements,
  catalogMap,
  isLight,
  scale,
  toSvgX,
  toSvgY,
}: SmartGuidesOverlaySvgProps) {
  const snapTargetGuide = smartGuides.find((g) => g.targetId);
  const snapTargetItem = snapTargetGuide?.targetId
    ? sceneryPlacements.find((p) => p.instanceId === snapTargetGuide.targetId)
    : undefined;

  const draggingInstanceId = draggingTargetId || activeTouchTargetId;
  const activeSnapItem =
    sceneryPlacements.find((p) => p.instanceId === draggingInstanceId) || activeDragPlacement;
  const clGuide = smartGuides.find((g) => g.category === 'axis-cl');
  const plGuide = smartGuides.find((g) => g.category === 'axis-pl');

  return (
    <>
      {/* 7.25. CLEARANCE CHECK CORRIDORS */}
      {safetyReport && safetyReport.clearanceCorridors.length > 0 && (
        <g className="clearance-corridors pointer-events-none select-none">
          {safetyReport.clearanceCorridors.map((c) => {
            const x1 = toSvgX(c.x1);
            const y1 = toSvgY(c.y1);
            const x2 = toSvgX(c.x2);
            const y2 = toSvgY(c.y2);
            const midX = (x1 + x2) / 2;
            const midY = (y1 + y2) / 2;
            const bandStrokeWidth = Math.max(4, c.requiredWidthMeters * scale);
            const strokeColor = c.isBlocked ? '#ef4444' : '#10b981';

            return (
              <g key={c.id}>
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={
                    c.isBlocked ? 'rgba(239, 68, 68, 0.14)' : 'rgba(16, 185, 129, 0.08)'
                  }
                  strokeWidth={bandStrokeWidth}
                  strokeLinecap="butt"
                />
                <line
                  x1={x1}
                  y1={y1}
                  x2={x2}
                  y2={y2}
                  stroke={strokeColor}
                  strokeWidth="1.5"
                  strokeDasharray="6 4"
                />
                {c.isBlocked && (
                  <g transform={`translate(${midX}, ${midY})`}>
                    <rect
                      x="-36"
                      y="-9"
                      width="72"
                      height="18"
                      rx="5"
                      fill="#dc2626"
                      stroke="#ffffff"
                      strokeWidth="1"
                    />
                    <text
                      x="0"
                      y="3"
                      textAnchor="middle"
                      fill="#ffffff"
                      fontSize="8.5"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {c.actualMinWidthMeters.toFixed(2)}м &lt; {c.requiredWidthMeters.toFixed(1)}м
                    </text>
                  </g>
                )}
              </g>
            );
          })}
        </g>
      )}

      {/* 7.5. TARGET OBJECT MAGNETIC SNAP HIGHLIGHT */}
      {snapTargetItem && (() => {
        const tBounds = getPlacementBounds(snapTargetItem, catalogMap);
        return (
          <g
            key={`snap-target-highlight-${snapTargetItem.instanceId}`}
            className="pointer-events-none"
          >
            <rect
              x={toSvgX(snapTargetItem.x - tBounds.hw) - 3}
              y={toSvgY(snapTargetItem.y + tBounds.hd) - 3}
              width={
                toSvgX(snapTargetItem.x + tBounds.hw) -
                toSvgX(snapTargetItem.x - tBounds.hw) +
                6
              }
              height={
                toSvgY(snapTargetItem.y - tBounds.hd) -
                toSvgY(snapTargetItem.y + tBounds.hd) +
                6
              }
              rx="6"
              fill="#F59E0B"
              fillOpacity="0.1"
              stroke="#F59E0B"
              strokeWidth="1.8"
              strokeDasharray="4 3"
            />
          </g>
        );
      })()}

      {/* 8. SMART GUIDES MAGNETIC ALIGNMENT LINES */}
      {smartGuides.map((guide) => {
        const isAxisCL = guide.category === 'axis-cl';
        const isAxisPL = guide.category === 'axis-pl';
        const isStageAxis = guide.category === 'axis-stage';
        const isSpacing = guide.category === 'spacing';

        let strokeColor = guide.type === 'x' ? '#D97706' : '#10B981';
        let dashPattern = '4 3';
        let strokeW = 1.1;

        if (isAxisCL) {
          strokeColor = '#0891B2';
          dashPattern = '8 3 2 3';
          strokeW = 1.3;
        } else if (isAxisPL) {
          strokeColor = '#E11D48';
          dashPattern = '6 3';
          strokeW = 1.3;
        } else if (isStageAxis) {
          strokeColor = '#0284C7';
          dashPattern = '4 3';
          strokeW = 1.1;
        } else if (isSpacing) {
          strokeColor = '#9333EA';
          dashPattern = '4 2';
          strokeW = 1.2;
        }

        const shortSvgTag = isAxisCL ? 'CL' : isAxisPL ? 'PL' : isSpacing ? guide.label : null;
        const badgeWidth = shortSvgTag ? Math.max(26, shortSvgTag.length * 6 + 10) : 0;

        if (guide.type === 'x') {
          return (
            <g key={guide.id} className="pointer-events-none">
              <line
                x1={toSvgX(guide.pos)}
                y1={toSvgY(guide.start)}
                x2={toSvgX(guide.pos)}
                y2={toSvgY(guide.end)}
                stroke={strokeColor}
                strokeWidth={strokeW}
                strokeDasharray={dashPattern}
                strokeOpacity="0.82"
              />

              {guide.contactPoints?.map((cp, idx) => (
                <circle
                  key={`cp-x-${idx}`}
                  cx={toSvgX(cp.x)}
                  cy={toSvgY(cp.y)}
                  r="2.4"
                  fill={strokeColor}
                  stroke="#ffffff"
                  strokeWidth="0.9"
                />
              ))}

              {guide.spacingData && (
                <g className="pointer-events-none">
                  <line
                    x1={toSvgX(guide.spacingData.intervalStart)}
                    y1={toSvgY(guide.spacingData.crossPos) - 6}
                    x2={toSvgX(guide.spacingData.intervalStart)}
                    y2={toSvgY(guide.spacingData.crossPos) + 6}
                    stroke="#9333EA"
                    strokeWidth="1.2"
                  />
                  <line
                    x1={toSvgX(guide.spacingData.intervalEnd)}
                    y1={toSvgY(guide.spacingData.crossPos) - 6}
                    x2={toSvgX(guide.spacingData.intervalEnd)}
                    y2={toSvgY(guide.spacingData.crossPos) + 6}
                    stroke="#9333EA"
                    strokeWidth="1.2"
                  />
                  <line
                    x1={toSvgX(guide.spacingData.intervalStart)}
                    y1={toSvgY(guide.spacingData.crossPos)}
                    x2={toSvgX(guide.spacingData.intervalEnd)}
                    y2={toSvgY(guide.spacingData.crossPos)}
                    stroke="#9333EA"
                    strokeWidth="1.1"
                    strokeDasharray="2 2"
                  />
                </g>
              )}

              {shortSvgTag && (
                <g
                  transform={`translate(${toSvgX(guide.pos)}, ${toSvgY(guide.end)})`}
                  filter="drop-shadow(0 1px 3px rgba(0,0,0,0.14))"
                >
                  <rect
                    x={-badgeWidth / 2}
                    y="-16"
                    width={badgeWidth}
                    height="16"
                    rx="6"
                    fill={isLight ? '#FFFFFF' : '#1E1C1A'}
                    stroke={strokeColor}
                    strokeWidth="0.9"
                    strokeOpacity="0.7"
                  />
                  <text
                    x="0"
                    y="-5"
                    textAnchor="middle"
                    fill={strokeColor}
                    fontSize="8.5"
                    fontWeight="700"
                    fontFamily="system-ui, -apple-system, sans-serif"
                  >
                    {shortSvgTag}
                  </text>
                </g>
              )}
            </g>
          );
        }

        return (
          <g key={guide.id} className="pointer-events-none">
            <line
              x1={toSvgX(guide.start)}
              y1={toSvgY(guide.pos)}
              x2={toSvgX(guide.end)}
              y2={toSvgY(guide.pos)}
              stroke={strokeColor}
              strokeWidth={strokeW}
              strokeDasharray={dashPattern}
              strokeOpacity="0.82"
            />

            {guide.contactPoints?.map((cp, idx) => (
              <circle
                key={`cp-y-${idx}`}
                cx={toSvgX(cp.x)}
                cy={toSvgY(cp.y)}
                r="2.4"
                fill={strokeColor}
                stroke="#ffffff"
                strokeWidth="0.9"
              />
            ))}

            {shortSvgTag && (
              <g
                transform={`translate(${toSvgX(guide.start) + badgeWidth / 2 + 8}, ${toSvgY(guide.pos)})`}
                filter="drop-shadow(0 1px 3px rgba(0,0,0,0.14))"
              >
                <rect
                  x={-badgeWidth / 2}
                  y="-8"
                  width={badgeWidth}
                  height="16"
                  rx="6"
                  fill={isLight ? '#FFFFFF' : '#1E1C1A'}
                  stroke={strokeColor}
                  strokeWidth="0.9"
                  strokeOpacity="0.7"
                />
                <text
                  x="0"
                  y="3"
                  textAnchor="middle"
                  fill={strokeColor}
                  fontSize="8.5"
                  fontWeight="700"
                  fontFamily="system-ui, -apple-system, sans-serif"
                >
                  {shortSvgTag}
                </text>
              </g>
            )}
          </g>
        );
      })}

      {/* 8.2. ADJACENT OBJECT DISTANCE INDICATORS DURING DRAG */}
      {isDraggingActive && adjacentDistanceGuides.length > 0 && (
        <g className="adjacent-distance-guides pointer-events-none select-none">
          {adjacentDistanceGuides.map((g) => {
            const sx1 = toSvgX(g.x1);
            const sy1 = toSvgY(g.y1);
            const sx2 = toSvgX(g.x2);
            const sy2 = toSvgY(g.y2);
            const midX = (sx1 + sx2) / 2;
            const midY = (sy1 + sy2) / 2;
            const pixelLen = Math.hypot(sx2 - sx1, sy2 - sy1);

            const strokeColor = g.isFlush ? '#16A34A' : '#2563EB';
            const pillBg = isLight ? 'rgba(255,255,255,0.96)' : 'rgba(30,28,26,0.95)';
            const pillText = g.isFlush
              ? isLight
                ? '#15803D'
                : '#4ADE80'
              : isLight
              ? '#1D4ED8'
              : '#93C5FD';

            const labelWidth = Math.max(40, g.label.length * 5.8 + 12);
            const labelHeight = 16;

            const needsOffset =
              g.axis === 'x' ? pixelLen < labelWidth + 8 : pixelLen < labelHeight + 8;
            const pillOffsetX = g.axis === 'y' && needsOffset ? labelWidth / 2 + 10 : 0;
            const pillOffsetY = g.axis === 'x' && needsOffset ? -14 : 0;

            const tickHalf = 3.5;

            return (
              <g key={g.id}>
                {g.witnessLine && (
                  <line
                    x1={toSvgX(g.witnessLine.x1)}
                    y1={toSvgY(g.witnessLine.y1)}
                    x2={toSvgX(g.witnessLine.x2)}
                    y2={toSvgY(g.witnessLine.y2)}
                    stroke={strokeColor}
                    strokeWidth="0.9"
                    strokeDasharray="3 3"
                    strokeOpacity="0.38"
                  />
                )}

                {!g.isFlush && (
                  <>
                    <line
                      x1={sx1}
                      y1={sy1}
                      x2={sx2}
                      y2={sy2}
                      stroke={strokeColor}
                      strokeWidth="1.1"
                      strokeOpacity="0.72"
                    />
                    {g.axis === 'x' ? (
                      <>
                        <line x1={sx1} y1={sy1 - tickHalf} x2={sx1} y2={sy1 + tickHalf} stroke={strokeColor} strokeWidth="1.1" strokeOpacity="0.72" />
                        <line x1={sx2} y1={sy2 - tickHalf} x2={sx2} y2={sy2 + tickHalf} stroke={strokeColor} strokeWidth="1.1" strokeOpacity="0.72" />
                      </>
                    ) : (
                      <>
                        <line x1={sx1 - tickHalf} y1={sy1} x2={sx1 + tickHalf} y2={sy1} stroke={strokeColor} strokeWidth="1.1" strokeOpacity="0.72" />
                        <line x1={sx2 - tickHalf} y1={sy2} x2={sx2 + tickHalf} y2={sy2} stroke={strokeColor} strokeWidth="1.1" strokeOpacity="0.72" />
                      </>
                    )}
                  </>
                )}

                {needsOffset && !g.isFlush && (
                  <line
                    x1={midX}
                    y1={midY}
                    x2={midX + (pillOffsetX > 0 ? 10 : 0)}
                    y2={midY + (pillOffsetY < 0 ? -7 : 0)}
                    stroke={strokeColor}
                    strokeWidth="0.9"
                    strokeOpacity="0.5"
                  />
                )}

                <g
                  transform={`translate(${midX + pillOffsetX}, ${midY + pillOffsetY})`}
                  filter="drop-shadow(0 1px 3px rgba(0,0,0,0.12))"
                >
                  <rect
                    x={-labelWidth / 2}
                    y={-labelHeight / 2}
                    width={labelWidth}
                    height={labelHeight}
                    rx="6"
                    fill={pillBg}
                    stroke={strokeColor}
                    strokeOpacity="0.4"
                    strokeWidth="0.9"
                  />
                  <text
                    x="0"
                    y="3"
                    textAnchor="middle"
                    fill={pillText}
                    fontSize="8.5"
                    fontWeight="600"
                    fontFamily="system-ui, -apple-system, sans-serif"
                  >
                    {g.label}
                  </text>
                </g>
              </g>
            );
          })}
        </g>
      )}

      {/* 8.5. CENTER LINE (CL) & PLASTER LINE (PL) PRECISION SNAP CROSSHAIRS */}
      {(clGuide || plGuide) && activeSnapItem && (
        <g className="pointer-events-none select-none">
          {clGuide && (
            <g
              key="snap-indicator-cl"
              transform={`translate(${toSvgX(0)}, ${toSvgY(activeSnapItem.y)})`}
              className="animate-in fade-in zoom-in-95 duration-100"
            >
              <circle
                r="16"
                fill="none"
                stroke="#06B6D4"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                opacity="0.8"
                className="animate-ping"
              />
              <circle r="9" fill="#082F49" fillOpacity="0.85" stroke="#06B6D4" strokeWidth="1.8" />
              <line x1="-14" y1="0" x2="-4" y2="0" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" />
              <line x1="4" y1="0" x2="14" y2="0" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" />
              <line x1="0" y1="-14" x2="0" y2="-4" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" />
              <line x1="0" y1="4" x2="0" y2="14" stroke="#06B6D4" strokeWidth="2" strokeLinecap="round" />
              <circle r="3" fill="#67E8F9" stroke="#ffffff" strokeWidth="1" />
              <g transform="translate(14, -12)">
                <rect
                  x="0"
                  y="-7"
                  width="64"
                  height="16"
                  rx="4"
                  fill="#082F49"
                  stroke="#06B6D4"
                  strokeWidth="1"
                  fillOpacity="0.95"
                />
                <text
                  x="32"
                  y="4.5"
                  fill="#67E8F9"
                  fontSize="8"
                  fontWeight="bold"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  ⌖ CL SNAP
                </text>
              </g>
            </g>
          )}

          {plGuide && (
            <g
              key="snap-indicator-pl"
              transform={`translate(${toSvgX(activeSnapItem.x)}, ${toSvgY(0)})`}
              className="animate-in fade-in zoom-in-95 duration-100"
            >
              <circle
                r="16"
                fill="none"
                stroke="#F43F5E"
                strokeWidth="1.5"
                strokeDasharray="3 3"
                opacity="0.8"
                className="animate-ping"
              />
              <circle r="9" fill="#4C0519" fillOpacity="0.85" stroke="#F43F5E" strokeWidth="1.8" />
              <line x1="-14" y1="0" x2="-4" y2="0" stroke="#F43F5E" strokeWidth="2" strokeLinecap="round" />
              <line x1="4" y1="0" x2="14" y2="0" stroke="#F43F5E" strokeWidth="2" strokeLinecap="round" />
              <line x1="0" y1="-14" x2="0" y2="-4" stroke="#F43F5E" strokeWidth="2" strokeLinecap="round" />
              <line x1="0" y1="4" x2="0" y2="14" stroke="#F43F5E" strokeWidth="2" strokeLinecap="round" />
              <circle r="3" fill="#FECDD3" stroke="#ffffff" strokeWidth="1" />
              <g transform="translate(14, -12)">
                <rect
                  x="0"
                  y="-7"
                  width="64"
                  height="16"
                  rx="4"
                  fill="#4C0519"
                  stroke="#F43F5E"
                  strokeWidth="1"
                  fillOpacity="0.95"
                />
                <text
                  x="32"
                  y="4.5"
                  fill="#FECDD3"
                  fontSize="8"
                  fontWeight="bold"
                  fontFamily="monospace"
                  textAnchor="middle"
                >
                  ⌖ PL SNAP
                </text>
              </g>
            </g>
          )}
        </g>
      )}
    </>
  );
});
