import React, { useEffect, useMemo, useState } from 'react';
import { Tag, Check, X, CheckSquare, Square, Users } from 'lucide-react';
import { SceneryItem, StagePlacement } from '../types';
import {
  COLOR_LABEL_PRESETS,
  DEFAULT_TAG_PRESETS,
  buildBatchColorTagUpdates,
  collectStageTagsSummary,
} from '../utils/geometry';
import { triggerHaptic } from '../utils/CollisionEngine';

export interface ColorTagOrganizerCardProps {
  theme?: 'light' | 'dark';
  allPlacements: StagePlacement[];
  catalog: SceneryItem[];
  selectedIds: string[];
  onSelectIds?: (ids: string[]) => void;
  onApplyBatchUpdates: (
    updates: Record<string, Partial<StagePlacement>>,
    summaryMessage?: string
  ) => void;
  defaultPickerOpen?: boolean;
  compact?: boolean;
}

export function ColorTagOrganizerCard({
  allPlacements,
  catalog,
  selectedIds,
  onSelectIds,
  onApplyBatchUpdates,
  defaultPickerOpen = false,
  compact = false,
}: ColorTagOrganizerCardProps) {
  const selectedPlacements = useMemo(() => {
    const idSet = new Set(selectedIds);
    return allPlacements.filter((p) => idSet.has(p.instanceId));
  }, [allPlacements, selectedIds]);

  const stageTagSummary = useMemo(
    () => collectStageTagsSummary(allPlacements),
    [allPlacements]
  );

  // Derive shared colorLabel and tag across current selection
  const sharedColor = useMemo(() => {
    if (selectedPlacements.length === 0) return '';
    const first = selectedPlacements[0].colorLabel || '';
    return selectedPlacements.every((p) => (p.colorLabel || '') === first) ? first : '';
  }, [selectedPlacements]);

  const sharedTag = useMemo(() => {
    if (selectedPlacements.length === 0) return '';
    const first = selectedPlacements[0].tag || '';
    return selectedPlacements.every((p) => (p.tag || '') === first) ? first : '';
  }, [selectedPlacements]);

  const [draftColor, setDraftColor] = useState<string>(sharedColor);
  const [draftTag, setDraftTag] = useState<string>(sharedTag);
  const [isPickerOpen, setIsPickerOpen] = useState<boolean>(defaultPickerOpen);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  useEffect(() => {
    setDraftColor(sharedColor);
    setDraftTag(sharedTag);
  }, [sharedColor, sharedTag, selectedIds.join(',')]);

  useEffect(() => {
    if (!feedbackMsg) return;
    const t = setTimeout(() => setFeedbackMsg(null), 2600);
    return () => clearTimeout(t);
  }, [feedbackMsg]);

  const catalogMap = useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog]);

  const quickTagSuggestions = useMemo(() => {
    const existing = stageTagSummary.map((s) => s.tag).filter(Boolean);
    return Array.from(new Set([...existing, ...DEFAULT_TAG_PRESETS])).slice(0, 8);
  }, [stageTagSummary]);

  const lockedSelectedCount = useMemo(
    () => selectedPlacements.filter((p) => Boolean(p.isLocked || p.lock || p.locked)).length,
    [selectedPlacements]
  );

  const handleToggleItemSelection = (instanceId: string) => {
    if (!onSelectIds) return;
    const exists = selectedIds.includes(instanceId);
    const next = exists
      ? selectedIds.filter((id) => id !== instanceId)
      : [...selectedIds, instanceId];
    onSelectIds(next);
    triggerHaptic(8);
  };

  const handleApply = () => {
    if (selectedIds.length === 0) return;
    const cleanTag = draftTag.trim();
    const cleanColor = draftColor.trim();

    const { updates, appliedIds, skippedLockedIds } = buildBatchColorTagUpdates(
      selectedIds,
      allPlacements,
      {
        colorLabel: cleanColor || null,
        tag: cleanTag || null,
      }
    );

    if (appliedIds.length === 0) {
      setFeedbackMsg(
        skippedLockedIds.length > 0
          ? 'Усі вибрані обʼєкти заблоковані'
          : 'Немає обʼєктів для оновлення'
      );
      return;
    }

    const labelText = cleanTag ? `«${cleanTag}»` : cleanColor ? 'кольорову мітку' : 'мітку';
    const msg =
      skippedLockedIds.length > 0
        ? `Застосовано ${labelText} до ${appliedIds.length} обʼєктів (${skippedLockedIds.length} заблоковано)`
        : `Застосовано ${labelText} до ${appliedIds.length} обʼєктів`;

    onApplyBatchUpdates(updates, msg);
    setFeedbackMsg(msg);
    triggerHaptic(14);
  };

  const handleClear = () => {
    if (selectedIds.length === 0) return;
    const { updates, appliedIds } = buildBatchColorTagUpdates(selectedIds, allPlacements, {
      colorLabel: null,
      tag: null,
    });
    if (appliedIds.length === 0) return;
    setDraftColor('');
    setDraftTag('');
    const msg = `Мітки та теги знято (${appliedIds.length})`;
    onApplyBatchUpdates(updates, msg);
    setFeedbackMsg(msg);
    triggerHaptic(10);
  };

  const hasAnyTagOrColorOnSelection = selectedPlacements.some(
    (p) => Boolean(p.colorLabel || p.tag)
  );

  return (
    <div
      id="inspector-color-tag-organizer"
      className="border border-[var(--sc-border)] bg-[var(--sc-bg)] rounded-[8px] p-3 space-y-3"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Tag className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
          <div className="min-w-0">
            <span className="font-semibold text-[13px] text-[var(--sc-text)] block truncate">
              Кольорова мітка і тег
            </span>
            <span className="text-[11px] text-[var(--sc-text-muted)] block">
              {selectedIds.length > 1
                ? `Група: ${selectedIds.length} об'єктів`
                : selectedIds.length === 1
                ? '1 обʼєкт вибрано'
                : 'Оберіть обʼєкти для групування'}
            </span>
          </div>
        </div>

        {onSelectIds && allPlacements.length > 0 && (
          <button
            type="button"
            id="inspector-btn-toggle-multiselect-picker"
            onClick={() => {
              setIsPickerOpen((v) => !v);
              triggerHaptic(8);
            }}
            className={`min-h-[36px] px-2.5 rounded-[6px] border text-[12px] font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0 ${
              isPickerOpen
                ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                : 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
            }`}
            title="Вибрати кілька об'єктів сцени прямо в інспекторі"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="tabular-nums">Вибрати ({selectedIds.length})</span>
          </button>
        )}
      </div>

      {/* In-Inspector Multi-Select Item Checklist */}
      {isPickerOpen && onSelectIds && (
        <div
          id="inspector-multiselect-checklist"
          className="p-2.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] space-y-2"
        >
          <div className="flex items-center justify-between text-[11px] pb-1.5 border-b border-[var(--sc-border-subtle)] text-[var(--sc-text-muted)]">
            <span className="tabular-nums">
              Позначте об'єкти ({selectedIds.length}/{allPlacements.length}):
            </span>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => onSelectIds(allPlacements.map((p) => p.instanceId))}
                className="font-semibold text-[var(--sc-accent-text)] hover:underline cursor-pointer py-0.5"
              >
                Всі
              </button>
              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSelectIds([])}
                  className="font-semibold text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer py-0.5"
                >
                  Скинути
                </button>
              )}
            </div>
          </div>

          <div className="max-h-48 overflow-y-auto space-y-1 pr-0.5">
            {allPlacements.map((p) => {
              const checked = selectedIds.includes(p.instanceId);
              const cat = catalogMap.get(p.elementId);
              const name = p.name || cat?.name || 'Декорація';
              return (
                <button
                  key={p.instanceId}
                  type="button"
                  data-multiselect-item={p.instanceId}
                  onClick={() => handleToggleItemSelection(p.instanceId)}
                  className={`w-full min-h-[38px] px-2.5 py-1.5 rounded-[6px] flex items-center justify-between gap-2 text-left text-[12px] transition-colors cursor-pointer border ${
                    checked
                      ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-text)] font-semibold'
                      : 'bg-[var(--sc-bg)] border-transparent hover:border-[var(--sc-border)] text-[var(--sc-text)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {checked ? (
                      <CheckSquare className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
                    ) : (
                      <Square className="w-4 h-4 text-[var(--sc-text-subtle)] shrink-0" />
                    )}
                    {p.colorLabel && (
                      <span
                        className="w-3 h-3 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: p.colorLabel }}
                      />
                    )}
                    <span className="truncate">{name}</span>
                  </div>
                  {p.tag && (
                    <span className="text-[11px] font-medium shrink-0 max-w-[84px] truncate text-[var(--sc-text-muted)]">
                      {p.tag}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Color Label Swatches */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-medium text-[var(--sc-text-muted)]">
            Колір мітки:
          </span>
          {draftColor && (
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-[var(--sc-text-muted)]">
              <span
                className="w-3 h-3 rounded-full border border-black/20"
                style={{ backgroundColor: draftColor }}
              />
              {draftColor}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setDraftColor('');
              triggerHaptic(6);
            }}
            className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-colors bg-[var(--sc-surface)] ${
              !draftColor
                ? 'border-[var(--sc-accent)] ring-2 ring-[var(--sc-focus-ring)]'
                : 'border-[var(--sc-border)] hover:border-[var(--sc-text-muted)]'
            }`}
            title="Без кольорової мітки"
            aria-label="Без кольорової мітки"
          >
            <X className="w-4 h-4 text-[var(--sc-text-muted)]" />
          </button>

          {COLOR_LABEL_PRESETS.map((preset) => {
            const isActive = draftColor.toLowerCase() === preset.hex.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                data-color-label-hex={preset.hex}
                onClick={() => {
                  setDraftColor(preset.hex);
                  triggerHaptic(8);
                }}
                className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer transition-transform hover:scale-105 ${
                  isActive
                    ? 'border-[var(--sc-text)] ring-2 ring-[var(--sc-focus-ring)] scale-105'
                    : 'border-black/20'
                }`}
                style={{ backgroundColor: preset.hex }}
                title={preset.name}
                aria-label={`Колір мітки: ${preset.name}`}
              >
                {isActive && <Check className="w-4 h-4 text-white stroke-[3]" />}
              </button>
            );
          })}

          <label
            className="w-8 h-8 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:border-[var(--sc-text-muted)] flex items-center justify-center cursor-pointer overflow-hidden relative"
            title="Власний колір мітки"
          >
            <input
              type="color"
              value={draftColor || '#3B82F6'}
              onChange={(e) => setDraftColor(e.target.value)}
              className="opacity-0 absolute inset-0 w-full h-full cursor-pointer"
              aria-label="Обрати довільний колір мітки"
            />
            <span className="text-sm font-bold text-[var(--sc-text-muted)]">+</span>
          </label>
        </div>
      </div>

      {/* Tag Name Input & Quick Presets */}
      <div className="space-y-2">
        <label
          htmlFor="inspector-tag-input"
          className="text-[12px] font-medium block text-[var(--sc-text-muted)]"
        >
          Тег / група:
        </label>
        <input
          id="inspector-tag-input"
          type="text"
          maxLength={28}
          placeholder="Напр.: Акт I, Світло, Монтаж..."
          value={draftTag}
          onChange={(e) => setDraftTag(e.target.value)}
          className="w-full min-h-[38px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] focus:border-[var(--sc-accent)] rounded-[6px] px-3 py-1.5 text-[13px] outline-none"
        />

        {!compact && (
          <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
            {quickTagSuggestions.map((presetTag) => {
              const isSelectedTag = draftTag.trim().toLowerCase() === presetTag.toLowerCase();
              return (
                <button
                  key={presetTag}
                  type="button"
                  onClick={() => {
                    setDraftTag(isSelectedTag ? '' : presetTag);
                    triggerHaptic(6);
                  }}
                  className={`min-h-[32px] px-2.5 py-1 rounded-[6px] text-[12px] font-medium border cursor-pointer transition-colors ${
                    isSelectedTag
                      ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)] border-transparent'
                      : 'bg-[var(--sc-surface)] text-[var(--sc-text)] border-[var(--sc-border)] hover:bg-[var(--sc-elevated)]'
                  }`}
                >
                  {presetTag}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Apply / Clear Action Row */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          id="inspector-btn-apply-color-tag"
          disabled={selectedIds.length === 0}
          onClick={handleApply}
          className="flex-1 min-h-[40px] py-2 px-3 rounded-[6px] bg-[var(--sc-accent-solid)] hover:opacity-90 disabled:opacity-40 text-[var(--sc-accent-contrast)] font-semibold text-[12px] flex items-center justify-center gap-1.5 cursor-pointer transition-opacity"
        >
          <Check className="w-4 h-4" />
          <span>
            {selectedIds.length > 1
              ? `Застосувати до ${selectedIds.length}`
              : 'Застосувати мітку'}
          </span>
        </button>

        {hasAnyTagOrColorOnSelection && (
          <button
            type="button"
            id="inspector-btn-clear-color-tag"
            onClick={handleClear}
            className="min-h-[40px] py-2 px-3 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-danger-tint)] hover:border-[var(--sc-danger-border)] text-[var(--sc-text-muted)] hover:text-[var(--sc-danger-text)] text-[12px] font-medium cursor-pointer transition-colors"
            title="Зняти мітку і тег з вибраних"
          >
            Зняти
          </button>
        )}
      </div>

      {lockedSelectedCount > 0 && (
        <p className="text-[11px] text-[var(--sc-warning-text)]">
          {lockedSelectedCount} заблокованих обʼєктів буде пропущено при застосуванні.
        </p>
      )}

      {feedbackMsg && (
        <p className="text-[11px] font-semibold text-[var(--sc-accent-text)]">{feedbackMsg}</p>
      )}

      {/* Existing Stage Tag Groups Legend (1-Click Group Selection) */}
      {stageTagSummary.length > 0 && onSelectIds && (
        <div className="pt-2.5 border-t border-[var(--sc-border)] space-y-2">
          <span className="text-[11px] font-semibold text-[var(--sc-text-muted)] block">
            Групи на сцені (клік — вибрати всі):
          </span>
          <div className="flex flex-wrap gap-1.5">
            {stageTagSummary.map((group) => (
              <button
                key={group.key}
                type="button"
                onClick={() => {
                  onSelectIds(group.instanceIds);
                  if (group.colorLabel) setDraftColor(group.colorLabel);
                  if (group.tag) setDraftTag(group.tag);
                  triggerHaptic(10);
                }}
                className="min-h-[32px] inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-accent-tint)] hover:border-[var(--sc-accent-border)] text-[var(--sc-text)] text-[11px] font-medium cursor-pointer transition-colors"
                title={`Вибрати всі (${group.count})`}
              >
                {group.colorLabel && (
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: group.colorLabel }}
                  />
                )}
                <span className="truncate max-w-[110px]">
                  {group.tag || group.colorLabel}
                </span>
                <span className="font-mono tabular-nums text-[10px] text-[var(--sc-text-muted)]">
                  ({group.count})
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
