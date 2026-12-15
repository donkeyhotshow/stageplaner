import React, { useState, memo } from 'react';
import {
  Grid,
  Sparkles,
  Tag,
  Compass,
  Sun,
  Layers,
  Moon,
  Lightbulb,
  CircleDot,
  Magnet,
  Minimize2,
  Eye,
  GitCompareArrows,
} from 'lucide-react';
import { LayerVisibility } from '../types';
import { triggerHaptic } from '../utils/CollisionEngine';
import {
  COMMAND_REGISTRY,
  getCommandTooltip,
  CommandId,
} from '../utils/commandRegistry';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';

export type ActiveToolType = 'select' | 'marquee' | 'move' | 'add' | 'ruler' | 'snap' | 'view' | 'more';

interface LeftToolbarProps {
  activeTool: ActiveToolType;
  onChangeTool: (tool: ActiveToolType) => void;
  layers?: LayerVisibility;
  onChangeLayers?: (updated: Partial<LayerVisibility>) => void;
  gridStep?: number;
  onChangeGridStep?: (step: number) => void;
  theme?: 'light' | 'dark';
  onToggleTheme?: () => void;
  isQuickAddOpen?: boolean;
  onOpenAddLibrary?: () => void;
  onOpenRuler?: () => void;
  isMaximizedWorkspace?: boolean;
  onToggleMaximizeWorkspace?: () => void;
  onOpenShortcuts?: () => void;
  className?: string;
}

/**
 * Permanent Left ToolRail (46px):
 * Derived strictly from the Unified Command Registry:
 * Вибір (V), Виділення рамкою (M), Рука (H), Додати (+), Лінійка (U),
 * Прив’язки, Вигляд, Повний екран (F), Довідка (?).
 */
export const LeftToolbar = memo(function LeftToolbar({
  activeTool,
  onChangeTool,
  layers,
  onChangeLayers,
  gridStep = 0.5,
  onChangeGridStep,
  theme = 'light',
  onToggleTheme,
  isQuickAddOpen = false,
  onOpenAddLibrary,
  onOpenRuler,
  isMaximizedWorkspace = false,
  onToggleMaximizeWorkspace,
  onOpenShortcuts,
  className = '',
}: LeftToolbarProps) {
  const isLight = theme === 'light';
  const [openPopover, setOpenPopover] = useState<'snap' | 'view' | null>(null);

  useEscapeLayer(
    Boolean(openPopover),
    ESCAPE_PRIORITY.POPOVER,
    () => setOpenPopover(null),
    'left-toolbar-popover'
  );

  const primaryTools: Array<{
    id: ActiveToolType;
    commandId: CommandId;
    isActive: boolean;
    dividerBefore?: boolean;
    onClick: () => void;
  }> = [
    {
      id: 'select',
      commandId: 'tool.select',
      isActive: activeTool === 'select' && !isQuickAddOpen && !openPopover,
      onClick: () => {
        setOpenPopover(null);
        onChangeTool('select');
      },
    },
    {
      id: 'marquee',
      commandId: 'tool.marquee',
      isActive: activeTool === 'marquee' && !isQuickAddOpen && !openPopover,
      onClick: () => {
        setOpenPopover(null);
        onChangeTool('marquee');
      },
    },
    {
      id: 'move',
      commandId: 'tool.pan',
      isActive: activeTool === 'move' && !isQuickAddOpen && !openPopover,
      onClick: () => {
        setOpenPopover(null);
        onChangeTool('move');
      },
    },
    {
      id: 'add',
      commandId: 'tool.add',
      dividerBefore: true,
      isActive: isQuickAddOpen,
      onClick: () => {
        setOpenPopover(null);
        if (onOpenAddLibrary) {
          onOpenAddLibrary();
        } else {
          onChangeTool('add');
        }
      },
    },
    {
      id: 'ruler',
      commandId: 'tool.ruler',
      isActive: activeTool === 'ruler' && !openPopover,
      onClick: () => {
        setOpenPopover(null);
        if (onOpenRuler) {
          onOpenRuler();
        } else {
          onChangeTool('ruler');
        }
      },
    },
    {
      id: 'snap',
      commandId: 'tool.snap',
      dividerBefore: true,
      isActive: openPopover === 'snap',
      onClick: () => {
        setOpenPopover((prev) => (prev === 'snap' ? null : 'snap'));
      },
    },
    {
      id: 'view',
      commandId: 'tool.view',
      isActive: openPopover === 'view',
      onClick: () => {
        setOpenPopover((prev) => (prev === 'view' ? null : 'view'));
      },
    },
  ];

  const SHORT_RAIL_LABELS: Partial<Record<CommandId, string>> = {
    'tool.select': 'Вибір',
    'tool.marquee': 'Рамка',
    'tool.pan': 'Рука',
    'tool.add': 'Додати',
    'tool.ruler': 'Лінійка',
    'tool.snap': 'Прив’яз.',
    'tool.view': 'Вигляд',
  };

  const baseButtonClass = (active: boolean) =>
    `w-full h-12 px-1 rounded-[8px] flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
      active
        ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] border border-[var(--sc-accent-border)] font-semibold'
        : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] border border-transparent'
    }`;

  const snapCommand = COMMAND_REGISTRY['tool.snap'];
  const maximizeCmd = COMMAND_REGISTRY['workspace.toggleMaximize'];
  const MaximizeIcon = isMaximizedWorkspace ? Minimize2 : maximizeCmd.icon;
  const shortcutsCmd = COMMAND_REGISTRY['workspace.openShortcuts'];
  const ShortcutsIcon = shortcutsCmd.icon;

  return (
    <aside
      id="left-tools-rail"
      className={`w-[68px] relative flex flex-col items-center justify-between py-2 select-none shrink-0 z-25 border-r border-[var(--sc-border)] bg-[var(--sc-surface)] transition-colors ${className}`}
      aria-label="Панель інструментів"
    >
      {/* Primary Permanent Tools (Вибір, Рамка, Рука | Додати, Лінійка | Прив’язки, Вигляд) */}
      <div className="flex flex-col items-center gap-1 w-full px-1.5 overflow-y-auto no-scrollbar">
        {primaryTools.map((t) => {
          const cmd = COMMAND_REGISTRY[t.commandId];
          const Icon = cmd.icon;
          const tooltip = getCommandTooltip(t.commandId);
          const railLabel = SHORT_RAIL_LABELS[t.commandId] || cmd.shortLabel || cmd.label;

          return (
            <React.Fragment key={t.id}>
              {t.dividerBefore && (
                <div className="w-10 h-px my-1 bg-[var(--sc-border)] shrink-0" aria-hidden="true" />
              )}
              <button
                type="button"
                id={`left-toolbar-btn-${t.id}`}
                onClick={() => {
                  triggerHaptic(8);
                  t.onClick();
                }}
                className={baseButtonClass(t.isActive)}
                title={tooltip}
                aria-label={cmd.label}
                aria-pressed={t.isActive}
              >
                <Icon className="w-5 h-5 shrink-0" />
                <span className="text-[11px] leading-none font-medium truncate max-w-full">
                  {railLabel}
                </span>
              </button>
            </React.Fragment>
          );
        })}
      </div>

      {/* Bottom Workspace Utilities: Повний екран (F) & Довідка (?) */}
      <div className="flex flex-col items-center gap-1 w-full px-1.5 pt-2 shrink-0">
        <div className="w-10 h-px mb-1 bg-[var(--sc-border)]" aria-hidden="true" />
        {onToggleMaximizeWorkspace && (
          <button
            type="button"
            id="left-toolbar-btn-maximize"
            onClick={() => {
              setOpenPopover(null);
              triggerHaptic(8);
              onToggleMaximizeWorkspace();
            }}
            className={baseButtonClass(isMaximizedWorkspace)}
            title={getCommandTooltip('workspace.toggleMaximize')}
            aria-label={maximizeCmd.label}
            aria-pressed={isMaximizedWorkspace}
          >
            <MaximizeIcon className="w-5 h-5 shrink-0" />
            <span className="text-[11px] leading-none font-medium">Екран</span>
          </button>
        )}
        {onOpenShortcuts && (
          <button
            type="button"
            id="left-toolbar-btn-shortcuts"
            onClick={() => {
              setOpenPopover(null);
              triggerHaptic(8);
              onOpenShortcuts();
            }}
            className={baseButtonClass(false)}
            title={getCommandTooltip('workspace.openShortcuts')}
            aria-label={shortcutsCmd.label}
          >
            <ShortcutsIcon className="w-5 h-5 shrink-0" />
            <span className="text-[11px] leading-none font-medium">Довідка</span>
          </button>
        )}
      </div>

      {/* Snap & Precision Submenu Popover (Прив’язки) */}
      {openPopover === 'snap' && layers && onChangeLayers && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setOpenPopover(null)}
            aria-hidden="true"
          />
          <div
            id="left-toolbar-snap-submenu"
            role="menu"
            aria-label={snapCommand.label}
            className="absolute left-full top-3 ml-2 w-76 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_6px_20px_rgba(0,0,0,0.18)] p-2.5 z-40 space-y-1.5"
          >
            <div className="px-2 py-1 border-b border-[var(--sc-border)] text-[12px] font-semibold text-[var(--sc-text-muted)]">
              Привʼязки та точність
            </div>

            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={layers.snapToGrid !== false}
              onClick={() => {
                onChangeLayers({ snapToGrid: !(layers.snapToGrid !== false) });
                triggerHaptic(8);
              }}
              className="w-full h-10 px-2.5 rounded-[6px] flex items-center justify-between gap-2 transition-colors cursor-pointer hover:bg-[var(--sc-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] text-[13px]"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Magnet
                  className={`w-[18px] h-[18px] shrink-0 ${
                    layers.snapToGrid !== false ? 'text-[var(--sc-accent-text)]' : 'text-[var(--sc-text-subtle)]'
                  }`}
                />
                <span className="truncate font-medium">Привʼязка до сітки</span>
              </span>
              <span
                className={`w-8 h-4.5 rounded-[4px] p-0.5 transition-colors flex items-center shrink-0 border ${
                  layers.snapToGrid !== false
                    ? 'bg-[var(--sc-accent-solid)] border-[var(--sc-accent-solid)] justify-end'
                    : 'bg-[var(--sc-elevated)] border-[var(--sc-border)] justify-start'
                }`}
              >
                <span className="w-3 h-3 rounded-[2px] bg-[var(--sc-surface)]" />
              </span>
            </button>

            <button
              type="button"
              role="menuitemcheckbox"
              aria-checked={layers.smartGuides !== false}
              onClick={() => {
                onChangeLayers({ smartGuides: !(layers.smartGuides !== false) });
                triggerHaptic(8);
              }}
              className="w-full h-10 px-2.5 rounded-[6px] flex items-center justify-between gap-2 transition-colors cursor-pointer hover:bg-[var(--sc-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] text-[13px]"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Sparkles
                  className={`w-[18px] h-[18px] shrink-0 ${
                    layers.smartGuides !== false ? 'text-[var(--sc-accent-text)]' : 'text-[var(--sc-text-subtle)]'
                  }`}
                />
                <span className="truncate font-medium">Розумні напрямні (CL / PL)</span>
              </span>
              <span
                className={`w-8 h-4.5 rounded-[4px] p-0.5 transition-colors flex items-center shrink-0 border ${
                  layers.smartGuides !== false
                    ? 'bg-[var(--sc-accent-solid)] border-[var(--sc-accent-solid)] justify-end'
                    : 'bg-[var(--sc-elevated)] border-[var(--sc-border)] justify-start'
                }`}
              >
                <span className="w-3 h-3 rounded-[2px] bg-[var(--sc-surface)]" />
              </span>
            </button>

            {onChangeGridStep && (
              <div className="pt-1.5 border-t border-[var(--sc-border)] px-1 space-y-1.5">
                <div className="text-[12px] font-medium text-[var(--sc-text-muted)]">
                  Крок координатної сітки
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[0.25, 0.5, 1.0].map((step) => {
                    const isSelected = Math.abs(gridStep - step) < 0.01;
                    return (
                      <button
                        key={step}
                        type="button"
                        onClick={() => {
                          onChangeGridStep(step);
                          triggerHaptic(6);
                        }}
                        className={`h-8 rounded-[5px] text-[12px] font-mono tabular-nums font-semibold border transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                            : 'bg-[var(--sc-elevated)] border-[var(--sc-border)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
                        }`}
                      >
                        {step} м
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Visual Layers & Display Submenu Popover (Вигляд) */}
      {openPopover === 'view' && layers && onChangeLayers && (
        <>
          <div
            className="fixed inset-0 z-30"
            onClick={() => setOpenPopover(null)}
            aria-hidden="true"
          />
          <div
            id="left-toolbar-view-submenu"
            role="menu"
            aria-label="Підменю вигляду та шарів"
            className="absolute left-full top-3 ml-2 w-76 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_6px_20px_rgba(0,0,0,0.18)] p-2.5 z-40"
          >
            <div className="px-2.5 py-1.5 mb-1 border-b border-[var(--sc-border)] text-[12px] font-semibold text-[var(--sc-text-muted)]">
              Відображення планшета
            </div>

            <div className="space-y-0.5 text-[13px]">
              {[
                {
                  key: 'grid' as const,
                  label: 'Координатна сітка',
                  shortcut: '3',
                  icon: Grid,
                  checked: Boolean(layers.grid),
                },
                {
                  key: 'categoryOutlines' as const,
                  label: 'Контури категорій',
                  icon: Layers,
                  checked: layers.categoryOutlines !== false,
                },
                {
                  key: 'sceneryLabels' as const,
                  label: 'Назви декорацій',
                  icon: Tag,
                  checked: Boolean(layers.sceneryLabels),
                },
                {
                  key: 'coordinates' as const,
                  label: 'Координати X / Y',
                  icon: Compass,
                  checked: Boolean(layers.coordinates),
                },
                {
                  key: 'lighting' as const,
                  label: 'Світлові зони',
                  shortcut: '6',
                  icon: Lightbulb,
                  checked: layers.lighting !== false && layers.categoryVisibility?.lighting !== false,
                },
                {
                  key: 'lightingRadius' as const,
                  label: 'Радіус освітлення',
                  shortcut: '7',
                  icon: CircleDot,
                  checked:
                    layers.lightingRadius !== false &&
                    layers.lighting !== false &&
                    layers.categoryVisibility?.lighting !== false,
                },
                {
                  key: 'dropShadows' as const,
                  label: 'Тіні (2D глибина)',
                  icon: Sun,
                  checked: layers.dropShadows !== false,
                },
                {
                  key: 'sightlines' as const,
                  label: 'Лінії видимості',
                  icon: Eye,
                  checked: Boolean(layers.sightlines),
                },
                {
                  key: 'showChanges' as const,
                  label: 'Переміни (Diff)',
                  icon: GitCompareArrows,
                  checked: Boolean(layers.showChanges),
                },
              ].map((opt) => {
                const OptIcon = opt.icon;
                return (
                  <button
                    key={opt.key}
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={opt.checked}
                    onClick={() => {
                      onChangeLayers({ [opt.key]: !opt.checked });
                      triggerHaptic(8);
                    }}
                    className="w-full h-9 px-2.5 rounded-[6px] flex items-center justify-between gap-2 transition-colors cursor-pointer hover:bg-[var(--sc-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
                    title={opt.shortcut ? `${opt.label} (${opt.shortcut})` : opt.label}
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <OptIcon
                        className={`w-[18px] h-[18px] shrink-0 ${
                          opt.checked ? 'text-[var(--sc-accent-text)]' : 'text-[var(--sc-text-subtle)]'
                        }`}
                      />
                      <span className="truncate font-medium text-[var(--sc-text)]">{opt.label}</span>
                    </span>
                    <span className="flex items-center gap-2 shrink-0">
                      {opt.shortcut && (
                        <kbd className="text-[10px] font-mono px-1 rounded-[4px] bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] border border-[var(--sc-border)]">
                          {opt.shortcut}
                        </kbd>
                      )}
                      <span
                        className={`w-7 h-4 rounded-[4px] p-0.5 transition-colors flex items-center shrink-0 border ${
                          opt.checked
                            ? 'bg-[var(--sc-accent-solid)] border-[var(--sc-accent-solid)] justify-end'
                            : 'bg-[var(--sc-elevated)] border-[var(--sc-border)] justify-start'
                        }`}
                      >
                        <span className="w-2.5 h-2.5 rounded-[2px] bg-[var(--sc-surface)]" />
                      </span>
                    </span>
                  </button>
                );
              })}

              {onToggleTheme && (
                <>
                  <div className="h-px my-1 bg-[var(--sc-border)]" />
                  <button
                    type="button"
                    onClick={() => {
                      onToggleTheme();
                      triggerHaptic(8);
                    }}
                    className="w-full h-9 px-2.5 rounded-[6px] flex items-center justify-between gap-2 transition-colors cursor-pointer hover:bg-[var(--sc-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
                  >
                    <span className="flex items-center gap-2">
                      {isLight ? (
                        <Moon className="w-[18px] h-[18px] text-[var(--sc-text-muted)]" />
                      ) : (
                        <Sun className="w-[18px] h-[18px] text-[var(--sc-warning-text)]" />
                      )}
                      <span className="font-medium text-[var(--sc-text)]">
                        {isLight ? 'Темний інтерфейс' : 'Світлий інтерфейс'}
                      </span>
                    </span>
                  </button>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </aside>
  );
});
