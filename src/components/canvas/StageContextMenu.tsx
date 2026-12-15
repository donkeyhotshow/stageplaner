import React, { useState } from 'react';
import {
  COMMAND_REGISTRY,
  CommandAvailabilityContext,
  CommandId,
  canExecuteCommand,
  getCommandTooltip,
} from '../../utils/commandRegistry';
import { LayerVisibility, SceneryItem, StagePlacement } from '../../types';
import { isLightingItem } from '../../utils/lightingZones';
import { triggerHaptic } from '../../utils/CollisionEngine';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../../utils/editorShortcutRouter';
import { Lock, Palette, Unlock } from 'lucide-react';

export const STAGE_QUICK_PALETTE = [
  { name: 'Графіт', hex: '#475569' },
  { name: 'Бурштин', hex: '#d97706' },
  { name: 'Бордо', hex: '#e11d48' },
  { name: 'Смарагд', hex: '#059669' },
  { name: 'Сапфір', hex: '#2563eb' },
  { name: 'Фіолет', hex: '#7c3aed' },
  { name: 'Оксамит', hex: '#1e293b' },
  { name: 'Слонова кістка', hex: '#e2e8f0' },
];

export type StageContextMenuTarget =
  | { kind: 'object'; instanceId: string; screenX: number; screenY: number }
  | { kind: 'canvas'; screenX: number; screenY: number };

export function clampContextMenuPosition(
  screenX: number,
  screenY: number,
  menuWidth: number,
  menuHeight: number,
  winWidth = typeof window !== 'undefined' ? window.innerWidth : 1024,
  winHeight = typeof window !== 'undefined' ? window.innerHeight : 768
): { left: number; top: number } {
  return {
    left: Math.min(Math.max(12, winWidth - menuWidth - 12), Math.max(12, screenX)),
    top: Math.min(Math.max(12, winHeight - menuHeight - 12), Math.max(12, screenY)),
  };
}

interface StageContextMenuProps {
  target: StageContextMenuTarget | null;
  sceneryPlacements: StagePlacement[];
  catalogMap: Map<string, SceneryItem>;
  selectedIds?: string[];
  collidingIds: Set<string>;
  commandAvailabilityCtx: CommandAvailabilityContext;
  layers: LayerVisibility;
  effectiveGridStep: number;
  activeToolMode?: 'select' | 'marquee' | 'pan' | 'ruler';
  singleZOrderCapabilities: { canUp: boolean; canDown: boolean };
  onClose: () => void;
  onToolModeChange?: (mode: 'select' | 'marquee' | 'pan' | 'ruler') => void;
  onToggleQuickAdd?: () => void;
  onOpenCatalog?: () => void;
  onChangeLayers?: (updated: Partial<LayerVisibility>) => void;
  onFitToScreen: () => void;
  onOpenCommandPalette?: () => void;
  onSeparateCollision?: (instanceId: string) => void;
  onRotateSelected?: (deltaAngle?: number) => void;
  onUpdateScenery: (
    instanceId: string,
    updated: Partial<StagePlacement>,
    commitToHistory?: boolean
  ) => void;
  onUpdateSceneryBatch?: (
    updates: Record<string, Partial<StagePlacement>>,
    commitToHistory?: boolean
  ) => void;
  onDuplicateSelected?: () => void;
  onDuplicateScenery?: (instanceId: string) => void;
  onStepZOrder?: (direction: 'up' | 'down' | 'front' | 'back', instanceId?: string) => void;
  onAdjustLightingBeam?: (
    patch: { radiusDelta?: number; offsetDelta?: number; focusCenter?: boolean; reset?: boolean },
    instanceId?: string
  ) => void;
  onToggleMaster?: (instanceId: string) => void;
  onSelect: (id: string | null, multi?: boolean) => void;
  onOpenProperties?: () => void;
  onDeleteSelected?: () => void;
  onDeleteScenery?: (instanceId: string) => void;
}

export function StageContextMenu({
  target,
  sceneryPlacements,
  catalogMap,
  selectedIds,
  collidingIds,
  commandAvailabilityCtx,
  layers,
  effectiveGridStep,
  activeToolMode = 'select',
  singleZOrderCapabilities,
  onClose,
  onToolModeChange,
  onToggleQuickAdd,
  onOpenCatalog,
  onChangeLayers,
  onFitToScreen,
  onOpenCommandPalette,
  onSeparateCollision,
  onRotateSelected,
  onUpdateScenery,
  onUpdateSceneryBatch,
  onDuplicateSelected,
  onDuplicateScenery,
  onStepZOrder,
  onAdjustLightingBeam,
  onToggleMaster,
  onSelect,
  onOpenProperties,
  onDeleteSelected,
  onDeleteScenery,
}: StageContextMenuProps) {
  const [showColors, setShowColors] = useState(false);

  useEscapeLayer(
    Boolean(target),
    ESCAPE_PRIORITY.POPOVER,
    () => {
      setShowColors(false);
      onClose();
    },
    'stage-context-menu'
  );

  if (!target) return null;

  const dismiss = () => {
    setShowColors(false);
    onClose();
  };

  if (target.kind === 'canvas') {
    const pos = clampContextMenuPosition(target.screenX, target.screenY, 244, 328);
    const toolChoices: ReadonlyArray<{ mode: 'select' | 'marquee' | 'pan' | 'ruler'; cmdId: CommandId }> = [
      { mode: 'select', cmdId: 'tool.select' },
      { mode: 'marquee', cmdId: 'tool.marquee' },
      { mode: 'pan', cmdId: 'tool.pan' },
      { mode: 'ruler', cmdId: 'tool.ruler' },
    ];

    return (
      <>
        <div
          id="canvas-context-menu-backdrop"
          className="fixed inset-0 z-40"
          onClick={dismiss}
          onContextMenu={(e) => {
            e.preventDefault();
            dismiss();
          }}
        />
        <div
          id="stage-canvas-context-menu"
          role="menu"
          style={pos}
          className="fixed z-50 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-1.5 flex flex-col gap-0.5 w-60 text-[12px] select-none"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="px-2.5 py-1 border-b border-[var(--sc-border)] mb-0.5 text-[11px] font-semibold text-[var(--sc-text-muted)]">
            Планшет сцени
          </div>

          {(onToggleQuickAdd || onOpenCatalog) && (() => {
            const addCmd = COMMAND_REGISTRY['tool.add'];
            const AddIcon = addCmd.icon;
            return (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  dismiss();
                  if (onToggleQuickAdd) onToggleQuickAdd();
                  else onOpenCatalog?.();
                }}
                className="w-full min-h-[34px] px-2.5 rounded-[4px] flex items-center justify-between hover:bg-[var(--sc-elevated)] cursor-pointer text-left"
              >
                <span className="flex items-center gap-2">
                  <AddIcon className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
                  <span className="font-medium">{addCmd.shortLabel || addCmd.label}…</span>
                </span>
                {addCmd.shortcut && (
                  <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">
                    {addCmd.shortcut}
                  </kbd>
                )}
              </button>
            );
          })()}

          <div className="grid grid-cols-4 gap-1 px-1 py-0.5">
            {toolChoices.map(({ mode, cmdId }) => {
              const cmd = COMMAND_REGISTRY[cmdId];
              const Icon = cmd.icon;
              const active = activeToolMode === mode;
              return (
                <button
                  key={cmdId}
                  type="button"
                  onClick={() => {
                    onToolModeChange?.(mode);
                    dismiss();
                  }}
                  className={`h-8 rounded-[4px] flex items-center justify-center cursor-pointer transition-colors ${
                    active
                      ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)]'
                      : 'bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text)]'
                  }`}
                  title={getCommandTooltip(cmdId)}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>

          {onChangeLayers && (
            <>
              {(() => {
                const gridCmd = COMMAND_REGISTRY['view.toggleGrid'];
                const GridIcon = gridCmd.icon;
                return (
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={layers.grid}
                    onClick={() => {
                      onChangeLayers({ grid: !layers.grid });
                      dismiss();
                    }}
                    className="w-full min-h-[34px] px-2.5 rounded-[4px] flex items-center justify-between hover:bg-[var(--sc-elevated)] cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2">
                      <GridIcon className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
                      <span>{gridCmd.label}</span>
                    </span>
                    <span className="text-[10px] font-mono text-[var(--sc-accent-text)]">
                      {layers.grid ? 'УВІМК' : 'ВИМК'}
                    </span>
                  </button>
                );
              })()}

              {(() => {
                const snapCmd = COMMAND_REGISTRY['view.toggleSnapGrid'];
                const SnapIcon = snapCmd.icon;
                return (
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={layers.snapToGrid !== false}
                    onClick={() => {
                      onChangeLayers({ snapToGrid: !(layers.snapToGrid !== false) });
                      dismiss();
                    }}
                    className="w-full min-h-[34px] px-2.5 rounded-[4px] flex items-center justify-between hover:bg-[var(--sc-elevated)] cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2">
                      <SnapIcon className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
                      <span>Привʼязка ({effectiveGridStep} м)</span>
                    </span>
                    <span className="text-[10px] font-mono text-[var(--sc-accent-text)]">
                      {layers.snapToGrid !== false ? 'УВІМК' : 'ВИМК'}
                    </span>
                  </button>
                );
              })()}

              {(() => {
                const radCmd = COMMAND_REGISTRY['view.toggleLightingRadius'];
                const RadIcon = radCmd.icon;
                return (
                  <button
                    type="button"
                    role="menuitemcheckbox"
                    aria-checked={layers.lightingRadius !== false}
                    onClick={() => {
                      const nextVal = layers.lightingRadius === false;
                      onChangeLayers(
                        nextVal
                          ? { lighting: true, lightingRadius: true }
                          : { lightingRadius: false }
                      );
                      dismiss();
                    }}
                    className="w-full min-h-[34px] px-2.5 rounded-[4px] flex items-center justify-between hover:bg-[var(--sc-elevated)] cursor-pointer text-left"
                  >
                    <span className="flex items-center gap-2">
                      <RadIcon className="w-3.5 h-3.5 text-[var(--sc-warning-text)]" />
                      <span>Радіус освітлення</span>
                    </span>
                    <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">
                      {radCmd.shortcut}
                    </kbd>
                  </button>
                );
              })()}
            </>
          )}

          {(() => {
            const fitCmd = COMMAND_REGISTRY['view.fitScreen'];
            const FitIcon = fitCmd.icon;
            return (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onFitToScreen();
                  dismiss();
                }}
                className="w-full min-h-[34px] px-2.5 rounded-[4px] flex items-center justify-between hover:bg-[var(--sc-elevated)] cursor-pointer text-left"
              >
                <span className="flex items-center gap-2">
                  <FitIcon className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
                  <span>{fitCmd.label}</span>
                </span>
                <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">
                  {fitCmd.shortcut}
                </kbd>
              </button>
            );
          })()}

          {onOpenCommandPalette && (() => {
            const palCmd = COMMAND_REGISTRY['workspace.commandPalette'];
            const PalIcon = palCmd.icon;
            return (
              <>
                <div className="h-px my-0.5 bg-[var(--sc-border)]" />
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    dismiss();
                    onOpenCommandPalette();
                  }}
                  className="w-full min-h-[34px] px-2.5 rounded-[4px] flex items-center justify-between hover:bg-[var(--sc-elevated)] cursor-pointer text-left"
                >
                  <span className="flex items-center gap-2">
                    <PalIcon className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
                    <span className="font-medium">{palCmd.label}…</span>
                  </span>
                  <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">
                    {palCmd.shortcut}
                  </kbd>
                </button>
              </>
            );
          })()}
        </div>
      </>
    );
  }

  // Object / Group Context Menu
  const itemPlacement = sceneryPlacements.find((p) => p.instanceId === target.instanceId);
  if (!itemPlacement) return null;

  const catalogItem = catalogMap.get(itemPlacement.elementId);
  const isItemLocked = Boolean(
    itemPlacement.isLocked || itemPlacement.lock || itemPlacement.locked
  );
  const isMulti = Boolean(
    selectedIds && selectedIds.length > 1 && selectedIds.includes(target.instanceId)
  );
  const isItemLighting = isLightingItem(catalogItem);
  const pos = clampContextMenuPosition(target.screenX, target.screenY, 260, 440);

  const rotateCmd = COMMAND_REGISTRY['edit.rotate90'];
  const RotateIcon = rotateCmd.icon;
  const dupCmd = COMMAND_REGISTRY['edit.duplicate'];
  const DupIcon = dupCmd.icon;
  const sepCmd = COMMAND_REGISTRY['edit.separateCollision'];
  const SepIcon = sepCmd.icon;
  const propCmd = COMMAND_REGISTRY['edit.openProperties'];
  const PropIcon = propCmd.icon;
  const delCmd = COMMAND_REGISTRY['edit.delete'];
  const DelIcon = delCmd.icon;
  const masterCmd = COMMAND_REGISTRY['edit.toggleMaster'];
  const MasterIcon = masterCmd.icon;
  const lockCmd = COMMAND_REGISTRY['edit.toggleLock'];

  return (
    <>
      <div
        id="context-menu-backdrop"
        className="fixed inset-0 z-40"
        onClick={dismiss}
        onContextMenu={(e) => {
          e.preventDefault();
          dismiss();
        }}
      />
      <div
        id="stage-object-context-menu"
        role="menu"
        style={pos}
        className="fixed z-50 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-1.5 flex flex-col gap-0.5 w-64 text-[12px] select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-2.5 py-1.5 border-b border-[var(--sc-border)] mb-0.5 flex items-center justify-between gap-2">
          <span className="font-semibold truncate text-[var(--sc-text)]">
            {isMulti
              ? `Група (${selectedIds?.length} обʼєктів)`
              : itemPlacement.name || catalogItem?.name || 'Декорація'}
          </span>
          {!isMulti && (
            <span className="text-[10px] font-mono text-[var(--sc-text-muted)] shrink-0">
              {itemPlacement.x > 0 ? `+${itemPlacement.x.toFixed(1)}` : itemPlacement.x.toFixed(1)},{' '}
              {itemPlacement.y.toFixed(1)}м
            </span>
          )}
          {isItemLocked && <Lock className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />}
        </div>

        {/* Collision Separation */}
        {collidingIds.has(itemPlacement.instanceId) && onSeparateCollision && (
          <button
            type="button"
            role="menuitem"
            disabled={isItemLocked}
            onClick={() => {
              dismiss();
              onSeparateCollision(itemPlacement.instanceId);
              triggerHaptic(15);
            }}
            className="w-full min-h-[34px] flex items-center gap-2 px-2.5 rounded-[4px] font-semibold transition-colors cursor-pointer text-left bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] hover:opacity-90 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <SepIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{sepCmd.label}</span>
          </button>
        )}

        {/* Rotate +90° */}
        <button
          type="button"
          role="menuitem"
          id="menu-btn-rotate-90"
          disabled={isItemLocked || !canExecuteCommand('edit.rotate90', commandAvailabilityCtx)}
          onClick={() => {
            if (isMulti && onRotateSelected) {
              onRotateSelected(90);
            } else {
              const nextRot = ((itemPlacement.rotation || 0) + 90) % 360;
              onUpdateScenery(itemPlacement.instanceId, { rotation: nextRot }, true);
            }
            triggerHaptic(10);
            dismiss();
          }}
          className="w-full min-h-[34px] flex items-center justify-between px-2.5 rounded-[4px] transition-colors cursor-pointer text-left hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <span className="flex items-center gap-2">
            <RotateIcon className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />
            <span className="font-medium">{rotateCmd.label}</span>
          </span>
          <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">
            {rotateCmd.shortcut}
          </kbd>
        </button>

        {/* Duplicate */}
        {(onDuplicateSelected || onDuplicateScenery) && (
          <button
            type="button"
            role="menuitem"
            id="menu-btn-duplicate"
            onClick={() => {
              if (onDuplicateSelected) {
                onDuplicateSelected();
              } else if (onDuplicateScenery) {
                onDuplicateScenery(itemPlacement.instanceId);
              }
              triggerHaptic(15);
              dismiss();
            }}
            className="w-full min-h-[34px] flex items-center justify-between px-2.5 rounded-[4px] transition-colors cursor-pointer text-left hover:bg-[var(--sc-elevated)]"
          >
            <span className="flex items-center gap-2">
              <DupIcon className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
              <span className="font-medium">
                {isMulti ? `Дублювати групу (${selectedIds?.length})` : dupCmd.label}
              </span>
            </span>
            <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">
              {dupCmd.shortcut}
            </kbd>
          </button>
        )}

        {/* Lock / Unlock */}
        <button
          type="button"
          role="menuitem"
          id="menu-btn-lock"
          onClick={() => {
            if (isMulti && selectedIds) {
              selectedIds.forEach((id) => {
                onUpdateScenery(
                  id,
                  { isLocked: !isItemLocked, lock: !isItemLocked, locked: !isItemLocked },
                  true
                );
              });
            } else {
              onUpdateScenery(
                itemPlacement.instanceId,
                { isLocked: !isItemLocked, lock: !isItemLocked, locked: !isItemLocked },
                true
              );
            }
            triggerHaptic(10);
            dismiss();
          }}
          className="w-full min-h-[34px] flex items-center justify-between px-2.5 rounded-[4px] transition-colors cursor-pointer text-left hover:bg-[var(--sc-elevated)]"
        >
          <span className="flex items-center gap-2">
            {isItemLocked ? (
              <Unlock className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />
            ) : (
              <Lock className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
            )}
            <span className="font-medium">
              {isItemLocked ? 'Розблокувати' : 'Зафіксувати'}
            </span>
          </span>
          <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">
            {lockCmd.shortcut}
          </kbd>
        </button>

        {/* Single Item Z-Order Row */}
        {!isMulti && onStepZOrder && (
          <div className="pt-0.5 grid grid-cols-4 gap-1 px-1 py-0.5">
            {(
              [
                { cmdId: 'edit.zOrderFront', dir: 'front', enabled: singleZOrderCapabilities.canUp },
                { cmdId: 'edit.zOrderUp', dir: 'up', enabled: singleZOrderCapabilities.canUp },
                { cmdId: 'edit.zOrderDown', dir: 'down', enabled: singleZOrderCapabilities.canDown },
                { cmdId: 'edit.zOrderBack', dir: 'back', enabled: singleZOrderCapabilities.canDown },
              ] as const
            ).map(({ cmdId, dir, enabled }) => {
              const cmd = COMMAND_REGISTRY[cmdId];
              const Icon = cmd.icon;
              return (
                <button
                  key={cmdId}
                  type="button"
                  disabled={!enabled}
                  onClick={() => {
                    onStepZOrder(dir, itemPlacement.instanceId);
                    dismiss();
                  }}
                  className="h-8 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] flex items-center justify-center cursor-pointer disabled:opacity-35"
                  title={getCommandTooltip(cmdId)}
                >
                  <Icon className="w-3.5 h-3.5" />
                </button>
              );
            })}
          </div>
        )}

        {/* Lighting quick beam row */}
        {isItemLighting && onAdjustLightingBeam && !isItemLocked && (
          <div className="pt-0.5 grid grid-cols-3 gap-1 px-1 py-0.5">
            <button
              type="button"
              onClick={() => {
                onAdjustLightingBeam({ radiusDelta: -0.5 }, itemPlacement.instanceId);
                dismiss();
              }}
              className="h-8 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-mono cursor-pointer"
              title={getCommandTooltip('lighting.narrowBeam')}
            >
              {COMMAND_REGISTRY['lighting.narrowBeam'].shortLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                onAdjustLightingBeam({ radiusDelta: 0.5 }, itemPlacement.instanceId);
                dismiss();
              }}
              className="h-8 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-mono cursor-pointer"
              title={getCommandTooltip('lighting.widenBeam')}
            >
              {COMMAND_REGISTRY['lighting.widenBeam'].shortLabel}
            </button>
            <button
              type="button"
              onClick={() => {
                onAdjustLightingBeam({ focusCenter: true }, itemPlacement.instanceId);
                dismiss();
              }}
              className="h-8 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium cursor-pointer"
              title={COMMAND_REGISTRY['lighting.focusCenter'].label}
            >
              {COMMAND_REGISTRY['lighting.focusCenter'].shortLabel}
            </button>
          </div>
        )}

        {/* Master Layer Toggle */}
        {onToggleMaster && (
          <button
            type="button"
            role="menuitem"
            id="menu-btn-toggle-master"
            onClick={() => {
              onToggleMaster(itemPlacement.instanceId);
              triggerHaptic(10);
              dismiss();
            }}
            className="w-full min-h-[34px] flex items-center justify-between px-2.5 rounded-[4px] transition-colors cursor-pointer text-left hover:bg-[var(--sc-elevated)]"
            title={masterCmd.description}
          >
            <span className="flex items-center gap-2">
              <MasterIcon
                className={`w-3.5 h-3.5 ${
                  itemPlacement.isMaster
                    ? 'text-[var(--sc-warning-text)]'
                    : 'text-[var(--sc-text-muted)]'
                } shrink-0`}
              />
              <span className="font-medium">
                {itemPlacement.isMaster ? 'Шар: Master' : 'Шар: Реквізит'}
              </span>
            </span>
            <span
              className={`text-[10px] font-mono px-1.5 py-0.5 rounded-[4px] font-semibold ${
                itemPlacement.isMaster
                  ? 'bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)]'
                  : 'bg-[var(--sc-elevated)] text-[var(--sc-text-muted)]'
              }`}
            >
              {itemPlacement.isMaster ? 'MASTER' : 'SCENE'}
            </span>
          </button>
        )}

        {/* Color Picker Row */}
        <div>
          <button
            type="button"
            role="menuitem"
            id="menu-btn-color"
            disabled={isItemLocked}
            onClick={() => setShowColors((prev) => !prev)}
            className="w-full min-h-[34px] flex items-center justify-between px-2.5 rounded-[4px] transition-colors cursor-pointer text-left hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <span className="flex items-center gap-2">
              <Palette className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
              <span className="font-medium">Змінити колір</span>
            </span>
            <span
              className="w-4 h-4 rounded-[4px] border border-[var(--sc-border)] shrink-0"
              style={{
                backgroundColor: itemPlacement.customColor || catalogItem?.color || '#475569',
              }}
            />
          </button>

          {showColors && (
            <div className="p-2 grid grid-cols-4 gap-1.5 rounded-[6px] mt-1 border border-[var(--sc-border)] bg-[var(--sc-elevated)]">
              {STAGE_QUICK_PALETTE.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  onClick={() => {
                    if (isMulti && selectedIds && onUpdateSceneryBatch) {
                      const updates: Record<string, Partial<StagePlacement>> = {};
                      selectedIds.forEach((id) => {
                        updates[id] = { customColor: c.hex };
                      });
                      onUpdateSceneryBatch(updates, true);
                    } else {
                      onUpdateScenery(itemPlacement.instanceId, { customColor: c.hex }, true);
                    }
                    triggerHaptic(10);
                    dismiss();
                  }}
                  className="w-7 h-7 rounded-[4px] border border-[var(--sc-border)] hover:scale-105 transition-transform cursor-pointer"
                  style={{ backgroundColor: c.hex }}
                  title={c.name}
                />
              ))}
            </div>
          )}
        </div>

        {/* Properties */}
        <button
          type="button"
          role="menuitem"
          id="menu-btn-properties"
          onClick={() => {
            onSelect(itemPlacement.instanceId, false);
            onOpenProperties?.();
            triggerHaptic(10);
            dismiss();
          }}
          className="w-full min-h-[34px] flex items-center justify-between px-2.5 rounded-[4px] transition-colors cursor-pointer text-left hover:bg-[var(--sc-elevated)]"
        >
          <span className="flex items-center gap-2">
            <PropIcon className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
            <span className="font-medium">{propCmd.shortLabel || propCmd.label}…</span>
          </span>
          <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">
            {propCmd.shortcut}
          </kbd>
        </button>

        <div className="h-px my-0.5 bg-[var(--sc-border)]" />

        {/* Delete */}
        <button
          type="button"
          role="menuitem"
          id="menu-btn-delete"
          disabled={isItemLocked}
          onClick={() => {
            dismiss();
            triggerHaptic(15);
            if (isMulti && onDeleteSelected) {
              onDeleteSelected();
            } else if (onDeleteScenery) {
              onDeleteScenery(itemPlacement.instanceId);
            }
          }}
          className="w-full min-h-[34px] flex items-center justify-between px-2.5 rounded-[4px] text-[var(--sc-danger-text)] hover:bg-[var(--sc-danger-tint)] transition-colors cursor-pointer text-left font-medium disabled:opacity-35 disabled:cursor-not-allowed"
        >
          <span className="flex items-center gap-2">
            <DelIcon className="w-3.5 h-3.5 shrink-0" />
            <span>{isMulti ? `Видалити (${selectedIds?.length})` : 'Видалити'}</span>
          </span>
          <kbd className="text-[10px] font-mono text-[var(--sc-text-subtle)]">
            {delCmd.shortcut}
          </kbd>
        </button>
      </div>
    </>
  );
}
