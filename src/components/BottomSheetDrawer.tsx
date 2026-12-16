import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  SceneryItem,
  StagePlacement,
  StageScene,
  SceneDifference,
  ActorProfile,
  LayerVisibility,
  StageDimensions,
  PlacementChangeLogEntry,
} from '../types';
import { AlignmentType, DistributionType } from '../utils/geometry';
import {
  X,
  Sliders,
  Plus,
  RotateCw,
  Sparkles,
  ChevronUp,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { triggerHaptic, snapAfterRotation } from '../utils/CollisionEngine';
import { getCategoryOutlineColor } from '../utils/layerVisibility';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';
import { SceneryCatalogBrowser } from './SceneryCatalogBrowser';
import { PropertyInspector } from './PropertyInspector';

export type SheetSnapPoint = 'mini' | 'medium' | 'full';

interface BottomSheetDrawerProps {
  theme?: 'light' | 'dark';
  isOpen: boolean;
  onClose: () => void;
  activeTab: 'catalog' | 'inspector';
  onSelectTab: (tab: 'catalog' | 'inspector') => void;
  snapPoint?: SheetSnapPoint;
  onChangeSnapPoint?: (snap: SheetSnapPoint) => void;
  catalog: SceneryItem[];
  onAddScenery: (item: SceneryItem) => void;
  selectedPlacement: StagePlacement | null;
  selectedItem: SceneryItem | null;
  selectedIds?: string[];
  selectedCount?: number;
  dimensions: StageDimensions;
  layers: LayerVisibility;
  onChangeLayers: (updated: Partial<LayerVisibility>) => void;
  currentScene?: StageScene;
  prevScene?: StageScene | null;
  sceneDiff?: SceneDifference | null;
  actorsRoster?: ActorProfile[];
  onUpdatePlacement: (instanceId: string, updated: Partial<StagePlacement>) => void;
  onUpdateScene?: (sceneId: string, updated: Partial<StageScene>) => void;
  onDeletePlacement?: (instanceId: string) => void;
  onDuplicatePlacement?: (instanceId: string) => void;
  onDuplicateSelected?: () => void;
  onToggleLockSelected?: () => void;
  onHighlightDiffItem?: (instanceId: string, type: 'added' | 'removed' | 'moved') => void;
  onRotateGroup?: (deltaAngle: number) => void;
  onAlignSelected?: (alignment: AlignmentType) => void;
  onDistributeSelected?: (distribution: DistributionType) => void;
  onCreateCustomScenery?: (item: SceneryItem) => void;
  onOpenImportPlan?: () => void;
  onImportCatalog?: (items: SceneryItem[]) => void;
  onOpenAiGenerator?: () => void;
  allPlacements?: StagePlacement[];
  onSelectPlacement?: (instanceId: string) => void;
  onSelectIds?: (ids: string[]) => void;
  onUpdatePlacementBatch?: (
    updates: Record<string, Partial<StagePlacement>>,
    commitToHistory?: boolean
  ) => void;
  onReorderLayers?: (zOrderUpdates: Record<string, number>) => void;
  objectChangeLogs?: Record<string, PlacementChangeLogEntry[]>;
  onRevertChangeLog?: (instanceId: string, entryId: string) => void;
}

export function BottomSheetDrawer({
  theme = 'light',
  isOpen,
  onClose,
  activeTab,
  onSelectTab,
  snapPoint: controlledSnapPoint,
  onChangeSnapPoint,
  catalog,
  onAddScenery,
  selectedPlacement,
  selectedItem,
  selectedIds = [],
  selectedCount = 0,
  dimensions,
  layers,
  onChangeLayers,
  currentScene,
  sceneDiff,
  actorsRoster,
  onUpdatePlacement,
  onUpdateScene,
  onDeletePlacement,
  onDuplicatePlacement,
  onDuplicateSelected,
  onToggleLockSelected,
  onHighlightDiffItem,
  onRotateGroup,
  onAlignSelected,
  onDistributeSelected,
  onCreateCustomScenery,
  onOpenImportPlan,
  onOpenAiGenerator,
  allPlacements = [],
  onSelectPlacement,
  onSelectIds,
  onUpdatePlacementBatch,
  onReorderLayers,
  objectChangeLogs,
  onRevertChangeLog,
}: BottomSheetDrawerProps) {
  const [internalSnap, setInternalSnap] = useState<SheetSnapPoint>('medium');
  const snap = controlledSnapPoint || internalSnap;

  useEscapeLayer(isOpen, ESCAPE_PRIORITY.POPOVER, onClose, 'bottom-sheet-drawer');

  const [isLandscape, setIsLandscape] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth > window.innerHeight && window.innerWidth >= 640;
    }
    return false;
  });

  const [isNarrowScreen, setIsNarrowScreen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      return window.innerWidth <= 380;
    }
    return false;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsLandscape(window.innerWidth > window.innerHeight && window.innerWidth >= 640);
      setIsNarrowScreen(window.innerWidth <= 380);
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  const setSnap = useCallback(
    (nextSnap: SheetSnapPoint) => {
      setInternalSnap(nextSnap);
      onChangeSnapPoint?.(nextSnap);
      triggerHaptic(10);
    },
    [onChangeSnapPoint]
  );

  const dragStartYRef = useRef<number | null>(null);
  const dragCurrentYRef = useRef<number | null>(null);
  const [dragOffset, setDragOffset] = useState<number>(0);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length !== 1 || (e.target as Element).closest('button')) return;
    dragStartYRef.current = e.touches[0].clientY;
    dragCurrentYRef.current = e.touches[0].clientY;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (dragStartYRef.current === null || e.touches.length !== 1) return;
    const currentY = e.touches[0].clientY;
    dragCurrentYRef.current = currentY;
    setDragOffset(currentY - dragStartYRef.current);
  };

  const handleTouchEnd = () => {
    if (dragStartYRef.current !== null && dragCurrentYRef.current !== null) {
      const delta = dragCurrentYRef.current - dragStartYRef.current;
      const threshold = 40;

      if (delta > threshold) {
        if (snap === 'full') {
          setSnap('medium');
        } else if (snap === 'medium') {
          if (activeTab === 'inspector' && selectedPlacement) {
            setSnap('mini');
          } else {
            onClose();
          }
        } else if (snap === 'mini') {
          onClose();
        }
      } else if (delta < -threshold) {
        if (snap === 'mini') {
          setSnap('medium');
        } else if (snap === 'medium') {
          setSnap('full');
        }
      }
    }
    cancelHandleDrag();
  };

  const cancelHandleDrag = () => {
    dragStartYRef.current = null;
    dragCurrentYRef.current = null;
    setDragOffset(0);
    setIsDragging(false);
  };

  if (!isOpen) return null;

  const isLocked = Boolean(selectedPlacement?.lock || selectedPlacement?.locked);

  // ==========================================
  // 1. LANDSCAPE MODE: RIGHT-DOCKED DOCK PANEL
  // ==========================================
  if (isLandscape) {
    return (
      <aside
        id="stage-landscape-docked-panel"
        className="fixed top-0 right-0 bottom-0 w-[380px] max-w-[90vw] z-40 border-l border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[-8px_0_24px_rgba(0,0,0,0.18)] flex flex-col overflow-hidden select-none safe-right safe-top safe-bottom transition-colors"
        role="complementary"
        aria-label="Бічна панель: Каталог та Властивості"
      >
        {/* Panel Header */}
        <div className="h-14 px-3 border-b border-[var(--sc-border)] bg-[var(--sc-bg)] flex items-center justify-between shrink-0 transition-colors">
          <div className="flex items-center gap-1 p-1 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)]">
            <button
              type="button"
              id="dock-tab-catalog"
              onClick={() => {
                onSelectTab('catalog');
                triggerHaptic(10);
              }}
              className={`min-h-[44px] px-3 rounded-[6px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'catalog'
                  ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
                  : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
              }`}
            >
              <Plus className="w-4 h-4 stroke-[2.2]" />
              <span>Каталог</span>
            </button>

            <button
              type="button"
              id="dock-tab-inspector"
              onClick={() => {
                onSelectTab('inspector');
                triggerHaptic(10);
              }}
              className={`min-h-[44px] px-3 rounded-[6px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === 'inspector'
                  ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
                  : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
              }`}
            >
              <Sliders className="w-4 h-4" />
              <span className="truncate max-w-[120px]">
                {selectedPlacement ? selectedPlacement.name || 'Обʼєкт' : 'Інспектор'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {activeTab === 'catalog' && onOpenAiGenerator && (
              <button
                type="button"
                id="dock-btn-ai-prompt"
                onClick={onOpenAiGenerator}
                className="min-h-[44px] px-2.5 font-semibold rounded-[6px] flex items-center gap-1.5 text-[12px] cursor-pointer bg-[var(--sc-accent-tint)] hover:bg-[var(--sc-elevated)] text-[var(--sc-accent-text)] border border-[var(--sc-accent-border)] transition-colors"
                title="Генератор декорацій"
              >
                <Sparkles className="w-4 h-4" />
                <span>Ескіз</span>
              </button>
            )}

            <button
              type="button"
              id="dock-btn-close"
              onClick={onClose}
              className="w-11 h-11 min-[1024px]:w-9 min-[1024px]:h-9 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] flex items-center justify-center transition-colors cursor-pointer"
              title="Закрити панель (Esc)"
              aria-label="Закрити панель"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-hidden relative">
          {activeTab === 'catalog' ? (
            <div className="h-full p-2.5 flex flex-col overflow-hidden">
              <SceneryCatalogBrowser
                theme={theme}
                catalog={catalog}
                layers={layers}
                compact
                onAddScenery={onAddScenery}
                onCreateCustomScenery={onCreateCustomScenery}
                onOpenImportPlan={onOpenImportPlan}
                onOpenAiGenerator={onOpenAiGenerator}
                onAfterRareAction={onClose}
              />
            </div>
          ) : (
            <PropertyInspector
              theme={theme}
              selectedPlacement={selectedPlacement}
              selectedIds={selectedIds}
              selectedCount={selectedCount}
              catalog={catalog}
              dimensions={dimensions}
              layers={layers}
              onChangeLayers={onChangeLayers}
              currentScene={currentScene}
              sceneDiff={sceneDiff || undefined}
              actors={actorsRoster}
              onUpdatePlacement={onUpdatePlacement}
              onUpdateScene={onUpdateScene}
              onDeletePlacement={onDeletePlacement}
              onDuplicatePlacement={onDuplicatePlacement}
              onDuplicateSelected={onDuplicateSelected}
              onToggleLockSelected={onToggleLockSelected}
              onHighlightDiffItem={onHighlightDiffItem}
              onRotateGroup={onRotateGroup}
              onAlignSelected={onAlignSelected}
              onDistributeSelected={onDistributeSelected}
              allPlacements={allPlacements}
              onSelectPlacement={onSelectPlacement}
              onSelectIds={onSelectIds}
              onUpdatePlacementBatch={onUpdatePlacementBatch}
              onReorderLayers={onReorderLayers}
              objectChangeLogs={objectChangeLogs}
              onRevertChangeLog={onRevertChangeLog}
              isNarrow={isNarrowScreen}
              isMobile={true}
              onClose={onClose}
            />
          )}
        </div>
      </aside>
    );
  }

  // ==========================================
  // 2. PORTRAIT MODE: BOTTOM SHEET DRAWER
  // ==========================================
  const heightStyle = snap === 'mini'
    ? (isNarrowScreen ? 'calc(108px + env(safe-area-inset-bottom, 0px))' : 'calc(120px + env(safe-area-inset-bottom, 0px))')
    : snap === 'medium' ? '48dvh' : '85dvh';

  return (
    <div
      className={`sc-sheet-root fixed inset-0 z-50 flex flex-col justify-end select-none ${
        snap === 'mini' ? 'pointer-events-none' : 'pointer-events-auto'
      }`}
      role="dialog"
      aria-modal={snap !== 'mini'}
      aria-label="Нижня панель: Каталог та Інспектор"
    >
      {snap !== 'mini' && (
        <div
          className="sc-sheet-scrim fixed inset-0 bg-[var(--sc-overlay-scrim)] transition-opacity duration-200 cursor-pointer pointer-events-auto"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <div
        className="sc-portrait-sheet relative z-10 w-full rounded-t-[16px] border-t border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_-8px_28px_rgba(0,0,0,0.22)] flex flex-col overflow-hidden safe-bottom safe-left safe-right pointer-events-auto transition-colors"
        style={{
          height: heightStyle,
          maxHeight: '90dvh',
          transform: isDragging
            ? `translateY(${Math.max(-40, Math.min(100, dragOffset))}px)`
            : undefined,
          transition: isDragging
            ? 'none'
            : 'height 220ms cubic-bezier(0.16, 1, 0.3, 1), transform 180ms ease-out',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pull Handle Bar */}
        <div
          className="w-full flex items-center justify-between px-3 pt-2 pb-1 cursor-grab active:cursor-grabbing touch-none select-none shrink-0"
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={cancelHandleDrag}
        >
          <div className="flex items-center gap-1">
            {(['mini', 'medium', 'full'] as const).map((pt) => {
              const label = pt === 'mini' ? 'Згорнути' : pt === 'medium' ? 'Пів екрана' : 'Повністю';
              const active = snap === pt;
              return (
                <button
                  key={pt}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSnap(pt);
                  }}
                  aria-pressed={active}
                  className={`min-h-[44px] px-2 sm:px-3 py-1 rounded-[6px] text-[12px] font-semibold transition-colors cursor-pointer ${
                    active
                      ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
                      : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div aria-hidden="true" className="hidden min-[375px]:block w-9 h-1 rounded-full bg-[var(--sc-border)]" />

          <button
            type="button"
            onClick={onClose}
            className="w-11 h-11 min-w-[44px] min-h-[44px] rounded-[6px] flex items-center justify-center transition-colors cursor-pointer bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]"
            aria-label="Закрити"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* --- 1. MINI SNAP POINT --- */}
        {snap === 'mini' ? (
          <div className="flex-1 px-3 py-1.5 flex flex-col justify-between overflow-hidden">
            {selectedCount > 1 ? (
              <div className="flex items-center justify-between gap-2 h-full">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-[6px] bg-[var(--sc-accent-tint)] border border-[var(--sc-accent-border)] shrink-0 flex items-center justify-center text-[12px] font-bold text-[var(--sc-accent-text)] font-mono tabular-nums">
                    {selectedCount}
                  </span>
                  <div className="min-w-0">
                    <span className="font-semibold text-[12px] text-[var(--sc-text)] truncate block">
                      Виділено {selectedCount} об'єктів
                    </span>
                    <span className="text-[10px] font-mono text-[var(--sc-text-muted)] block">
                      Груповий поворот / дії
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {onRotateGroup && (
                    <button
                      type="button"
                      onClick={() => {
                        onRotateGroup(90);
                        triggerHaptic(10);
                      }}
                      className="min-h-[40px] px-3 rounded-[6px] bg-[var(--sc-accent-tint)] border border-[var(--sc-accent-border)] text-[var(--sc-accent-text)] font-semibold text-[12px] flex items-center gap-1.5 cursor-pointer"
                      title="Груповий поворот +90°"
                    >
                      <RotateCw className="w-4 h-4" />
                      <span>+90°</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSnap('medium')}
                    className="w-10 h-10 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] flex items-center justify-center cursor-pointer"
                    title="Розгорнути детальні параметри"
                  >
                    <ChevronUp className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ) : selectedPlacement ? (
              <div className="flex items-center justify-between gap-2 h-full overflow-x-auto no-scrollbar">
                <div className="flex items-center gap-2 min-w-0 max-w-[140px] shrink-0">
                  {(() => {
                    const catOutline = getCategoryOutlineColor(selectedItem?.category, layers);
                    return (
                      <span
                        data-mobile-category-indicator={selectedItem?.category || 'scenery'}
                        className="w-4 h-4 rounded-[4px] border-2 shrink-0 flex items-center justify-center"
                        style={{
                          backgroundColor:
                            selectedPlacement.customColor || selectedItem?.color || '#d97706',
                          borderColor: catOutline || 'var(--sc-border)',
                        }}
                      >
                        {selectedPlacement.colorLabel && (
                          <span
                            className="w-1.5 h-1.5 rounded-full border border-black/30"
                            style={{ backgroundColor: selectedPlacement.colorLabel }}
                          />
                        )}
                      </span>
                    );
                  })()}
                  <div className="min-w-0">
                    <span className="font-semibold text-[12px] text-[var(--sc-text)] truncate block">
                      {selectedPlacement.name || selectedItem?.name || 'Декорація'}
                    </span>
                    <span className="text-[10px] font-mono tabular-nums text-[var(--sc-text-muted)] block truncate">
                      X:{selectedPlacement.x}м · Y:{selectedPlacement.y}м ·{' '}
                      {selectedPlacement.rotation || 0}°
                    </span>
                  </div>
                </div>

                {/* Quick X Stepper */}
                <div className="flex items-center gap-1 p-1 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] shrink-0">
                  <span
                    className="text-[10px] font-mono px-1 font-bold text-[var(--sc-text-muted)]"
                    title="X (Осьова сцени / Center Line)"
                  >
                    X
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isLocked) return;
                      onUpdatePlacement(selectedPlacement.instanceId, {
                        x: Number((selectedPlacement.x - 0.5).toFixed(2)),
                      });
                      triggerHaptic(10);
                    }}
                    disabled={isLocked}
                    className="w-11 h-11 min-[1024px]:w-9 min-[1024px]:h-9 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] flex items-center justify-center disabled:opacity-30 cursor-pointer text-[13px] font-bold"
                    title="-0.5м по осі X"
                  >
                    -
                  </button>
                  <span className="w-9 text-center text-[12px] font-mono tabular-nums font-bold text-[var(--sc-accent-text)]">
                    {selectedPlacement.x}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isLocked) return;
                      onUpdatePlacement(selectedPlacement.instanceId, {
                        x: Number((selectedPlacement.x + 0.5).toFixed(2)),
                      });
                      triggerHaptic(10);
                    }}
                    disabled={isLocked}
                    className="w-11 h-11 min-[1024px]:w-9 min-[1024px]:h-9 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] flex items-center justify-center disabled:opacity-30 cursor-pointer text-[13px] font-bold"
                    title="+0.5м по осі X"
                  >
                    +
                  </button>
                </div>

                {/* Quick Y Stepper */}
                <div className="flex items-center gap-1 p-1 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] shrink-0">
                  <span
                    className="text-[10px] font-mono px-1 font-bold text-[var(--sc-text-muted)]"
                    title="Y (Червона лінія / Proscenium Line)"
                  >
                    Y
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isLocked) return;
                      onUpdatePlacement(selectedPlacement.instanceId, {
                        y: Number((selectedPlacement.y - 0.5).toFixed(2)),
                      });
                      triggerHaptic(10);
                    }}
                    disabled={isLocked}
                    className="w-11 h-11 min-[1024px]:w-9 min-[1024px]:h-9 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] flex items-center justify-center disabled:opacity-30 cursor-pointer text-[13px] font-bold"
                    title="-0.5м по осі Y"
                  >
                    -
                  </button>
                  <span className="w-9 text-center text-[12px] font-mono tabular-nums font-bold text-[var(--sc-accent-text)]">
                    {selectedPlacement.y}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (isLocked) return;
                      onUpdatePlacement(selectedPlacement.instanceId, {
                        y: Number((selectedPlacement.y + 0.5).toFixed(2)),
                      });
                      triggerHaptic(10);
                    }}
                    disabled={isLocked}
                    className="w-11 h-11 min-[1024px]:w-9 min-[1024px]:h-9 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] flex items-center justify-center disabled:opacity-30 cursor-pointer text-[13px] font-bold"
                    title="+0.5м по осі Y"
                  >
                    +
                  </button>
                </div>

                {/* Quick Rotate +90° */}
                <button
                  type="button"
                  onClick={() => {
                    if (isLocked) return;
                    const nextRot = ((selectedPlacement.rotation || 0) + 90) % 360;
                    const snapped = snapAfterRotation(
                      selectedPlacement.x,
                      selectedPlacement.y,
                      0.5
                    );
                    onUpdatePlacement(selectedPlacement.instanceId, {
                      rotation: nextRot,
                      x: snapped.x,
                      y: snapped.y,
                    });
                    triggerHaptic(10);
                  }}
                  disabled={isLocked}
                  className="min-h-[40px] px-3 rounded-[6px] bg-[var(--sc-accent-tint)] border border-[var(--sc-accent-border)] text-[var(--sc-accent-text)] font-semibold text-[12px] flex items-center gap-1.5 cursor-pointer disabled:opacity-30 shrink-0"
                  title="Поворот +90° з автоприв'язкою до сітки"
                >
                  <RotateCw className="w-4 h-4" />
                  <span>+90°</span>
                </button>

                <button
                  type="button"
                  onClick={() => setSnap('medium')}
                  className="w-10 h-10 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] flex items-center justify-center cursor-pointer shrink-0"
                  title="Розгорнути детальні параметри"
                >
                  <ChevronUp className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between h-full px-2 text-[12px] text-[var(--sc-text-muted)]">
                <span>Виберіть об'єкт на сцені для швидкого контролю</span>
                <button
                  type="button"
                  onClick={() => {
                    onSelectTab('catalog');
                    setSnap('medium');
                  }}
                  className="min-h-[40px] px-3.5 bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)] font-semibold rounded-[6px] cursor-pointer"
                >
                  Відкрити каталог (+)
                </button>
              </div>
            )}
          </div>
        ) : (
          /* --- 2. MEDIUM & FULL MODES --- */
          <>
            <div className="px-3 pb-2 flex items-center justify-between border-b border-[var(--sc-border)] shrink-0 gap-2">
              <div className="flex items-center gap-1 p-1 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-bg)] min-w-0">
                <button
                  type="button"
                  onClick={() => onSelectTab('catalog')}
                  className={`min-h-[44px] px-3 rounded-[6px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                    activeTab === 'catalog'
                      ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
                      : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
                  }`}
                >
                  <Plus className="w-4 h-4 stroke-[2.2]" />
                  <span>Каталог</span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelectTab('inspector')}
                  className={`min-h-[44px] px-3 rounded-[6px] text-[12px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer min-w-0 ${
                    activeTab === 'inspector'
                      ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
                      : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
                  }`}
                >
                  <Sliders className="w-4 h-4 shrink-0" />
                  <span className="truncate">
                    {selectedCount > 1
                      ? `Група (${selectedCount})`
                      : selectedPlacement
                      ? selectedPlacement.name || 'Обʼєкт'
                      : 'Інспектор'}
                  </span>
                </button>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {activeTab === 'catalog' && onOpenAiGenerator && (
                  <button
                    type="button"
                    onClick={onOpenAiGenerator}
                    className="min-h-[44px] px-2.5 font-semibold rounded-[6px] flex items-center gap-1.5 text-[12px] cursor-pointer bg-[var(--sc-accent-tint)] border border-[var(--sc-accent-border)] text-[var(--sc-accent-text)] transition-colors"
                    title="Генератор декорацій"
                  >
                    <Sparkles className="w-4 h-4" />
                    <span>Ескіз</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setSnap(snap === 'full' ? 'medium' : 'full')}
                  className="w-10 h-10 rounded-[6px] transition-colors cursor-pointer border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] flex items-center justify-center"
                  title={snap === 'full' ? 'Стиснути до 50%' : 'Розгорнути на весь екран'}
                >
                  {snap === 'full' ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden relative">
              {activeTab === 'catalog' ? (
                <div className="h-full p-2.5 flex flex-col overflow-hidden">
                  <SceneryCatalogBrowser
                    theme={theme}
                    catalog={catalog}
                    layers={layers}
                    compact
                    onAddScenery={onAddScenery}
                    onCreateCustomScenery={onCreateCustomScenery}
                    onOpenImportPlan={onOpenImportPlan}
                    onOpenAiGenerator={onOpenAiGenerator}
                    onAfterRareAction={onClose}
                  />
                </div>
              ) : (
                <PropertyInspector
                  theme={theme}
                  selectedPlacement={selectedPlacement}
                  selectedIds={selectedIds}
                  selectedCount={selectedCount}
                  catalog={catalog}
                  dimensions={dimensions}
                  layers={layers}
                  onChangeLayers={onChangeLayers}
                  currentScene={currentScene}
                  sceneDiff={sceneDiff || undefined}
                  actors={actorsRoster}
                  onUpdatePlacement={onUpdatePlacement}
                  onUpdateScene={onUpdateScene}
                  onDeletePlacement={onDeletePlacement}
                  onDuplicatePlacement={onDuplicatePlacement}
                  onDuplicateSelected={onDuplicateSelected}
                  onToggleLockSelected={onToggleLockSelected}
                  onHighlightDiffItem={onHighlightDiffItem}
                  onRotateGroup={onRotateGroup}
                  onAlignSelected={onAlignSelected}
                  onDistributeSelected={onDistributeSelected}
                  isNarrow={isNarrowScreen}
                  isMobile={true}
                  onClose={onClose}
                  allPlacements={allPlacements}
                  onSelectPlacement={onSelectPlacement}
                  onSelectIds={onSelectIds}
                  onUpdatePlacementBatch={onUpdatePlacementBatch}
                  onReorderLayers={onReorderLayers}
                  objectChangeLogs={objectChangeLogs}
                  onRevertChangeLog={onRevertChangeLog}
                />
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
