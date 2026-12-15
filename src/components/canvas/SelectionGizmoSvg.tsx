import React, { memo } from 'react';
import { Point, SceneryItem, StagePlacement } from '../../types';
import { GroupResizeHandle, normalizeMarqueeRect } from '../../utils/geometry';
import {
  GroupTransformSession,
  MultiSelectionBoundsInfo,
} from '../../hooks/canvas/useCanvasDragAndTransform';
import { MarqueeSession } from '../../hooks/canvas/useMarqueeSelection';

interface SelectionGizmoSvgProps {
  multiSelectionBounds: MultiSelectionBoundsInfo | null;
  groupTransform: GroupTransformSession | null;
  selectedPlacement: StagePlacement | null;
  catalogMap: Map<string, SceneryItem>;
  isRotating: boolean;
  isRulerActive: boolean;
  rulerPoints: { start: Point | null; current: Point | null };
  marqueeSession: MarqueeSession | null;
  isLight: boolean;
  scale: number;
  toSvgX: (meterX: number) => number;
  toSvgY: (meterY: number) => number;
  onStartGroupResize: (handle: GroupResizeHandle, clientX: number, clientY: number) => void;
  onStartGroupRotate: (clientX: number, clientY: number) => void;
  onStartHandleTouch: (
    e: React.TouchEvent,
    fn: (clientX: number, clientY: number) => void
  ) => void;
  onStartSingleRotationMouse: (e: React.MouseEvent) => void;
  onStartSingleRotationTouch: (e: React.TouchEvent) => void;
  onClickSingleRotationStep: (e: React.MouseEvent, currentAngle: number) => void;
}

/**
 * Pure memoized interactive gizmos: group 8-handle resize & continuous rotation box,
 * single-object rotation handle, ruler line, and marquee rectangle overlay.
 */
export const SelectionGizmoSvg = memo(function SelectionGizmoSvg({
  multiSelectionBounds,
  groupTransform,
  selectedPlacement,
  catalogMap,
  isRotating,
  isRulerActive,
  rulerPoints,
  marqueeSession,
  isLight,
  scale,
  toSvgX,
  toSvgY,
  onStartGroupResize,
  onStartGroupRotate,
  onStartHandleTouch,
  onStartSingleRotationMouse,
  onStartSingleRotationTouch,
  onClickSingleRotationStep,
}: SelectionGizmoSvgProps) {
  return (
    <>
      {/* Unified Interactive Bounding Box for Group Selection */}
      {multiSelectionBounds && (() => {
        const isGroupRotating = groupTransform?.mode === 'rotate';
        const isGroupResizing = groupTransform?.mode === 'resize';
        const box = isGroupRotating ? groupTransform.startBoxSvg : multiSelectionBounds;
        const bx = box.x;
        const by = box.y;
        const bw = box.width;
        const bh = box.height;
        const cx = box.centerX;
        const cy = box.centerY;
        const canTransformGroup = multiSelectionBounds.hasUnlockedItems;

        const boxStroke = canTransformGroup
          ? isLight
            ? '#2563EB'
            : '#38BDF8'
          : '#94A3B8';
        const boxFill = canTransformGroup
          ? isLight
            ? 'rgba(37, 99, 235, 0.04)'
            : 'rgba(56, 189, 248, 0.05)'
          : 'rgba(148, 163, 184, 0.04)';

        const cornerHandles: Array<{ id: GroupResizeHandle; x: number; y: number; cursor: string }> = [
          { id: 'nw', x: bx, y: by, cursor: 'nwse-resize' },
          { id: 'ne', x: bx + bw, y: by, cursor: 'nesw-resize' },
          { id: 'se', x: bx + bw, y: by + bh, cursor: 'nwse-resize' },
          { id: 'sw', x: bx, y: by + bh, cursor: 'nesw-resize' },
        ];

        const edgeHandles: Array<{
          id: GroupResizeHandle;
          x: number;
          y: number;
          w: number;
          h: number;
          cursor: string;
        }> = [
          { id: 'n', x: cx, y: by, w: 14, h: 5, cursor: 'ns-resize' },
          { id: 's', x: cx, y: by + bh, w: 14, h: 5, cursor: 'ns-resize' },
          { id: 'w', x: bx, y: cy, w: 5, h: 14, cursor: 'ew-resize' },
          { id: 'e', x: bx + bw, y: cy, w: 5, h: 14, cursor: 'ew-resize' },
        ];

        return (
          <g
            className="group-selection-bounding-box animate-in fade-in duration-150"
            transform={
              isGroupRotating ? `rotate(${groupTransform.currentDeltaDeg}, ${cx}, ${cy})` : undefined
            }
            onDoubleClick={(e) => e.stopPropagation()}
          >
            <rect
              x={bx}
              y={by}
              width={bw}
              height={bh}
              rx={4}
              fill={boxFill}
              stroke={boxStroke}
              strokeWidth="1.5"
              strokeDasharray={isGroupRotating || isGroupResizing ? undefined : '5 3'}
              className="pointer-events-none"
            />

            {isGroupRotating && (
              <g className="pointer-events-none">
                <circle cx={cx} cy={cy} r={4} fill="#FFFFFF" stroke={boxStroke} strokeWidth={1.5} />
                <line x1={cx - 7} y1={cy} x2={cx + 7} y2={cy} stroke={boxStroke} strokeWidth={1.2} />
                <line x1={cx} y1={cy - 7} x2={cx} y2={cy + 7} stroke={boxStroke} strokeWidth={1.2} />
              </g>
            )}

            {edgeHandles.map((h) => (
              <g
                key={`group-edge-${h.id}`}
                style={{ cursor: canTransformGroup ? h.cursor : 'not-allowed' }}
                className={canTransformGroup ? 'pointer-events-auto' : 'pointer-events-none opacity-60'}
                onMouseDown={(e) => {
                  if (!canTransformGroup) return;
                  e.stopPropagation();
                  e.preventDefault();
                  onStartGroupResize(h.id, e.clientX, e.clientY);
                }}
                onTouchStart={(e) => {
                  if (!canTransformGroup) return;
                  onStartHandleTouch(e, (tx, ty) => onStartGroupResize(h.id, tx, ty));
                }}
              >
                <rect x={h.x - 10} y={h.y - 10} width={20} height={20} fill="transparent" />
                <rect
                  x={h.x - h.w / 2}
                  y={h.y - h.h / 2}
                  width={h.w}
                  height={h.h}
                  rx={2.5}
                  fill="#FFFFFF"
                  stroke={boxStroke}
                  strokeWidth={1.75}
                />
              </g>
            ))}

            {cornerHandles.map((h) => (
              <g
                key={`group-corner-${h.id}`}
                style={{ cursor: canTransformGroup ? h.cursor : 'not-allowed' }}
                className={canTransformGroup ? 'pointer-events-auto' : 'pointer-events-none opacity-60'}
                onMouseDown={(e) => {
                  if (!canTransformGroup) return;
                  e.stopPropagation();
                  e.preventDefault();
                  onStartGroupResize(h.id, e.clientX, e.clientY);
                }}
                onTouchStart={(e) => {
                  if (!canTransformGroup) return;
                  onStartHandleTouch(e, (tx, ty) => onStartGroupResize(h.id, tx, ty));
                }}
              >
                <rect x={h.x - 10} y={h.y - 10} width={20} height={20} fill="transparent" />
                <rect
                  x={h.x - 4.5}
                  y={h.y - 4.5}
                  width={9}
                  height={9}
                  rx={2}
                  fill="#FFFFFF"
                  stroke={boxStroke}
                  strokeWidth={2}
                />
              </g>
            ))}

            {canTransformGroup && (
              <g
                style={{ cursor: isGroupRotating ? 'grabbing' : 'grab' }}
                className="pointer-events-auto"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  onStartGroupRotate(e.clientX, e.clientY);
                }}
                onTouchStart={(e) => onStartHandleTouch(e, onStartGroupRotate)}
              >
                <line
                  x1={bx + bw / 2}
                  y1={by}
                  x2={bx + bw / 2}
                  y2={by - 24}
                  stroke={boxStroke}
                  strokeWidth="1.5"
                  strokeDasharray="2 2"
                />
                <circle cx={bx + bw / 2} cy={by - 24} r={16} fill="transparent" />
                <circle
                  cx={bx + bw / 2}
                  cy={by - 24}
                  r={10}
                  fill={isLight ? '#2563EB' : '#0284C7'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                  className="transition-transform"
                />
                <text
                  x={bx + bw / 2}
                  y={by - 20.5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="11"
                  fontWeight="bold"
                  fontFamily="sans-serif"
                  className="pointer-events-none select-none"
                >
                  ↻
                </text>
              </g>
            )}

            {(isGroupResizing || isGroupRotating) && (
              <g
                className="pointer-events-none"
                transform={
                  isGroupRotating
                    ? `rotate(${-groupTransform.currentDeltaDeg}, ${cx}, ${by + bh + 20})`
                    : undefined
                }
              >
                <rect
                  x={cx - 46}
                  y={by + bh + 10}
                  width={92}
                  height={20}
                  rx={6}
                  fill={isLight ? '#1C1917' : '#0F172A'}
                  stroke={boxStroke}
                  strokeWidth={1}
                />
                <text
                  x={cx}
                  y={by + bh + 23.5}
                  textAnchor="middle"
                  fill="#FFFFFF"
                  fontSize="10"
                  fontWeight="700"
                  fontFamily="monospace"
                >
                  {isGroupRotating
                    ? `↻ ${groupTransform.currentDeltaDeg > 0 ? `+${groupTransform.currentDeltaDeg}` : groupTransform.currentDeltaDeg}°`
                    : `${groupTransform.currentWidth.toFixed(2)}×${groupTransform.currentDepth.toFixed(2)} м`}
                </text>
              </g>
            )}
          </g>
        );
      })()}

      {/* 6. SINGLE SCENERY ROTATION GIZMO */}
      {selectedPlacement &&
        !(selectedPlacement.isLocked || selectedPlacement.lock || selectedPlacement.locked) && (
          <g
            transform={`translate(${toSvgX(selectedPlacement.x)}, ${toSvgY(selectedPlacement.y)}) rotate(${selectedPlacement.rotation || 0})`}
            className="rotation-gizmo pointer-events-auto select-none"
          >
            {(() => {
              const item = catalogMap.get(selectedPlacement.elementId);
              const itemDepth =
                (selectedPlacement.customDepth || item?.depth || 1) *
                (selectedPlacement.scaleY || 1);
              const stemTop = -(itemDepth * scale) / 2;
              const knobY = stemTop - 26;
              const currentAngle = Math.round(selectedPlacement.rotation || 0);

              return (
                <g>
                  <line
                    x1={0}
                    y1={stemTop}
                    x2={0}
                    y2={knobY}
                    stroke="#2563EB"
                    strokeWidth="1.2"
                    strokeOpacity="0.8"
                    className="pointer-events-none"
                  />

                  <circle
                    cx={0}
                    cy={knobY}
                    r="24"
                    fill="transparent"
                    stroke="none"
                    className="cursor-pointer"
                    onMouseDown={onStartSingleRotationMouse}
                    onTouchStart={onStartSingleRotationTouch}
                    onClick={(e) => onClickSingleRotationStep(e, currentAngle)}
                  />

                  <circle
                    cx={0}
                    cy={knobY}
                    r="7.5"
                    fill="#2563EB"
                    stroke="#ffffff"
                    strokeWidth="1.5"
                    className="cursor-pointer transition-transform pointer-events-none"
                    filter="drop-shadow(0 1px 3px rgba(0,0,0,0.22))"
                  />
                  <text
                    x={0}
                    y={knobY + 3.2}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize="9"
                    fontWeight="700"
                    fontFamily="sans-serif"
                    className="pointer-events-none select-none"
                  >
                    ↻
                  </text>

                  {isRotating && (
                    <g transform={`translate(16, ${knobY})`} className="pointer-events-none select-none">
                      <rect
                        x="-4"
                        y="-8"
                        width="32"
                        height="16"
                        rx="4"
                        fill={isLight ? '#0f172a' : '#1e293b'}
                        stroke="#38bdf8"
                        strokeWidth="1"
                      />
                      <text
                        x="12"
                        y="3.5"
                        textAnchor="middle"
                        fill="#38bdf8"
                        fontSize="9"
                        fontWeight="bold"
                        fontFamily="monospace"
                      >
                        {currentAngle}°
                      </text>
                    </g>
                  )}
                </g>
              );
            })()}
          </g>
        )}

      {/* 7. RULER MEASUREMENT LINE */}
      {isRulerActive && rulerPoints.start && rulerPoints.current && (
        <g>
          <line
            x1={toSvgX(rulerPoints.start.x)}
            y1={toSvgY(rulerPoints.start.y)}
            x2={toSvgX(rulerPoints.current.x)}
            y2={toSvgY(rulerPoints.current.y)}
            stroke="#f59e0b"
            strokeWidth="2"
            strokeDasharray="4 2"
          />
          <circle cx={toSvgX(rulerPoints.start.x)} cy={toSvgY(rulerPoints.start.y)} r="4" fill="#f59e0b" />
          <circle cx={toSvgX(rulerPoints.current.x)} cy={toSvgY(rulerPoints.current.y)} r="4" fill="#f59e0b" />
        </g>
      )}

      {/* 9. MARQUEE SELECTION RECTANGLE OVERLAY */}
      {marqueeSession && marqueeSession.hasMoved && (() => {
        const mRect = normalizeMarqueeRect(marqueeSession.startMeters, marqueeSession.currentMeters);
        const rx = toSvgX(mRect.minX);
        const ry = toSvgY(mRect.maxY);
        const rw = Math.max(1, (mRect.maxX - mRect.minX) * scale);
        const rh = Math.max(1, (mRect.maxY - mRect.minY) * scale);
        const wm = (mRect.maxX - mRect.minX).toFixed(1);
        const dm = (mRect.maxY - mRect.minY).toFixed(1);
        const badgeLabel =
          marqueeSession.matchedCount > 0
            ? `${wm} × ${dm} м · Вибрано: ${marqueeSession.matchedCount}`
            : `${wm} × ${dm} м`;
        const pillW = Math.max(84, Math.round(badgeLabel.length * 6.4) + 14);
        return (
          <g id="stage-marquee-selection-overlay" className="pointer-events-none select-none">
            <rect
              id="stage-marquee-selection-rect"
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              rx={3}
              fill="#2563EB"
              fillOpacity={isLight ? 0.11 : 0.18}
              stroke="#2563EB"
              strokeWidth={1.5}
              strokeDasharray="6 3"
            />
            <g transform={`translate(${rx + rw}, ${ry + rh + 16})`}>
              <rect
                x={-pillW}
                y={-11}
                width={pillW}
                height={20}
                rx={6}
                fill={isLight ? '#1E293B' : '#0F172A'}
                fillOpacity={0.92}
                stroke="#3B82F6"
                strokeWidth={1}
              />
              <text
                x={-pillW / 2}
                y={2.5}
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="10"
                fontWeight="600"
                fontFamily="monospace"
              >
                {badgeLabel}
              </text>
            </g>
          </g>
        );
      })()}
    </>
  );
});
