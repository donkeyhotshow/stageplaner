import React from 'react';
import { X } from 'lucide-react';
import { SceneryItem, LayerVisibility } from '../types';
import { SceneryCatalogBrowser } from './SceneryCatalogBrowser';

interface QuickAddPopoverProps {
  isOpen: boolean;
  onClose: () => void;
  catalog: SceneryItem[];
  layers: LayerVisibility;
  onAddScenery: (item: SceneryItem) => void;
  onCreateCustomScenery?: (item: SceneryItem) => void;
  onOpenImportPlan?: () => void;
  onOpenAiGenerator?: () => void;
  onOpenFullCatalog?: () => void;
  theme?: 'light' | 'dark';
}

export function QuickAddPopover({
  isOpen,
  onClose,
  catalog,
  layers,
  onAddScenery,
  onCreateCustomScenery,
  onOpenImportPlan,
  onOpenAiGenerator,
  onOpenFullCatalog,
  theme = 'light',
}: QuickAddPopoverProps) {
  if (!isOpen) return null;

  return (
    <div
      id="quick-add-popover"
      role="dialog"
      aria-label="Додати на сцену"
      className="fixed lg:absolute top-14 lg:top-3 left-3 right-3 sm:left-3 sm:right-auto sm:w-[348px] max-h-[calc(100dvh-140px)] lg:max-h-[calc(100%-24px)] z-30 flex flex-col rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_28px_rgba(0,0,0,0.22)] overflow-hidden select-none"
    >
      {/* Compact Header */}
      <div className="px-3 py-2 border-b border-[var(--sc-border)] flex items-center justify-between gap-2 shrink-0 bg-[var(--sc-surface)]">
        <div className="min-w-0">
          <h3 className="text-[13px] font-semibold leading-tight text-[var(--sc-text)]">
            Додати на сцену
          </h3>
          <p className="text-[11px] text-[var(--sc-text-muted)] truncate">
            Клік або перетягування на планшет
          </p>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {onOpenFullCatalog && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullCatalog();
              }}
              className="h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer"
              title="Закріпити бібліотеку в правому інспекторі"
            >
              В інспектор
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] cursor-pointer"
            aria-label="Закрити панель додавання"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Unified Library Content */}
      <div className="flex-1 min-h-0 p-2.5 flex flex-col overflow-hidden">
        <SceneryCatalogBrowser
          catalog={catalog}
          layers={layers}
          theme={theme}
          compact
          onAddScenery={onAddScenery}
          onCreateCustomScenery={onCreateCustomScenery}
          onOpenImportPlan={onOpenImportPlan}
          onOpenAiGenerator={onOpenAiGenerator}
          onAfterRareAction={onClose}
        />
      </div>
    </div>
  );
}
