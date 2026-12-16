import React from 'react';
import { Copy, Lock, RotateCw, SlidersHorizontal, Trash2, Unlock } from 'lucide-react';
import { SceneryItem, StagePlacement } from '../types';
import { isPlacementLocked } from '../utils/geometry';

interface MobileObjectHUDProps {
  placement: StagePlacement;
  item: SceneryItem | null;
  onOpenInspector: () => void;
  onToggleLock: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRotate90: () => void;
  bottomOffset: number;
}

const CATEGORY_LABELS: Record<SceneryItem['category'], string> = {
  furniture: 'Меблі',
  structure: 'Конструкція',
  textile: 'Текстиль',
  scenery: 'Декорація',
  lighting: 'Світло',
};

export function MobileObjectHUD({
  placement,
  item,
  onOpenInspector,
  onToggleLock,
  onDuplicate,
  onDelete,
  onRotate90,
  bottomOffset,
}: MobileObjectHUDProps) {
  const locked = isPlacementLocked(placement);
  const actionClass =
    'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--sc-text-muted)] transition-colors hover:bg-[var(--sc-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]';

  return (
    <section
      className="fixed left-2 right-2 z-40 mx-auto flex max-w-[680px] items-center gap-1 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface)]/95 p-1.5 text-[var(--sc-text)] shadow-xl backdrop-blur-xl min-[1024px]:hidden"
      style={{
        bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px))`,
      }}
      aria-label="Дії з вибраним об’єктом"
    >
      <button
        type="button"
        className="min-h-11 min-w-0 flex-1 rounded-xl px-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
        onClick={onOpenInspector}
        aria-label="Відкрити інспектор об’єкта"
      >
        <span className="flex items-center gap-1.5 text-[14px] font-semibold leading-tight">
          <span className="truncate">{placement.name || item?.name || 'Об’єкт'}</span>
          <SlidersHorizontal className="h-4 w-4 shrink-0 text-[var(--sc-accent-text)]" aria-hidden="true" />
        </span>
        <span className="block truncate text-[12px] leading-tight text-[var(--sc-text-muted)]">
          {item ? CATEGORY_LABELS[item.category] : 'Декорація'}
          {item?.weight != null ? ` · ${item.weight} кг` : ''} · Z {placement.z.toFixed(1)} м
        </span>
      </button>
      <button type="button" className={actionClass} onClick={onRotate90} aria-label="Повернути на 90 градусів">
        <RotateCw className="h-5 w-5" />
      </button>
      <button
        type="button"
        className={actionClass}
        onClick={onToggleLock}
        aria-label={locked ? 'Зняти фіксацію' : 'Зафіксувати'}
        aria-pressed={locked}
      >
        {locked ? <Unlock className="h-5 w-5" /> : <Lock className="h-5 w-5" />}
      </button>
      <button type="button" className={actionClass} onClick={onDuplicate} aria-label="Дублювати об’єкт">
        <Copy className="h-5 w-5" />
      </button>
      <button
        type="button"
        className={`${actionClass} !text-[var(--sc-danger-text)]`}
        onClick={onDelete}
        aria-label="Видалити об’єкт"
      >
        <Trash2 className="h-5 w-5" />
      </button>
    </section>
  );
}
