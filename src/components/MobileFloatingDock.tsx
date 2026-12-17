import React, { useState } from 'react';
import {
  Hand,
  Layers,
  Magnet,
  Maximize2,
  Minimize2,
  MoreHorizontal,
  MousePointer2,
  Plus,
  Ruler,
  SquareDashed,
  X,
} from 'lucide-react';
import { LayerVisibility } from '../types';
import { triggerHaptic } from '../utils/CollisionEngine';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';
import { ActiveToolType } from './LeftToolbar';

interface MobileFloatingDockProps {
  activeTool: ActiveToolType;
  onChangeTool: (tool: ActiveToolType) => void;
  theme: 'light' | 'dark';
  isQuickAddOpen: boolean;
  onOpenAddLibrary: () => void;
  onOpenRuler: () => void;
  layers: LayerVisibility;
  onChangeLayers: (updated: Partial<LayerVisibility>) => void;
  isMaximizedWorkspace: boolean;
  onToggleMaximizeWorkspace: () => void;
  onOpenLayersPanel: () => void;
  bottomOffset?: number;
}

export function MobileFloatingDock({
  activeTool,
  onChangeTool,
  theme,
  isQuickAddOpen,
  onOpenAddLibrary,
  onOpenRuler,
  layers,
  onChangeLayers,
  isMaximizedWorkspace,
  onToggleMaximizeWorkspace,
  onOpenLayersPanel,
  bottomOffset = 12,
}: MobileFloatingDockProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const dockStyle = {
    bottom: `calc(${bottomOffset}px + env(safe-area-inset-bottom, 0px))`,
  };
  const trayStyle = {
    bottom: `calc(${bottomOffset + 72}px + env(safe-area-inset-bottom, 0px))`,
  };

  useEscapeLayer(
    isExpanded,
    ESCAPE_PRIORITY.POPOVER,
    () => setIsExpanded(false),
    'mobile-floating-dock-tray'
  );

  const selectTool = (tool: ActiveToolType) => {
    triggerHaptic(8);
    onChangeTool(tool);
    setIsExpanded(false);
  };

  const openAddLibrary = () => {
    triggerHaptic(10);
    setIsExpanded(false);
    onOpenAddLibrary();
  };

  const TOOL_META: Record<string, { label: string; Icon: typeof MousePointer2 }> = {
    select: { label: 'Вибір', Icon: MousePointer2 },
    marquee: { label: 'Рамка', Icon: SquareDashed },
    move: { label: 'Рука', Icon: Hand },
    ruler: { label: 'Лінійка', Icon: Ruler },
  };
  // The first slot always shows the current tool; tapping it returns to plain selection.
  const activeToolMeta = TOOL_META[activeTool] ?? TOOL_META.select;

  const buttonClass = (active: boolean) =>
    `flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-xl px-2 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
      active
        ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
        : 'text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)]'
    }`;

  const trayButtonClass = (active = false) =>
    `flex min-h-11 min-w-11 items-center justify-center gap-2 rounded-xl border border-[var(--sc-border)] px-3 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
      active
        ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
        : 'bg-[var(--sc-surface)] text-[var(--sc-text)]'
    }`;

  return (
    <>
      {isExpanded && (
        <div
          className="fixed inset-0 z-40 bg-black/10 min-[1024px]:hidden"
          onClick={() => setIsExpanded(false)}
          aria-hidden="true"
        />
      )}

      {isExpanded && (
        <div
          className="fixed left-1/2 z-50 grid w-[min(94vw,360px)] -translate-x-1/2 grid-cols-3 gap-2 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface)]/95 p-2 shadow-xl backdrop-blur-xl min-[1024px]:hidden"
          style={trayStyle}
          data-theme={theme}
          aria-label="Додаткові інструменти"
        >
          <button
            type="button"
            className={trayButtonClass(activeTool === 'marquee')}
            onClick={() => selectTool('marquee')}
            aria-label="Рамка"
            aria-pressed={activeTool === 'marquee'}
          >
            <SquareDashed className="h-5 w-5" />
            <span>Рамка</span>
          </button>
          <button
            type="button"
            className={trayButtonClass(activeTool === 'move')}
            onClick={() => selectTool('move')}
            aria-label="Рука"
            aria-pressed={activeTool === 'move'}
          >
            <Hand className="h-5 w-5" />
            <span>Рука</span>
          </button>
          <button
            type="button"
            className={trayButtonClass(activeTool === 'ruler')}
            onClick={() => {
              triggerHaptic(8);
              onOpenRuler();
              setIsExpanded(false);
            }}
            aria-label="Лінійка"
          >
            <Ruler className="h-5 w-5" />
            <span>Лінійка</span>
          </button>
          <button
            type="button"
            className={trayButtonClass(layers.snapToGrid)}
            onClick={() => {
              triggerHaptic(8);
              onChangeLayers({ snapToGrid: !layers.snapToGrid });
            }}
            aria-pressed={layers.snapToGrid}
            aria-label="Прив’язка до сітки"
          >
            <Magnet className="h-5 w-5" />
            <span>Прив’язка</span>
          </button>
          <button
            type="button"
            className={trayButtonClass()}
            onClick={() => {
              triggerHaptic(8);
              onOpenLayersPanel();
              setIsExpanded(false);
            }}
            aria-label="Шари"
          >
            <Layers className="h-5 w-5" />
            <span>Шари</span>
          </button>
          <button
            type="button"
            className={trayButtonClass(isMaximizedWorkspace)}
            onClick={() => {
              triggerHaptic(10);
              onToggleMaximizeWorkspace();
              setIsExpanded(false);
            }}
            aria-label={isMaximizedWorkspace ? 'Вийти з повного екрана' : 'Повний екран'}
          >
            {isMaximizedWorkspace ? (
              <Minimize2 className="h-5 w-5" />
            ) : (
              <Maximize2 className="h-5 w-5" />
            )}
            <span>Екран</span>
          </button>
        </div>
      )}

      <nav
        className="fixed left-1/2 z-50 flex -translate-x-1/2 items-center gap-1 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface)]/95 p-1.5 text-[var(--sc-text)] shadow-[0_8px_28px_rgba(0,0,0,0.24)] backdrop-blur-xl min-[1024px]:hidden"
        style={dockStyle}
        data-theme={theme}
        aria-label="Інструменти сцени"
      >
        <button
          type="button"
          className={buttonClass(true)}
          onClick={() => selectTool('select')}
          aria-label={activeToolMeta.label}
          aria-pressed="true"
          title={activeTool === 'select' ? undefined : 'Повернутися до вибору'}
        >
          <activeToolMeta.Icon className="h-5 w-5" />
          <span>{activeToolMeta.label}</span>
        </button>
        <button
          type="button"
          className={buttonClass(isQuickAddOpen)}
          onClick={openAddLibrary}
          aria-label="Додати"
          aria-pressed={isQuickAddOpen}
        >
          <Plus className="h-5 w-5" />
          <span>Додати</span>
        </button>
        <button
          type="button"
          className={buttonClass(isExpanded)}
          onClick={() => {
            triggerHaptic(8);
            setIsExpanded((expanded) => !expanded);
          }}
          aria-label={isExpanded ? 'Закрити додаткові інструменти' : 'Ще'}
          aria-expanded={isExpanded}
        >
          {isExpanded ? <X className="h-5 w-5" /> : <MoreHorizontal className="h-5 w-5" />}
          <span>{isExpanded ? 'Закрити' : 'Ще'}</span>
        </button>
      </nav>
    </>
  );
}
