import { memo } from 'react';
import { LayerVisibility, SceneryItem, SceneDifference } from '../../types';

interface StageDiffOverlaySvgProps {
  sceneDiff?: SceneDifference;
  highlightedDiff?: { instanceId: string; type: 'added' | 'removed' | 'moved' } | null;
  layers: LayerVisibility;
  catalogMap: Map<string, SceneryItem>;
  scale: number;
  toSvgX: (meterX: number) => number;
  toSvgY: (meterY: number) => number;
}

/**
 * Pure memoized overlay for "Show Scenery Changes":
 * renders rose dashed ghost rectangles for removed items and amber dashed outlines
 * for previous positions of moved items.
 */
export const StageDiffOverlaySvg = memo(function StageDiffOverlaySvg({
  sceneDiff,
  highlightedDiff,
  layers,
  catalogMap,
  scale,
  toSvgX,
  toSvgY,
}: StageDiffOverlaySvgProps) {
  if (!sceneDiff || (!layers.showChanges && !highlightedDiff)) return null;

  return (
    <g className="transition-ghosts pointer-events-none">
      {sceneDiff.sceneryRemoved
        .filter(
          (item) =>
            layers.showChanges ||
            (highlightedDiff?.type === 'removed' && highlightedDiff.instanceId === item.instanceId)
        )
        .map((item) => {
          const catalogItem = catalogMap.get(item.elementId);
          const w = (catalogItem?.width || 1) * (item.scaleX || 1);
          const d = (catalogItem?.depth || 1) * (item.scaleY || 1);
          const isHoverHighlighted =
            highlightedDiff?.type === 'removed' && highlightedDiff.instanceId === item.instanceId;
          return (
            <g
              key={`strike-${item.instanceId}`}
              transform={`translate(${toSvgX(item.x)}, ${toSvgY(item.y)}) rotate(${item.rotation || 0})`}
            >
              <rect
                x={(-w / 2) * scale}
                y={(-d / 2) * scale}
                width={w * scale}
                height={d * scale}
                rx={3}
                fill="rgba(244, 63, 94, 0.08)"
                stroke="#f43f5e"
                strokeWidth={isHoverHighlighted ? 2.5 : 1.5}
                strokeDasharray="4 3"
                className={isHoverHighlighted ? 'animate-pulse' : ''}
              />
            </g>
          );
        })}

      {sceneDiff.sceneryMoved
        .filter(
          ({ to }) =>
            !Boolean(to.lock || to.locked) &&
            (layers.showChanges ||
              (highlightedDiff?.type === 'moved' && highlightedDiff.instanceId === to.instanceId))
        )
        .map(({ from, to }) => {
          const catalogItem = catalogMap.get(from.elementId);
          const w = (catalogItem?.width || 1) * (from.scaleX || 1);
          const d = (catalogItem?.depth || 1) * (from.scaleY || 1);
          const isHoverHighlighted =
            highlightedDiff?.type === 'moved' && highlightedDiff.instanceId === to.instanceId;
          return (
            <g
              key={`moved-ghost-${from.instanceId}`}
              className={isHoverHighlighted ? 'animate-pulse' : ''}
            >
              <g
                transform={`translate(${toSvgX(from.x)}, ${toSvgY(from.y)}) rotate(${from.rotation || 0})`}
              >
                <rect
                  x={(-w / 2) * scale}
                  y={(-d / 2) * scale}
                  width={w * scale}
                  height={d * scale}
                  rx={3}
                  fill="rgba(245, 158, 11, 0.08)"
                  stroke="#f59e0b"
                  strokeWidth={isHoverHighlighted ? 2.5 : 1.5}
                  strokeDasharray="4 3"
                  opacity="0.85"
                  className="transition-all duration-180 ease-out"
                />
              </g>
            </g>
          );
        })}
    </g>
  );
});
