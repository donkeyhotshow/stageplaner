import React, { memo } from 'react';
import { StageDimensions } from '../../types';
import { PlanUnderlayConfig } from '../../types/importPlan';

interface StageBlueprintSvgProps {
  dimensions: StageDimensions;
  scale: number;
  isLight: boolean;
  effectiveTechnicalOpacity: number;
  isRulerActive: boolean;
  planUnderlay?: PlanUnderlayConfig;
  toSvgX: (meterX: number) => number;
  toSvgY: (meterY: number) => number;
  children?: React.ReactNode;
}

/**
 * Pure memoized stage blueprint architectural layers:
 * cyclorama wall, wings, deck & planks, apron/proscenium, CAD dimensions,
 * calibrated underlay, audience hall, metric grid, and PL/CL datum axes.
 */
export const StageBlueprintSvg = memo(function StageBlueprintSvg({
  dimensions,
  scale,
  isLight,
  effectiveTechnicalOpacity,
  isRulerActive,
  planUnderlay,
  toSvgX,
  toSvgY,
  children,
}: StageBlueprintSvgProps) {
  const halfW = dimensions.width / 2;
  const halfProscenium = dimensions.prosceniumWidth / 2;

  return (
    <>
      {/* Cyclorama / Backstage wall boundary */}
      <rect
        x={toSvgX(-halfW - 2)}
        y={toSvgY(dimensions.depth + 1.5)}
        width={(dimensions.width + 4) * scale}
        height={0.8 * scale}
        fill={isLight ? '#E5E9EF' : '#1e293b'}
        stroke={isLight ? '#CBD5E1' : '#334155'}
        strokeWidth="1"
      />

      {/* Left Wing (Куліси зліва) */}
      <rect
        x={toSvgX(-halfW - (dimensions.wingsWidth || 3))}
        y={toSvgY(dimensions.depth)}
        width={(dimensions.wingsWidth || 3) * scale}
        height={dimensions.depth * scale}
        fill={isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.025)'}
        stroke={isLight ? '#CBD5E1' : 'rgba(255, 255, 255, 0.06)'}
        strokeWidth="1"
        strokeDasharray="6 4"
      />

      {/* Right Wing (Куліси справа) */}
      <rect
        x={toSvgX(halfW)}
        y={toSvgY(dimensions.depth)}
        width={(dimensions.wingsWidth || 3) * scale}
        height={dimensions.depth * scale}
        fill={isLight ? 'rgba(0, 0, 0, 0.02)' : 'rgba(255, 255, 255, 0.025)'}
        stroke={isLight ? '#CBD5E1' : 'rgba(255, 255, 255, 0.06)'}
        strokeWidth="1"
        strokeDasharray="6 4"
      />

      <defs>
        <radialGradient id="stage-spotlight-glow" cx="50%" cy="40%" r="55%">
          <stop offset="0%" stopColor={isLight ? '#fef3c7' : '#7c3aed'} stopOpacity={isLight ? 0.18 : 0.08} />
          <stop offset="60%" stopColor={isLight ? '#fde68a' : '#3b82f6'} stopOpacity={isLight ? 0.06 : 0.03} />
          <stop offset="100%" stopColor={isLight ? '#FAF7F2' : '#1A1816'} stopOpacity="0" />
        </radialGradient>
        <pattern id="stage-wood-planks" width="100" height="24" patternUnits="userSpaceOnUse">
          <line
            x1="0"
            y1="0"
            x2="100"
            y2="0"
            stroke={isLight ? 'rgba(0,0,0,0.025)' : 'rgba(255,255,255,0.015)'}
            strokeWidth="0.6"
          />
          <line
            x1="0"
            y1="24"
            x2="100"
            y2="24"
            stroke={isLight ? 'rgba(0,0,0,0.035)' : 'rgba(0,0,0,0.3)'}
            strokeWidth="0.6"
          />
        </pattern>
        <marker id="cad-arrow-start" markerWidth="6" markerHeight="6" refX="1" refY="3" orient="auto">
          <path d="M5,1 L1,3 L5,5" fill="none" stroke="#85817B" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
        <marker id="cad-arrow-end" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto">
          <path d="M1,1 L5,3 L1,5" fill="none" stroke="#85817B" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" />
        </marker>
      </defs>

      {/* Main Stage Floor */}
      <rect
        className="stage-floor-bg"
        x={toSvgX(-halfW)}
        y={toSvgY(dimensions.depth)}
        width={dimensions.width * scale}
        height={dimensions.depth * scale}
        fill={isLight ? '#FFFFFF' : '#221F1C'}
        stroke={isLight ? '#CBD3DE' : 'rgba(255, 255, 255, 0.08)'}
        strokeWidth="1.2"
      />
      <rect
        x={toSvgX(-halfW)}
        y={toSvgY(dimensions.depth)}
        width={dimensions.width * scale}
        height={dimensions.depth * scale}
        fill="url(#stage-wood-planks)"
        className="pointer-events-none"
      />
      <ellipse
        cx={0}
        cy={toSvgY(dimensions.depth * 0.48)}
        rx={halfW * scale * 0.9}
        ry={dimensions.depth * scale * 0.65}
        fill="url(#stage-spotlight-glow)"
        className="pointer-events-none"
      />

      {/* Apron / Proscenium */}
      <path
        d={`M ${toSvgX(-halfProscenium)} ${toSvgY(0)} 
            L ${toSvgX(halfProscenium)} ${toSvgY(0)} 
            L ${toSvgX(halfProscenium - 0.5)} ${toSvgY(-dimensions.apronDepth)} 
            L ${toSvgX(-halfProscenium + 0.5)} ${toSvgY(-dimensions.apronDepth)} Z`}
        fill={isLight ? '#F5EFE6' : '#282420'}
        stroke={isLight ? '#DDD5C7' : 'rgba(255, 255, 255, 0.1)'}
        strokeWidth="1.5"
      />

      {/* Calibrated Architectural Plan Underlay */}
      {planUnderlay && planUnderlay.visible !== false && planUnderlay.dataUrl && (
        <g
          id="stage-plan-underlay"
          className="pointer-events-none"
          opacity={planUnderlay.opacity}
          transform={`translate(${toSvgX(planUnderlay.offsetX)}, ${toSvgY(dimensions.depth / 2 + planUnderlay.offsetY)}) rotate(${planUnderlay.rotationDeg || 0})`}
        >
          <image
            href={planUnderlay.dataUrl}
            x={-(planUnderlay.widthMeters * scale) / 2}
            y={-(planUnderlay.depthMeters * scale) / 2}
            width={planUnderlay.widthMeters * scale}
            height={planUnderlay.depthMeters * scale}
            preserveAspectRatio="xMidYMid meet"
          />
        </g>
      )}

      {/* Downstage central apron steps */}
      <g className="pointer-events-none select-none">
        <line
          x1={toSvgX(-1.4)}
          y1={toSvgY(-dimensions.apronDepth)}
          x2={toSvgX(1.4)}
          y2={toSvgY(-dimensions.apronDepth)}
          stroke="#85817B"
          strokeWidth="1.2"
        />
        <line
          x1={toSvgX(-1.25)}
          y1={toSvgY(-dimensions.apronDepth - 0.22)}
          x2={toSvgX(1.25)}
          y2={toSvgY(-dimensions.apronDepth - 0.22)}
          stroke="#85817B"
          strokeWidth="0.8"
        />
        <line
          x1={toSvgX(-1.1)}
          y1={toSvgY(-dimensions.apronDepth - 0.44)}
          x2={toSvgX(1.1)}
          y2={toSvgY(-dimensions.apronDepth - 0.44)}
          stroke="#85817B"
          strokeWidth="0.8"
        />
      </g>

      {/* Top CAD Horizontal Dimension Line */}
      <g className="sc-phone-hide pointer-events-none select-none">
        <line
          x1={toSvgX(-halfW)}
          y1={toSvgY(dimensions.depth)}
          x2={toSvgX(-halfW)}
          y2={toSvgY(dimensions.depth + 1.35)}
          stroke="#85817B"
          strokeWidth="0.75"
          opacity="0.6"
        />
        <line
          x1={toSvgX(halfW)}
          y1={toSvgY(dimensions.depth)}
          x2={toSvgX(halfW)}
          y2={toSvgY(dimensions.depth + 1.35)}
          stroke="#85817B"
          strokeWidth="0.75"
          opacity="0.6"
        />
        <line
          x1={toSvgX(-halfW)}
          y1={toSvgY(dimensions.depth + 1.05)}
          x2={toSvgX(halfW)}
          y2={toSvgY(dimensions.depth + 1.05)}
          stroke="#85817B"
          strokeWidth="0.8"
          markerStart="url(#cad-arrow-start)"
          markerEnd="url(#cad-arrow-end)"
        />
        <rect x="-30" y={toSvgY(dimensions.depth + 1.05) - 8} width="60" height="16" fill="#F2EFE9" rx="2" />
        <text
          x="0"
          y={toSvgY(dimensions.depth + 1.05) + 3.5}
          fill="#242424"
          fontSize="10"
          fontFamily="monospace, sans-serif"
          fontWeight="500"
          textAnchor="middle"
        >
          {dimensions.width.toFixed(2)} m
        </text>
      </g>

      {/* Left CAD Vertical Dimension Line */}
      <g className="sc-phone-hide pointer-events-none select-none">
        <line
          x1={toSvgX(-halfW)}
          y1={toSvgY(dimensions.depth)}
          x2={toSvgX(-halfW - 1.35)}
          y2={toSvgY(dimensions.depth)}
          stroke="#85817B"
          strokeWidth="0.75"
          opacity="0.6"
        />
        <line
          x1={toSvgX(-halfW)}
          y1={toSvgY(0)}
          x2={toSvgX(-halfW - 1.35)}
          y2={toSvgY(0)}
          stroke="#85817B"
          strokeWidth="0.75"
          opacity="0.6"
        />
        <line
          x1={toSvgX(-halfW - 1.05)}
          y1={toSvgY(dimensions.depth)}
          x2={toSvgX(-halfW - 1.05)}
          y2={toSvgY(0)}
          stroke="#85817B"
          strokeWidth="0.8"
          markerStart="url(#cad-arrow-start)"
          markerEnd="url(#cad-arrow-end)"
        />
        <g transform={`translate(${toSvgX(-halfW - 1.05)}, ${toSvgY(dimensions.depth / 2)}) rotate(-90)`}>
          <rect x="-26" y="-8" width="52" height="16" fill="#F2EFE9" rx="2" />
          <text
            x="0"
            y="3.5"
            fill="#242424"
            fontSize="10"
            fontFamily="monospace, sans-serif"
            fontWeight="500"
            textAnchor="middle"
          >
            {dimensions.depth.toFixed(2)} m
          </text>
        </g>
      </g>

      {/* TECHNICAL LAYERS GROUP (Audience Hall, Metric Grid, Datum Axes, Diff Ghosts) */}
      <g style={{ opacity: effectiveTechnicalOpacity, transition: 'opacity 200ms ease' }}>
        <g className="pointer-events-none select-none">
          <path
            d={`M ${toSvgX(-halfW - 0.5)} ${toSvgY(-dimensions.apronDepth)} 
                Q 0 ${toSvgY(-dimensions.apronDepth - 2.8)} ${toSvgX(halfW + 0.5)} ${toSvgY(-dimensions.apronDepth)} 
                L ${toSvgX(halfW + 0.5)} ${toSvgY(-dimensions.apronDepth - 3.8)} 
                Q 0 ${toSvgY(-dimensions.apronDepth - 5.5)} ${toSvgX(-halfW - 0.5)} ${toSvgY(-dimensions.apronDepth - 3.8)} Z`}
            fill={isLight ? '#F1ECE1' : 'rgba(255, 255, 255, 0.012)'}
            stroke={isLight ? '#D8CEBD' : 'rgba(255, 255, 255, 0.03)'}
            strokeWidth="1"
          />
          <text
            x={0}
            y={toSvgY(-dimensions.apronDepth - 1.6)}
            fill={isLight ? '#857f72' : '#64748b'}
            fontSize="11"
            fontWeight="600"
            fontFamily="sans-serif"
            textAnchor="middle"
            letterSpacing="0.05em"
          >
            ГЛЯДАЦЬКИЙ ЗАЛ / AUDIENCE
          </text>
        </g>

        {/* METRIC GRID & AXIS LABELS */}
        <g className="stage-grid pointer-events-none select-none">
          {Array.from({ length: Math.round(dimensions.depth * 2) + 1 }, (_, i) => i * 0.5).map((yVal) => (
            <g key={`h-grid-${yVal}`}>
              <line
                x1={toSvgX(-halfW)}
                y1={toSvgY(yVal)}
                x2={toSvgX(halfW)}
                y2={toSvgY(yVal)}
                stroke={
                  yVal % 1 === 0
                    ? isLight
                      ? 'rgba(100, 116, 139, 0.085)'
                      : 'rgba(255, 255, 255, 0.03)'
                    : isLight
                    ? 'rgba(100, 116, 139, 0.045)'
                    : 'rgba(255, 255, 255, 0.015)'
                }
                strokeWidth="0.35"
              />
              {isRulerActive && (
                <text
                  x={toSvgX(-halfW) - 8}
                  y={toSvgY(yVal) + 3.5}
                  fill={isLight ? '#64748b' : '#94a3b8'}
                  fontSize="9"
                  fontFamily="monospace"
                  fontWeight="500"
                  textAnchor="end"
                >
                  {yVal.toFixed(1)} m
                </text>
              )}
            </g>
          ))}

          {Array.from({ length: Math.round(dimensions.width * 2) + 1 }, (_, i) => -halfW + i * 0.5).map((xVal) => (
            <g key={`v-grid-${xVal}`}>
              <line
                x1={toSvgX(xVal)}
                y1={toSvgY(dimensions.depth)}
                x2={toSvgX(xVal)}
                y2={toSvgY(0)}
                stroke={
                  Math.abs(xVal) % 1 === 0
                    ? isLight
                      ? 'rgba(100, 116, 139, 0.04)'
                      : 'rgba(255, 255, 255, 0.03)'
                    : isLight
                    ? 'rgba(100, 116, 139, 0.022)'
                    : 'rgba(255, 255, 255, 0.015)'
                }
                strokeWidth="0.35"
              />
            </g>
          ))}
        </g>

        {/* Plaster Line PL (Y = 0) */}
        <line
          x1={toSvgX(-halfW - 0.5)}
          y1={0}
          x2={toSvgX(halfW + 0.5)}
          y2={0}
          stroke="#85817B"
          strokeWidth="0.8"
          strokeDasharray="4 4"
          strokeOpacity="0.7"
          strokeLinecap="round"
        />
        <text
          x={toSvgX(halfW) + 14}
          y={toSvgY(0) + 3.5}
          fill={isLight ? '#85817B' : '#94A3B8'}
          fontSize="9"
          fontFamily="monospace"
          fontWeight="600"
          textAnchor="middle"
          className="sc-phone-hide pointer-events-none select-none"
        >
          PL
        </text>

        {/* Center Line CL (X = 0) */}
        <line
          x1={0}
          y1={toSvgY(dimensions.depth + 0.5)}
          x2={0}
          y2={toSvgY(-dimensions.apronDepth - 0.2)}
          stroke="#85817B"
          strokeWidth="0.8"
          strokeDasharray="4 4"
          opacity="0.7"
        />
        <text
          x={0}
          y={toSvgY(dimensions.depth) + 16}
          fill={isLight ? '#85817B' : '#94A3B8'}
          fontSize="9"
          fontFamily="monospace"
          fontWeight="600"
          textAnchor="middle"
          className="sc-phone-hide pointer-events-none select-none"
        >
          CL
        </text>

        {children}
      </g>
    </>
  );
});
