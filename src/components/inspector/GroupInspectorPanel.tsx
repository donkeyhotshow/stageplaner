import React, { useMemo, useState } from 'react';
import { ArrowUp, Copy, Eye, Lock, Tag, Trash2, Unlock } from 'lucide-react';
import { SceneryItem, StageDimensions, StagePlacement } from '../../types';
import { AlignmentType, DistributionType } from '../../utils/geometry';
import { getCommandTooltip } from '../../utils/commandRegistry';
import { triggerHaptic } from '../../utils/CollisionEngine';
import { InspectorSectionId } from '../../hooks/useInspectorSections';
import { NumericInput } from '../../design-system';
import { GeometryTools } from '../GeometryTools';
import { SectionAccordion } from './SectionAccordion';

const COLOR_LABEL_PALETTE = [
  { hex: '', label: 'Без мітки' },
  { hex: '#5BD4B0', label: 'Бірюзова' },
  { hex: '#3B82F6', label: 'Синя' },
  { hex: '#E9C36B', label: 'Золота' },
  { hex: '#E16A70', label: 'Червона' },
  { hex: '#A855F7', label: 'Фіолетова' },
];

export interface GroupInspectorPanelProps {
  theme: 'light' | 'dark';
  selectedPlacements: StagePlacement[];
  effectiveCount: number;
  catalogMap: Map<string, SceneryItem>;
  dimensions: StageDimensions;
  openSections: Record<InspectorSectionId, boolean>;
  onToggleSection: (id: InspectorSectionId) => void;
  onUpdatePlacement: (instanceId: string, updated: Partial<StagePlacement>) => void;
  onUpdatePlacementBatch?: (
    updates: Record<string, Partial<StagePlacement>>,
    commitToHistory?: boolean
  ) => void;
  onToggleLockSelected?: () => void;
  onDuplicateSelected?: () => void;
  onDeleteSelected?: () => void;
  onRotateGroup?: (deltaAngle: number) => void;
  onAlignSelected?: (alignment: AlignmentType) => void;
  onDistributeSelected?: (distribution: DistributionType) => void;
}

export function GroupInspectorPanel({
  theme,
  selectedPlacements,
  effectiveCount,
  catalogMap,
  dimensions,
  openSections,
  onToggleSection,
  onUpdatePlacement,
  onUpdatePlacementBatch,
  onToggleLockSelected,
  onDuplicateSelected,
  onDeleteSelected,
  onRotateGroup,
  onAlignSelected,
  onDistributeSelected,
}: GroupInspectorPanelProps) {
  const [batchDeltaX, setBatchDeltaX] = useState(0);
  const [batchDeltaY, setBatchDeltaY] = useState(0);
  const [batchTagDraft, setBatchTagDraft] = useState('');

  const multiStats = useMemo(() => {
    const allLocked = selectedPlacements.every((p) => Boolean(p.isLocked || p.lock || p.locked));
    const anyLocked = selectedPlacements.some((p) => Boolean(p.isLocked || p.lock || p.locked));
    const rotations = new Set(selectedPlacements.map((p) => Math.round(p.rotation || 0)));
    const zs = new Set(selectedPlacements.map((p) => Number((p.z || 0).toFixed(2))));
    const opacities = new Set(selectedPlacements.map((p) => Math.round((p.opacity ?? 1) * 100)));
    const colors = new Set(
      selectedPlacements.map(
        (p) => p.customColor || catalogMap.get(p.elementId)?.color || '#B68453'
      )
    );
    const tags = new Set(selectedPlacements.map((p) => p.tag || ''));

    return {
      allLocked,
      anyLocked,
      rotation: rotations.size === 1 ? Array.from(rotations)[0] : null,
      z: zs.size === 1 ? Array.from(zs)[0] : null,
      opacity: opacities.size === 1 ? Array.from(opacities)[0] : null,
      color: colors.size === 1 ? Array.from(colors)[0] : null,
      tag: tags.size === 1 ? Array.from(tags)[0] : null,
    };
  }, [selectedPlacements, catalogMap]);

  const applyMultiPatch = (patch: Partial<StagePlacement>) => {
    if (selectedPlacements.length === 0) return;
    const updates: Record<string, Partial<StagePlacement>> = {};
    for (const p of selectedPlacements) {
      if (p.isLocked || p.lock || p.locked) continue;
      updates[p.instanceId] = patch;
    }
    if (Object.keys(updates).length === 0) return;
    if (onUpdatePlacementBatch) {
      onUpdatePlacementBatch(updates, true);
    } else {
      Object.entries(updates).forEach(([id, up]) => onUpdatePlacement(id, up));
    }
    triggerHaptic(8);
  };

  return (
    <div id="inspector-group-panel" className="space-y-2.5">
      {/* Group Summary + Quick Actions */}
      <div className="p-2.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div>
            <div className="text-[13px] font-semibold text-[var(--sc-text)] tabular-nums">
              Група об’єктів ({effectiveCount})
            </div>
            <div className="text-[11px] text-[var(--sc-text-muted)]">
              Пакетне редагування параметрів
            </div>
          </div>
          <div className="flex items-center gap-1">
            {onToggleLockSelected && (
              <button
                type="button"
                onClick={onToggleLockSelected}
                title={getCommandTooltip('edit.toggleLock')}
                className={`h-7 px-2 rounded-[4px] border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                  multiStats.allLocked
                    ? 'bg-[var(--sc-warning-tint)] border-[var(--sc-warning)] text-[var(--sc-warning-text)]'
                    : 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text)]'
                }`}
              >
                {multiStats.allLocked ? (
                  <Lock className="w-3.5 h-3.5" />
                ) : (
                  <Unlock className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            {onDuplicateSelected && (
              <button
                type="button"
                onClick={() => onDuplicateSelected()}
                title={getCommandTooltip('edit.duplicate')}
                className="w-7 h-7 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] flex items-center justify-center cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
              </button>
            )}
            {onDeleteSelected && (
              <button
                type="button"
                onClick={onDeleteSelected}
                title={getCommandTooltip('edit.delete')}
                className="w-7 h-7 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] flex items-center justify-center cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Mixed Rotation + Group Rotate */}
        <div className="flex items-center justify-between gap-2 pt-1 border-t border-[var(--sc-border)]">
          <span className="text-[11px] text-[var(--sc-text-muted)]">
            Кут:{' '}
            <strong className="font-mono tabular-nums text-[var(--sc-text)]">
              {multiStats.rotation !== null ? `${multiStats.rotation}°` : 'різні (mixed)'}
            </strong>
          </span>
          {onRotateGroup && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => onRotateGroup(-90)}
                className="h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-mono font-semibold cursor-pointer"
              >
                -90°
              </button>
              <button
                type="button"
                onClick={() => onRotateGroup(90)}
                className="h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-mono font-semibold cursor-pointer"
              >
                +90°
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Alignment & Distribution */}
      {onAlignSelected && onDistributeSelected && (
        <div className="p-2.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)]">
          <GeometryTools
            theme={theme}
            selectedCount={effectiveCount}
            onAlign={onAlignSelected}
            onDistribute={onDistributeSelected}
          />
        </div>
      )}

      {/* Collapsible Batch Position Shift + Elevation */}
      <SectionAccordion
        id="multiTransform"
        title="Зміщення групи та висота Z"
        icon={ArrowUp}
        isOpen={openSections.multiTransform}
        onToggle={onToggleSection}
      >
        <div className="grid grid-cols-2 gap-1.5">
          <NumericInput
            label="Змістити ΔX"
            unit="м"
            value={batchDeltaX}
            min={-20}
            max={20}
            step={0.5}
            precision={2}
            onChange={(val) => setBatchDeltaX(val)}
          />
          <NumericInput
            label="Змістити ΔY"
            unit="м"
            value={batchDeltaY}
            min={-20}
            max={20}
            step={0.5}
            precision={2}
            onChange={(val) => setBatchDeltaY(val)}
          />
        </div>
        <button
          type="button"
          disabled={batchDeltaX === 0 && batchDeltaY === 0}
          onClick={() => {
            const updates: Record<string, Partial<StagePlacement>> = {};
            for (const p of selectedPlacements) {
              if (p.isLocked || p.lock || p.locked) continue;
              updates[p.instanceId] = {
                x: Number((p.x + batchDeltaX).toFixed(2)),
                y: Number((p.y + batchDeltaY).toFixed(2)),
              };
            }
            if (onUpdatePlacementBatch) onUpdatePlacementBatch(updates, true);
            setBatchDeltaX(0);
            setBatchDeltaY(0);
          }}
          className="w-full h-7 rounded-[4px] bg-[var(--sc-accent-solid)] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-40"
        >
          Застосувати зміщення ΔX / ΔY
        </button>

        <NumericInput
          label="Спільна висота Z"
          unit="м"
          value={multiStats.z ?? 0}
          mixed={multiStats.z === null}
          min={0}
          max={dimensions.maxHeightZ || 12}
          step={0.1}
          precision={2}
          onChange={(val) => applyMultiPatch({ z: val })}
        />
      </SectionAccordion>

      {/* Batch Appearance & Color */}
      <SectionAccordion
        id="multiAppearance"
        title="Колір, прозорість і тіні групи"
        icon={Eye}
        isOpen={openSections.multiAppearance}
        onToggle={onToggleSection}
      >
        <div className="space-y-2 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--sc-text-muted)]">
              Непрозорість ({multiStats.opacity !== null ? `${multiStats.opacity}%` : 'різні'})
            </span>
            <input
              type="range"
              min={15}
              max={100}
              step={5}
              value={multiStats.opacity ?? 100}
              onChange={(e) => applyMultiPatch({ opacity: Number(e.target.value) / 100 })}
              className="w-28 accent-[var(--sc-accent-solid)]"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--sc-text-muted)]">
              Спільний колір {multiStats.color === null ? '(різні)' : ''}
            </span>
            <input
              type="color"
              value={multiStats.color || '#B68453'}
              onChange={(e) => applyMultiPatch({ customColor: e.target.value })}
              className="w-7 h-6 rounded border border-[var(--sc-border)] bg-transparent cursor-pointer"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => applyMultiPatch({ dropShadow: true })}
              className="h-7 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium cursor-pointer"
            >
              Тіні: Увімкн.
            </button>
            <button
              type="button"
              onClick={() => applyMultiPatch({ dropShadow: false })}
              className="h-7 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium cursor-pointer"
            >
              Тіні: Вимкн.
            </button>
          </div>
        </div>
      </SectionAccordion>

      {/* Batch Tag & Color Labels */}
      <SectionAccordion
        id="multiTags"
        title="Теги та мітки групи"
        icon={Tag}
        isOpen={openSections.multiTags}
        onToggle={onToggleSection}
      >
        <div className="space-y-2 text-[11px]">
          <div className="flex gap-1">
            <input
              type="text"
              value={batchTagDraft}
              onChange={(e) => setBatchTagDraft(e.target.value)}
              placeholder={
                multiStats.tag === null ? 'Змішані теги…' : multiStats.tag || 'Задати тег групі…'
              }
              className="flex-1 h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[11px]"
            />
            <button
              type="button"
              onClick={() => {
                applyMultiPatch({ tag: batchTagDraft.trim() || undefined });
                setBatchTagDraft('');
              }}
              className="h-7 px-2 rounded-[4px] bg-[var(--sc-accent-solid)] text-white text-[11px] font-semibold cursor-pointer"
            >
              Ок
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {COLOR_LABEL_PALETTE.map((c) => (
              <button
                key={c.label}
                type="button"
                onClick={() => applyMultiPatch({ colorLabel: c.hex || undefined })}
                title={c.label}
                className="w-5 h-5 rounded-[4px] border border-[var(--sc-border)] flex items-center justify-center cursor-pointer"
                style={{ backgroundColor: c.hex || 'var(--sc-surface)' }}
              >
                {!c.hex && <span className="text-[9px] text-[var(--sc-text-subtle)]">×</span>}
              </button>
            ))}
          </div>
        </div>
      </SectionAccordion>
    </div>
  );
}
