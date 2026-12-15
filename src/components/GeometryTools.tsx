import React from 'react';
import {
  AlignLeft,
  AlignCenterHorizontal,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
  AlignHorizontalDistributeCenter,
  AlignVerticalDistributeCenter,
  Lock,
} from 'lucide-react';
import { AlignmentType, DistributionType } from '../utils/geometry';
import { triggerHaptic } from '../utils/CollisionEngine';

export interface GeometryToolsProps {
  selectedCount: number;
  onAlign?: (alignment: AlignmentType) => void;
  onDistribute?: (distribution: DistributionType) => void;
  theme?: 'light' | 'dark';
  className?: string;
  isCompact?: boolean;
}

export function GeometryTools({
  selectedCount,
  onAlign,
  onDistribute,
  className = '',
  isCompact = false,
}: GeometryToolsProps) {
  const canAlign = selectedCount >= 2 && Boolean(onAlign);
  const canDistribute = selectedCount >= 3 && Boolean(onDistribute);

  const handleAlignClick = (type: AlignmentType) => {
    if (!canAlign || !onAlign) return;
    triggerHaptic(12);
    onAlign(type);
  };

  const handleDistributeClick = (type: DistributionType) => {
    if (!canDistribute || !onDistribute) return;
    triggerHaptic(14);
    onDistribute(type);
  };

  return (
    <div
      data-testid="geometry-tools-module"
      className={`space-y-3.5 select-none ${
        isCompact
          ? ''
          : 'rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-bg)] p-3'
      } ${className}`}
    >
      {/* 1. Alignment Sub-module (6 Actions) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[12px] text-[var(--sc-text)]">Вирівнювання</span>
          <span className="text-[11px] font-mono tabular-nums text-[var(--sc-text-muted)]">
            {canAlign ? `${selectedCount} обʼєктів` : 'Потрібно 2+'}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {[
            {
              type: 'left' as AlignmentType,
              testId: 'geom-align-left',
              label: 'Вліво',
              title: 'Вирівняти по лівому краю виділення',
              icon: AlignLeft,
              accent: 'text-[var(--sc-text-muted)]',
            },
            {
              type: 'center-h' as AlignmentType,
              testId: 'geom-align-center-h',
              label: 'Центр X',
              title: 'Вирівняти по горизонтальному центру',
              icon: AlignCenterHorizontal,
              accent: 'text-[var(--sc-accent-text)]',
            },
            {
              type: 'right' as AlignmentType,
              testId: 'geom-align-right',
              label: 'Вправо',
              title: 'Вирівняти по правому краю виділення',
              icon: AlignRight,
              accent: 'text-[var(--sc-text-muted)]',
            },
            {
              type: 'top' as AlignmentType,
              testId: 'geom-align-top',
              label: 'Арьєр ↑',
              title: 'Вирівняти по задньому плану',
              icon: AlignStartVertical,
              accent: 'text-[var(--sc-accent-text)]',
            },
            {
              type: 'center-v' as AlignmentType,
              testId: 'geom-align-center-v',
              label: 'Центр Y',
              title: 'Вирівняти по центру глибини',
              icon: AlignCenterVertical,
              accent: 'text-[var(--sc-warning-text)]',
            },
            {
              type: 'bottom' as AlignmentType,
              testId: 'geom-align-bottom',
              label: 'Рампа ↓',
              title: 'Вирівняти по передній лінії рампи',
              icon: AlignEndVertical,
              accent: 'text-[var(--sc-accent-text)]',
            },
          ].map((btn) => {
            const Icon = btn.icon;
            return (
              <button
                key={btn.type}
                type="button"
                data-testid={btn.testId}
                disabled={!canAlign}
                onClick={() => handleAlignClick(btn.type)}
                title={btn.title}
                className={`min-h-[44px] px-2 py-1.5 rounded-[6px] border flex flex-col items-center justify-center gap-1 transition-colors text-center ${
                  canAlign
                    ? 'bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] border-[var(--sc-border)] text-[var(--sc-text)] cursor-pointer'
                    : 'bg-[var(--sc-surface)] border-[var(--sc-border-subtle)] text-[var(--sc-text-subtle)] opacity-50 cursor-not-allowed'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${canAlign ? btn.accent : ''}`} />
                <span className="text-[11px] font-semibold leading-none whitespace-nowrap">
                  {btn.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Distribution Sub-module (2 Actions) */}
      <div className="space-y-2 pt-3 border-t border-[var(--sc-border)]">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[12px] text-[var(--sc-text)]">
            Розподіл проміжків
          </span>
          {!canDistribute && (
            <span className="text-[11px] text-[var(--sc-text-muted)]">Потрібно 3+</span>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            data-testid="geom-distribute-h"
            disabled={!canDistribute}
            onClick={() => handleDistributeClick('horizontal')}
            title={
              canDistribute
                ? 'Рівномірно розподілити по ширині сцени (X)'
                : 'Потрібно вибрати хоча б 3 обʼєкти'
            }
            className={`min-h-[42px] px-3 py-2 rounded-[6px] border flex items-center justify-center gap-2 transition-colors ${
              canDistribute
                ? 'bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] border-[var(--sc-border)] text-[var(--sc-text)] cursor-pointer'
                : 'bg-[var(--sc-surface)] border-[var(--sc-border-subtle)] text-[var(--sc-text-subtle)] opacity-50 cursor-not-allowed'
            }`}
          >
            <AlignHorizontalDistributeCenter className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
            <span className="text-[12px] font-semibold whitespace-nowrap">По ширині</span>
          </button>

          <button
            type="button"
            data-testid="geom-distribute-v"
            disabled={!canDistribute}
            onClick={() => handleDistributeClick('vertical')}
            title={
              canDistribute
                ? 'Рівномірно розподілити по глибині сцени (Y)'
                : 'Потрібно вибрати хоча б 3 обʼєкти'
            }
            className={`min-h-[42px] px-3 py-2 rounded-[6px] border flex items-center justify-center gap-2 transition-colors ${
              canDistribute
                ? 'bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] border-[var(--sc-border)] text-[var(--sc-text)] cursor-pointer'
                : 'bg-[var(--sc-surface)] border-[var(--sc-border-subtle)] text-[var(--sc-text-subtle)] opacity-50 cursor-not-allowed'
            }`}
          >
            <AlignVerticalDistributeCenter className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
            <span className="text-[12px] font-semibold whitespace-nowrap">По глибині</span>
          </button>
        </div>
      </div>

      {/* 3. Spatial Anchoring Hint */}
      <div className="flex items-start gap-2 pt-1 text-[11px] leading-relaxed text-[var(--sc-text-muted)]">
        <Lock className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0 mt-0.5" />
        <span>
          Заблоковані обʼєкти лишаються на місці, інші вирівнюються відносно них.
        </span>
      </div>
    </div>
  );
}
