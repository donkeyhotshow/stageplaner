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
      className="fixed left-2 right-2 z-40 mx-auto flex max-w-[680px] items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface)]/95 p-1.5 text-[var(--sc-text)] shadow-xl backdrop-blur-xl min-[1024px]:hidden"
      style={{
        bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px))`,
      }}
      aria-label="Дії з вибраним об’єктом"
    >
      <button
        type="button"
        className="min-w-0 flex-1 px-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
        onClick={onOpenInspector}
        aria-label="Відкрити інспектор об’єкта"
      >
        <span className="block truncate text-xs font-semibold">{placement.name || item?.name || 'Об’єкт'}</span>
        <span className="block truncate text-[10px] text-[var(--sc-text-muted)]">
          {item ? CATEGORY_LABELS[item.category] : 'Декорація'} · X {placement.x.toFixed(1)} · Y{' '}
          {placement.y.toFixed(1)} · {placement.rotation}° · Z {placement.z.toFixed(1)}
        </span>
      </button>
      <button type="button" className={actionClass} onClick={onRotate90} aria-label="Повернути на 90 градусів">
        <RotateCw className="h-4 w-4" />
      </button>
      <button
        type="button"
        className={actionClass}
        onClick={onToggleLock}
        aria-label={locked ? 'Зняти фіксацію' : 'Зафіксувати'}
      >
        {locked ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
      </button>
      <button type="button" className={actionClass} onClick={onDuplicate} aria-label="Дублювати об’єкт">
        <Copy className="h-4 w-4" />
      </button>
      <button type="button" className={actionClass} onClick={onDelete} aria-label="Видалити об’єкт">
        <Trash2 className="h-4 w-4" />
      </button>
      <button type="button" className={actionClass} onClick={onOpenInspector} aria-label="Інспектор">
        <SlidersHorizontal className="h-4 w-4" />
      </button>
    </section>
  );
}
