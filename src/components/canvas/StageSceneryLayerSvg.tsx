import React, { memo } from 'react';
import {
  LayerVisibility,
  SceneryItem,
  SceneDifference,
  StagePlacement,
  UserProfile,
} from '../../types';
import { StageSafetyReport } from '../../types/safety';
import { computePlacementDropShadowFilter } from '../../utils/geometry';
import { getCategoryOutlineColor, isCategoryVisibleInLayers } from '../../utils/layerVisibility';
import { isLightingItem } from '../../utils/lightingZones';
import { ScenerySilhouette } from '../../utils/scenerySilhouettes';
import { triggerHaptic } from '../../utils/CollisionEngine';

interface StageSceneryLayerSvgProps {
  sortedSceneryPlacements: StagePlacement[];
  catalogMap: Map<string, SceneryItem>;
  layers: LayerVisibility;
  selectedId: string | null;
  selectedIds?: string[];
  hoveredId: string | null;
  collidingIds: Set<string>;
  sceneDiff?: SceneDifference;
  highlightedDiff?: { instanceId: string; type: 'added' | 'removed' | 'moved' } | null;
  safetyReport?: StageSafetyReport;
  draggingTargetId?: string;
  isDraggingActive: boolean;
  isRotating: boolean;
  isHandPanMode: boolean;
  profile: UserProfile;
  theme: 'light' | 'dark';
  isLight: boolean;
  scale: number;
  toSvgX: (meterX: number) => number;
  toSvgY: (meterY: number) => number;
  onHoverChange: (id: string | null, leavingId?: string) => void;
  onPlacementDoubleClick: (placement: StagePlacement, e: React.MouseEvent) => void;
  onPlacementMouseDown: (placement: StagePlacement, e: React.MouseEvent) => void;
  onPlacementContextMenu: (placement: StagePlacement, e: React.MouseEvent) => void;
  onUnlockClick: (placement: StagePlacement, e: React.MouseEvent | React.TouchEvent) => void;
}

/**
 * Pure memoized SVG layer for physical scenery, structures, textiles, and furniture placements.
 */
export const StageSceneryLayerSvg = memo(function StageSceneryLayerSvg({
  sortedSceneryPlacements,
  catalogMap,
  layers,
  selectedId,
  selectedIds,
  hoveredId,
  collidingIds,
  sceneDiff,
  highlightedDiff,
  safetyReport,
  draggingTargetId,
  isDraggingActive,
  isRotating,
  isHandPanMode,
  profile,
  theme,
  isLight,
  scale,
  toSvgX,
  toSvgY,
  onHoverChange,
  onPlacementDoubleClick,
  onPlacementMouseDown,
  onPlacementContextMenu,
  onUnlockClick,
}: StageSceneryLayerSvgProps) {
  return (
    <>
      {sortedSceneryPlacements.map((placement) => {
        const item = catalogMap.get(placement.elementId);
        if (!item || !placement.visible) return null;
        if (isLightingItem(item)) return null;

        if (!isCategoryVisibleInLayers(item.category, layers)) return null;
        if (layers.masterLayer === false && placement.isMaster) return null;
        if (layers.sceneLayer === false && !placement.isMaster) return null;

        const isSelected =
          (selectedIds && selectedIds.includes(placement.instanceId)) ||
          selectedId === placement.instanceId;
        const isHovered = hoveredId === placement.instanceId;
        const isColliding = collidingIds.has(placement.instanceId);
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

        const w = item.width * (placement.scaleX || 1) * scale;
        const d = item.depth * (placement.scaleY || 1) * scale;

        const dropShadowFilter = computePlacementDropShadowFilter(placement, item, {
          isSelected,
          isLight,
          globalDropShadowsEnabled: layers.dropShadows !== false,
          isMasterSubdued: Boolean(placement.isMaster && layers.sceneLayer !== false),
        });

        const categoryOutlineColor = getCategoryOutlineColor(item.category, layers);

        return (
          <g
            key={placement.instanceId}
            data-placement-id={placement.instanceId}
            transform={`translate(${toSvgX(placement.x)}, ${toSvgY(placement.y)})`}
            onMouseEnter={() => onHoverChange(placement.instanceId)}
            onMouseLeave={() => onHoverChange(null, placement.instanceId)}
            onDoubleClick={(e) => onPlacementDoubleClick(placement, e)}
            onMouseDown={(e) => onPlacementMouseDown(placement, e)}
            onContextMenu={(e) => onPlacementContextMenu(placement, e)}
            className={
              isHandPanMode
                ? 'cursor-grab'
                : isItemLocked
                ? 'cursor-pointer'
                : 'cursor-grab active:cursor-grabbing'
            }
            opacity={
              placement.isMaster && layers.sceneLayer !== false && !isSelected
                ? 0.38
                : isSubdued
                ? 0.45
                : (placement.opacity ?? 1)
            }
          >
            <g filter={dropShadowFilter}>
              <g transform={`rotate(${placement.rotation || 0})`}>
                <rect
                  x={-Math.max(w, 44) / 2}
                  y={-Math.max(d, 44) / 2}
                  width={Math.max(w, 44)}
                  height={Math.max(d, 44)}
                  fill="transparent"
                  stroke="none"
                  pointerEvents="auto"
                  className="select-none"
                  aria-hidden="true"
                />

                <ScenerySilhouette
                  item={item}
                  placement={placement}
                  w={w}
                  d={d}
                  isSelected={isSelected}
                  isHovered={isHovered}
                  isColliding={isColliding}
                  isDiffHighlighted={isDiffHighlighted}
                  diffType={highlightedDiff?.type}
                  theme={theme}
                />
              </g>
            </g>

            <g transform={`rotate(${placement.rotation || 0})`}>
              {categoryOutlineColor &&
                (item.shape === 'circle' ? (
                  <ellipse
                    cx={0}
                    cy={0}
                    rx={w / 2 + 0.5}
                    ry={d / 2 + 0.5}
                    fill="none"
                    stroke={categoryOutlineColor}
                    strokeWidth={isHovered || isSelected ? 2.4 : 2}
                    strokeOpacity={isSubdued ? 0.45 : isItemLocked ? 0.85 : 0.94}
                    className="pointer-events-none"
                    data-category-outline={item.category}
                    data-outline-color={categoryOutlineColor}
                    data-locked={isItemLocked ? 'true' : 'false'}
                    data-selected={isSelected ? 'true' : 'false'}
                  />
                ) : (
                  <rect
                    x={-w / 2 - 0.5}
                    y={-d / 2 - 0.5}
                    width={w + 1}
                    height={d + 1}
                    rx={item.category === 'furniture' ? 4 : 2.5}
                    fill="none"
                    stroke={categoryOutlineColor}
                    strokeWidth={isHovered || isSelected ? 2.4 : 2}
                    strokeOpacity={isSubdued ? 0.45 : isItemLocked ? 0.85 : 0.94}
                    className="pointer-events-none"
                    data-category-outline={item.category}
                    data-outline-color={categoryOutlineColor}
                    data-locked={isItemLocked ? 'true' : 'false'}
                    data-selected={isSelected ? 'true' : 'false'}
                  />
                ))}

              {isSelected && (
                <g className="pointer-events-none select-none">
                  <rect
                    x={-w / 2 - 2.5}
                    y={-d / 2 - 2.5}
                    width={w + 5}
                    height={d + 5}
                    rx={3}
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
                      key={`handle-${idx}`}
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

              {(isSelected || isHovered) && !isDraggingActive && (
                <path
                  d="M -2.5 -1.5 L 0 -4.5 L 2.5 -1.5 Z"
                  transform={`translate(0, ${-d / 2})`}
                  fill={isLight ? '#64748B' : '#CBD5E1'}
                  opacity={0.5}
                  className="pointer-events-none select-none"
                />
              )}

              {placement.colorLabel &&
                (item.shape === 'circle' ? (
                  <ellipse
                    cx={0}
                    cy={0}
                    rx={w / 2 + (categoryOutlineColor ? 4.5 : 1.5)}
                    ry={d / 2 + (categoryOutlineColor ? 4.5 : 1.5)}
                    fill="none"
                    stroke={placement.colorLabel}
                    strokeWidth="2.2"
                    strokeOpacity="0.9"
                    className="pointer-events-none"
                    data-color-label={placement.colorLabel}
                  />
                ) : (
                  <rect
                    x={-w / 2 - (categoryOutlineColor ? 4.5 : 1.5)}
                    y={-d / 2 - (categoryOutlineColor ? 4.5 : 1.5)}
                    width={w + (categoryOutlineColor ? 9 : 3)}
                    height={d + (categoryOutlineColor ? 9 : 3)}
                    rx={3}
                    fill="none"
                    stroke={placement.colorLabel}
                    strokeWidth="2.2"
                    strokeOpacity="0.9"
                    className="pointer-events-none"
                    data-color-label={placement.colorLabel}
                  />
                ))}

              {isDiffHighlighted && (
                <rect
                  x={-w / 2 - 4}
                  y={-d / 2 - 4}
                  width={w + 8}
                  height={d + 8}
                  rx={item.category === 'furniture' ? 5 : 2}
                  fill={
                    highlightedDiff?.type === 'added'
                      ? 'rgba(16, 185, 129, 0.15)'
                      : 'rgba(245, 158, 11, 0.15)'
                  }
                  stroke={highlightedDiff?.type === 'added' ? '#10b981' : '#f59e0b'}
                  strokeWidth="2"
                  strokeDasharray="4 3"
                  className="animate-pulse pointer-events-none transition-all duration-180 ease-out"
                />
              )}

              {(() => {
                const loadInfo = safetyReport?.platformLoadsById?.[placement.instanceId];
                if (!loadInfo || !loadInfo.isOverloaded || loadInfo.isIgnored) return null;
                return (
                  <g className="pointer-events-none select-none">
                    <rect
                      x={-w / 2 - 3}
                      y={-d / 2 - 3}
                      width={w + 6}
                      height={d + 6}
                      rx={3}
                      fill="rgba(220, 38, 38, 0.14)"
                      stroke="#dc2626"
                      strokeWidth="2"
                    />
                    <g transform={`translate(0, ${d / 2 + 11}) rotate(${-(placement.rotation || 0)})`}>
                      <rect
                        x="-44"
                        y="-8"
                        width="88"
                        height="16"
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
                        ⚠ {loadInfo.currentLoadKg}/{loadInfo.maxLoadKg} кг
                      </text>
                    </g>
                  </g>
                );
              })()}

              {(() => {
                const isItemDragged =
                  draggingTargetId === placement.instanceId || (isDraggingActive && isSelected);
                if (isItemDragged || isRotating) return null;

                const isTechLabels =
                  layers.sceneryLabels !== undefined
                    ? layers.sceneryLabels
                    : profile === 'technician';
                const showBadge = isTechLabels || isSelected || isHovered;
                if (!showBadge) return null;

                const baseName = placement.name || item.name;
                const labelText = placement.tag ? `${baseName} · ${placement.tag}` : baseName;
                const rot = placement.rotation || 0;
                const badgeW = Math.max(40, Math.min(156, labelText.length * 6.2 + 16));
                const badgeH = 18;
                const labelYOffset = -d / 2 - 14;

                return (
                  <g
                    transform={`translate(0, ${labelYOffset}) rotate(${-rot})`}
                    className="pointer-events-none select-none transition-transform duration-100 ease-out"
                    filter="drop-shadow(0 1px 4px rgba(0,0,0,0.14))"
                  >
                    <rect
                      x={-badgeW / 2}
                      y={-badgeH / 2}
                      width={badgeW}
                      height={badgeH}
                      rx={7}
                      fill={isLight ? 'rgba(255,255,255,0.96)' : 'rgba(30,28,26,0.94)'}
                      stroke={
                        isColliding
                          ? '#E5484D'
                          : isSelected
                          ? '#2563EB'
                          : placement.isMaster
                          ? '#D97706'
                          : isLight
                          ? 'rgba(0,0,0,0.12)'
                          : 'rgba(255,255,255,0.16)'
                      }
                      strokeWidth={isSelected || isColliding ? 1.2 : 0.8}
                    />
                    {placement.isMaster && (
                      <circle cx={-badgeW / 2 + 7} cy={0} r={2.3} fill="#D97706" />
                    )}
                    {!placement.isMaster && placement.colorLabel && (
                      <circle cx={-badgeW / 2 + 7} cy={0} r={2.8} fill={placement.colorLabel} />
                    )}
                    <text
                      x={placement.isMaster || placement.colorLabel ? 3 : 0}
                      y={3.2}
                      fill={
                        isColliding
                          ? isLight
                            ? '#DC2626'
                            : '#FCA5A5'
                          : isSelected
                          ? isLight
                            ? '#1D4ED8'
                            : '#93C5FD'
                          : isLight
                          ? '#242424'
                          : '#F8FAFC'
                      }
                      fontSize="8.5"
                      fontWeight={isSelected || placement.isMaster ? '600' : '500'}
                      fontFamily="system-ui, -apple-system, sans-serif"
                      textAnchor="middle"
                      className="select-none tracking-tight"
                    >
                      {labelText.length > 22 ? `${labelText.slice(0, 21)}…` : labelText}
                    </text>
                  </g>
                );
              })()}

              {isItemLocked && (isSelected || isHovered) && (
                <g
                  transform={`translate(${w / 2 - 10}, ${-d / 2 + 10}) rotate(${-(placement.rotation || 0)})`}
                  className="cursor-pointer pointer-events-auto select-none"
                  filter="drop-shadow(0 2px 5px rgba(0,0,0,0.22))"
                  onClick={(e) => {
                    triggerHaptic(12);
                    onUnlockClick(placement, e);
                  }}
                  onTouchStart={(e) => {
                    triggerHaptic(12);
                    onUnlockClick(placement, e);
                  }}
                >
                  <circle r="22" fill="transparent" />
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
                  <circle cx="0" cy="1" r="0.85" fill={isLight ? '#78350f' : '#451a03'} />
                  <path
                    d="M-0.5 1.5 L0.5 1.5 L0.3 3.2 L-0.3 3.2 Z"
                    fill={isLight ? '#78350f' : '#451a03'}
                  />
                </g>
              )}
            </g>
          </g>
        );
      })}
    </>
  );
});
