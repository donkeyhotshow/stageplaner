import React, { useMemo, useRef, useState } from 'react';
import {
  GripVertical,
  Lock,
  Unlock,
  Eye,
  EyeOff,
  Layers,
  ChevronRight,
  ChevronDown,
  Search,
  X,
  CheckSquare,
  Square,
  Lightbulb,
  Sliders,
  Box,
  Bookmark,
  RotateCcw,
  MoreHorizontal,
  Copy,
  Trash2,
  ArrowUpToLine,
  ArrowDownToLine,
  Unlink,
  ShieldCheck,
} from 'lucide-react';
import { LayerVisibility, SceneryItem, StagePlacement } from '../types';
import {
  sortPlacementsByZOrder,
  getZOrderIndexMap,
  reorderLayerStack,
} from '../utils/geometry';
import {
  getCategoryOutlineColor,
  getCategoryOutlineMeta,
  isCategoryVisibleInLayers,
} from '../utils/layerVisibility';
import { getMasterOverrideStatus } from '../utils/migration';
import { triggerHaptic } from '../utils/CollisionEngine';

export interface LayerManagementPanelProps {
  theme?: 'light' | 'dark';
  placements: StagePlacement[];
  catalog: SceneryItem[];
  layers?: LayerVisibility;
  masterScenery?: StagePlacement[];
  currentSceneId?: string;
  selectedInstanceId?: string | null;
  selectedIds?: string[];
  onSelectPlacement?: (instanceId: string) => void;
  onSelectIds?: (ids: string[]) => void;
  onUpdatePlacement: (instanceId: string, updated: Partial<StagePlacement>) => void;
  onReorderLayers?: (zOrderUpdates: Record<string, number>) => void;
  onChangeLayers?: (updated: Partial<LayerVisibility>) => void;
  onDuplicatePlacement?: (instanceId: string) => void;
  onDeletePlacement?: (instanceId: string) => void;
  onResetMasterOverride?: (instanceId: string) => void;
  onDetachFromMaster?: (instanceId: string) => void;
  onToggleMasterMembership?: (instanceId: string, makeMaster: boolean) => void;
  onStepZOrder?: (instanceId: string, direction: 'forward' | 'backward' | 'front' | 'back') => void;
  compact?: boolean;
}

type LayerGroupId = 'master' | 'scene' | 'lighting' | 'technical';

export function LayerManagementPanel({
  placements,
  catalog,
  layers,
  masterScenery,
  currentSceneId = '',
  selectedInstanceId,
  selectedIds = [],
  onSelectPlacement,
  onSelectIds,
  onUpdatePlacement,
  onReorderLayers,
  onChangeLayers,
  onDuplicatePlacement,
  onDeletePlacement,
  onResetMasterOverride,
  onDetachFromMaster,
  onToggleMasterMembership,
  onStepZOrder,
  compact = false,
}: LayerManagementPanelProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isMultiSelectMode, setIsMultiSelectMode] = useState(false);
  const [expandedGroups, setExpandedGroups] = useState<Record<LayerGroupId, boolean>>({
    master: true,
    scene: true,
    lighting: true,
    technical: false,
  });
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dropInsertIndex, setDropInsertIndex] = useState<number | null>(null);
  const listContainerRef = useRef<HTMLDivElement | null>(null);

  const catalogMap = useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog]);
  const zOrderMap = useMemo(() => getZOrderIndexMap(placements), [placements]);

  // Global Z-Order top-to-bottom ordering
  const orderedTopToBottom = useMemo(
    () => sortPlacementsByZOrder(placements).reverse(),
    [placements]
  );

  // Filter by search query
  const filteredTopToBottom = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return orderedTopToBottom;
    return orderedTopToBottom.filter((p) => {
      const cat = catalogMap.get(p.elementId);
      const title = (p.name || cat?.name || '').toLowerCase();
      const tag = (p.tag || '').toLowerCase();
      return title.includes(q) || tag.includes(q);
    });
  }, [orderedTopToBottom, searchQuery, catalogMap]);

  // Visual hierarchical groups (always preserving global Z-index lookup)
  const groupedPlacements = useMemo(() => {
    const master: StagePlacement[] = [];
    const scene: StagePlacement[] = [];
    const lighting: StagePlacement[] = [];

    for (const p of filteredTopToBottom) {
      const cat = catalogMap.get(p.elementId);
      if (cat?.category === 'lighting') {
        lighting.push(p);
      } else if (p.isMaster || p.layer === 'master') {
        master.push(p);
      } else {
        scene.push(p);
      }
    }
    return { master, scene, lighting };
  }, [filteredTopToBottom, catalogMap]);

  const toggleGroupExpand = (id: LayerGroupId) => {
    setExpandedGroups((prev) => ({ ...prev, [id]: !prev[id] }));
    triggerHaptic(6);
  };

  const globalIndexById = useMemo(
    () => new Map(orderedTopToBottom.map((p, i) => [p.instanceId, i])),
    [orderedTopToBottom]
  );

  const commitReorder = (sourceId: string, insertIndex: number) => {
    const { zOrderById, changedIds } = reorderLayerStack(placements, sourceId, insertIndex);
    if (changedIds.length === 0) return;

    if (onReorderLayers) {
      onReorderLayers(zOrderById);
    } else {
      changedIds.forEach((id) => {
        onUpdatePlacement(id, { zOrder: zOrderById[id] });
      });
    }
    triggerHaptic(12);
  };

  const handleDragStart = (e: React.DragEvent<HTMLDivElement>, instanceId: string) => {
    setDraggedId(instanceId);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', instanceId);
    triggerHaptic(8);
  };

  const handleDragOverRow = (e: React.DragEvent<HTMLDivElement>, globalIdx: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const rect = e.currentTarget.getBoundingClientRect();
    const isTopHalf = e.clientY < rect.top + rect.height / 2;
    const nextInsertIndex = isTopHalf ? globalIdx : globalIdx + 1;
    if (dropInsertIndex !== nextInsertIndex) {
      setDropInsertIndex(nextInsertIndex);
    }
  };

  const handleDropOnList = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const sourceId = draggedId || e.dataTransfer.getData('text/plain');
    if (sourceId && dropInsertIndex !== null) {
      commitReorder(sourceId, dropInsertIndex);
    }
    setDraggedId(null);
    setDropInsertIndex(null);
  };

  const handleDragEnd = () => {
    setDraggedId(null);
    setDropInsertIndex(null);
  };

  const renderObjectRow = (p: StagePlacement) => {
    const cat = catalogMap.get(p.elementId);
    const globalIdx = globalIndexById.get(p.instanceId) ?? 0;
    const categoryMeta = getCategoryOutlineMeta(cat?.category, layers);
    const categoryOutlineColor = getCategoryOutlineColor(cat?.category, layers);
    const isItemSel =
      selectedIds.length > 0
        ? selectedIds.includes(p.instanceId)
        : selectedInstanceId === p.instanceId;
    const showCheckbox = !compact && onSelectIds && (isMultiSelectMode || selectedIds.length > 1);
    const itemLocked = Boolean(p.isLocked || p.lock || p.locked);
    const isHidden = p.visible === false;
    const isCategoryHidden = layers ? !isCategoryVisibleInLayers(cat?.category, layers) : false;
    const isGroupHidden =
      layers &&
      ((cat?.category === 'lighting' && layers.lighting === false) ||
        (p.isMaster && cat?.category !== 'lighting' && layers.masterLayer === false) ||
        (!p.isMaster && cat?.category !== 'lighting' && layers.sceneLayer === false));
    const isVisuallyHidden = isHidden || isCategoryHidden || Boolean(isGroupHidden);
    const pZ = Number.isFinite(p.zOrder) ? Math.round(p.zOrder) : 0;
    const peersAtZ = (zOrderMap.get(pZ) || []).filter((item) => item.instanceId !== p.instanceId);
    const isZShared = !isVisuallyHidden && peersAtZ.length > 0;
    const overrideStatus = getMasterOverrideStatus(masterScenery, p.instanceId, currentSceneId);
    const isMaster = Boolean(p.isMaster || p.layer === 'master' || overrideStatus.isMaster);
    const hasOverride = isMaster && overrideStatus.hasSceneOverride;
    const isMenuOpen = openMenuId === p.instanceId;
    const isDraggingThis = draggedId === p.instanceId;

    const toggleRowSelection = () => {
      if (!onSelectIds) {
        onSelectPlacement?.(p.instanceId);
        return;
      }
      const next = selectedIds.includes(p.instanceId)
        ? selectedIds.filter((id) => id !== p.instanceId)
        : [...selectedIds, p.instanceId];
      onSelectIds(next);
      triggerHaptic(8);
    };

    return (
      <div
        key={p.instanceId}
        data-layer-row-index={globalIdx}
        data-instance-id={p.instanceId}
        draggable={!searchQuery}
        onDragStart={(e) => handleDragStart(e, p.instanceId)}
        onDragOver={(e) => handleDragOverRow(e, globalIdx)}
        onDrop={handleDropOnList}
        onDragEnd={handleDragEnd}
        onClick={(e) => {
          if (isMultiSelectMode || e.shiftKey || e.ctrlKey || e.metaKey) {
            toggleRowSelection();
          } else {
            onSelectPlacement?.(p.instanceId);
          }
        }}
        className={`relative min-h-[38px] px-1.5 py-1 rounded-[6px] flex items-center justify-between gap-1.5 transition-colors cursor-pointer border select-none ${
          isDraggingThis
            ? 'opacity-45 border-dashed border-[var(--sc-accent)] bg-[var(--sc-accent-tint)]'
            : isItemSel
            ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-text)]'
            : 'bg-[var(--sc-surface)] border-transparent hover:border-[var(--sc-border)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)]'
        } ${isVisuallyHidden ? 'opacity-60' : ''}`}
      >
        {/* Left: Checkbox / Grip + Color Dot + Name + Origin Badge */}
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          {showCheckbox && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleRowSelection();
              }}
              className="w-6 h-6 rounded-[4px] flex items-center justify-center text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer shrink-0"
              aria-label={`Вибрати ${p.name || cat?.name || 'Декорація'}`}
            >
              {isItemSel ? (
                <CheckSquare className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
              ) : (
                <Square className="w-3.5 h-3.5" />
              )}
            </button>
          )}

          {!searchQuery && (
            <span
              className="w-5 h-6 rounded-[4px] flex items-center justify-center text-[var(--sc-text-subtle)] hover:text-[var(--sc-text)] cursor-grab active:cursor-grabbing shrink-0"
              title="Перетягніть для зміни порядку накладання (Z-Index)"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </span>
          )}

          <span
            data-category-outline-indicator={categoryMeta.category}
            className="w-3.5 h-3.5 rounded-[4px] shrink-0 flex items-center justify-center border"
            style={{
              borderColor: categoryOutlineColor || 'var(--sc-border)',
              backgroundColor: p.customColor || cat?.color || '#B68453',
            }}
            title={categoryMeta.shortLabel}
          />

          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1 min-w-0">
              <span className="text-[12px] font-medium truncate">
                {p.name || cat?.name || 'Декорація'}
              </span>
              {hasOverride ? (
                <span
                  className="px-1 py-0.5 rounded-[3px] text-[9px] font-semibold bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] shrink-0"
                  title="Базовий об’єкт з локальним перевизначенням для цієї картини"
                >
                  Перевизн.
                </span>
              ) : isMaster ? (
                <span
                  className="px-1 py-0.5 rounded-[3px] text-[9px] font-semibold bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] shrink-0"
                  title="Базовий об’єкт постановки (спільний для всіх картин)"
                >
                  Базовий
                </span>
              ) : null}
            </div>
            {(p.tag || p.z > 0) && (
              <div className="text-[10px] text-[var(--sc-text-muted)] truncate flex items-center gap-1.5">
                {p.z > 0 && <span className="font-mono tabular-nums">Z={p.z}м</span>}
                {p.tag && <span>· {p.tag}</span>}
              </div>
            )}
          </div>
        </div>

        {/* Right Controls: Z-Index + Reset Override + Lock + Eye + Context Menu */}
        <div
          className="flex items-center gap-0.5 shrink-0"
          onClick={(e) => e.stopPropagation()}
        >
          <span
            className={`px-1 text-[10px] font-mono tabular-nums ${
              isZShared ? 'text-[var(--sc-warning-text)] font-semibold' : 'text-[var(--sc-text-subtle)]'
            }`}
            title={
              isZShared
                ? `Порядок шару (Z-Index): ${pZ} — спільний із ${peersAtZ.length} об’єкт.`
                : `Порядок шару (Z-Index): ${pZ}`
            }
          >
            #{pZ}
          </span>

          {hasOverride && onResetMasterOverride && (
            <button
              type="button"
              onClick={() => {
                onResetMasterOverride(p.instanceId);
                triggerHaptic(10);
              }}
              className="w-6 h-6 rounded-[4px] flex items-center justify-center text-[var(--sc-warning-text)] hover:bg-[var(--sc-warning-tint)] cursor-pointer"
              title="Скинути локальне перевизначення до базового стану"
              aria-label="Скинути локальне перевизначення"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onUpdatePlacement(p.instanceId, {
                isLocked: !itemLocked,
                lock: !itemLocked,
                locked: !itemLocked,
              });
              triggerHaptic(8);
            }}
            className="w-6 h-6 rounded-[4px] flex items-center justify-center hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] cursor-pointer"
            title={itemLocked ? 'Розблокувати об’єкт' : 'Зафіксувати об’єкт'}
            aria-label={itemLocked ? 'Розблокувати' : 'Зафіксувати'}
          >
            {itemLocked ? (
              <Lock className="w-3.5 h-3.5 text-[var(--sc-warning-text)]" />
            ) : (
              <Unlock className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              onUpdatePlacement(p.instanceId, { visible: !(p.visible ?? true) });
              triggerHaptic(8);
            }}
            className="w-6 h-6 rounded-[4px] flex items-center justify-center hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] cursor-pointer"
            title={!isHidden ? 'Приховати візуально (фізична перевірка зберігається)' : 'Показати'}
            aria-label={!isHidden ? 'Приховати' : 'Показати'}
          >
            {!isHidden ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5 text-[var(--sc-danger-text)]" />
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenuId((cur) => (cur === p.instanceId ? null : p.instanceId))}
              className="w-6 h-6 rounded-[4px] flex items-center justify-center hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] cursor-pointer"
              title="Дії над шаром"
              aria-label="Дії над шаром"
            >
              <MoreHorizontal className="w-3.5 h-3.5" />
            </button>

            {isMenuOpen && (
              <>
                <div
                  className="fixed inset-0 z-30"
                  onClick={() => setOpenMenuId(null)}
                  aria-hidden="true"
                />
                <div
                  role="menu"
                  className="absolute right-0 top-full mt-1 w-52 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] shadow-[0_6px_20px_rgba(0,0,0,0.22)] p-1 z-40 text-[12px]"
                >
                  {onStepZOrder && (
                    <>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenuId(null);
                          onStepZOrder(p.instanceId, 'front');
                        }}
                        className="w-full h-7 px-2 rounded-[4px] flex items-center gap-2 hover:bg-[var(--sc-elevated)] text-left cursor-pointer"
                      >
                        <ArrowUpToLine className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
                        <span>На передній план</span>
                      </button>
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenuId(null);
                          onStepZOrder(p.instanceId, 'back');
                        }}
                        className="w-full h-7 px-2 rounded-[4px] flex items-center gap-2 hover:bg-[var(--sc-elevated)] text-left cursor-pointer"
                      >
                        <ArrowDownToLine className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
                        <span>На задній план</span>
                      </button>
                    </>
                  )}
                  {onDuplicatePlacement && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onDuplicatePlacement(p.instanceId);
                      }}
                      className="w-full h-7 px-2 rounded-[4px] flex items-center gap-2 hover:bg-[var(--sc-elevated)] text-left cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
                      <span>Дублювати</span>
                    </button>
                  )}
                  {isMaster && hasOverride && onResetMasterOverride && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onResetMasterOverride(p.instanceId);
                      }}
                      className="w-full h-7 px-2 rounded-[4px] flex items-center gap-2 hover:bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] text-left cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Скинути перевизначення</span>
                    </button>
                  )}
                  {isMaster && onDetachFromMaster && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onDetachFromMaster(p.instanceId);
                      }}
                      className="w-full h-7 px-2 rounded-[4px] flex items-center gap-2 hover:bg-[var(--sc-elevated)] text-left cursor-pointer"
                    >
                      <Unlink className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
                      <span>Від’єднати локальну копію</span>
                    </button>
                  )}
                  {!isMaster && onToggleMasterMembership && (
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setOpenMenuId(null);
                        onToggleMasterMembership(p.instanceId, true);
                      }}
                      className="w-full h-7 px-2 rounded-[4px] flex items-center gap-2 hover:bg-[var(--sc-elevated)] text-left cursor-pointer"
                    >
                      <Bookmark className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
                      <span>Зробити базовим (Master)</span>
                    </button>
                  )}
                  {onDeletePlacement && !itemLocked && (
                    <>
                      <div className="h-px my-1 bg-[var(--sc-border)]" />
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenMenuId(null);
                          onDeletePlacement(p.instanceId);
                        }}
                        className="w-full h-7 px-2 rounded-[4px] flex items-center gap-2 hover:bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] text-left cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Видалити зі сцени</span>
                      </button>
                    </>
                  )}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  };

  const masterVisible = layers ? layers.masterLayer !== false : true;
  const sceneVisible = layers ? layers.sceneLayer !== false : true;
  const lightingVisible = layers ? layers.lighting !== false && layers.categoryVisibility?.lighting !== false : true;

  const technicalOverlays = layers
    ? [
        { key: 'grid' as const, label: 'Координатна сітка', active: Boolean(layers.grid) },
        { key: 'coordinates' as const, label: 'Координати X / Y', active: Boolean(layers.coordinates) },
        { key: 'sceneryLabels' as const, label: 'Назви об’єктів', active: Boolean(layers.sceneryLabels) },
        { key: 'categoryOutlines' as const, label: 'Контури категорій', active: layers.categoryOutlines !== false },
        { key: 'lightingRadius' as const, label: 'Радіус освітлення', active: layers.lightingRadius !== false && lightingVisible },
        { key: 'dropShadows' as const, label: 'Тіні глибини', active: layers.dropShadows !== false },
        { key: 'sightlines' as const, label: 'Лінії видимості', active: Boolean(layers.sightlines) },
        { key: 'showChanges' as const, label: 'Переміни (Diff)', active: Boolean(layers.showChanges) },
      ]
    : [];

  return (
    <div id="layer-management-subpanel" className="space-y-2.5 select-none">
      {/* Top Toolbar: Search + Multi-Select */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Layers className="w-4 h-4 shrink-0 text-[var(--sc-text-muted)]" />
            <span className="font-semibold text-[13px] truncate text-[var(--sc-text)]">
              Шари та накладення
            </span>
          </div>
          {!compact && onSelectIds && placements.length > 0 && (
            <button
              type="button"
              id="layer-mgmt-toggle-multiselect"
              onClick={() => {
                setIsMultiSelectMode((v) => !v);
                triggerHaptic(6);
              }}
              className={`h-7 px-2 rounded-[4px] border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                isMultiSelectMode || selectedIds.length > 1
                  ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                  : 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
              }`}
              title="Множинний вибір шарів"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Мультивибір</span>
            </button>
          )}
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--sc-text-muted)] pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Пошук шару за назвою чи тегом…"
            className="w-full h-8 pl-8 pr-7 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[12px] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] focus:outline-none focus:bg-[var(--sc-surface)] focus:border-[var(--sc-accent)]"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="w-6 h-6 absolute right-1 top-1/2 -translate-y-1/2 rounded-[4px] flex items-center justify-center text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer"
              aria-label="Очистити пошук"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Multi-select Counter Strip */}
      {!compact && (isMultiSelectMode || selectedIds.length > 1) && onSelectIds && (
        <div className="flex items-center justify-between px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[11px]">
          <span className="text-[var(--sc-text-muted)]">
            Вибрано: <strong className="font-mono text-[var(--sc-text)]">{selectedIds.length}</strong> з{' '}
            {placements.length}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onSelectIds(placements.map((p) => p.instanceId))}
              className="font-semibold text-[var(--sc-accent-text)] hover:underline cursor-pointer"
            >
              Усі
            </button>
            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => onSelectIds([])}
                className="font-semibold text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer"
              >
                Скинути
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hierarchical Groups */}
      <div
        ref={listContainerRef}
        onDragOver={(e) => e.preventDefault()}
        onDrop={handleDropOnList}
        className="space-y-2"
      >
        {/* 1. БАЗОВІ ДЕКОРАЦІЇ (MASTER LAYER) */}
        <section className="rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)]/50 overflow-hidden">
          <div className="h-8 px-2 flex items-center justify-between gap-2 bg-[var(--sc-elevated)] border-b border-[var(--sc-border)]">
            <button
              type="button"
              onClick={() => toggleGroupExpand('master')}
              className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              {expandedGroups.master ? (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
              )}
              <Bookmark className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
              <span className="text-[11px] font-semibold truncate text-[var(--sc-text)]">
                Базові декорації
              </span>
              <span className="text-[10px] font-mono tabular-nums text-[var(--sc-text-muted)] shrink-0">
                {groupedPlacements.master.length}
              </span>
            </button>
            {onChangeLayers && (
              <button
                type="button"
                onClick={() => {
                  onChangeLayers({ masterLayer: !masterVisible });
                  triggerHaptic(8);
                }}
                className="w-6 h-6 rounded-[4px] flex items-center justify-center hover:bg-[var(--sc-surface)] text-[var(--sc-text-muted)] cursor-pointer shrink-0"
                title={masterVisible ? 'Приховати базові декорації' : 'Показати базові декорації'}
                aria-label="Видимість базових декорацій"
              >
                {masterVisible ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-[var(--sc-danger-text)]" />
                )}
              </button>
            )}
          </div>
          {expandedGroups.master && (
            <div className="p-1.5 space-y-1">
              {groupedPlacements.master.length === 0 ? (
                <p className="text-[11px] text-[var(--sc-text-subtle)] px-2 py-2">
                  Немає базових декорацій (Master Layer).
                </p>
              ) : (
                groupedPlacements.master.map(renderObjectRow)
              )}
            </div>
          )}
        </section>

        {/* 2. ОБ'ЄКТИ ПОТОЧНОЇ КАРТИНИ */}
        <section className="rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)]/50 overflow-hidden">
          <div className="h-8 px-2 flex items-center justify-between gap-2 bg-[var(--sc-elevated)] border-b border-[var(--sc-border)]">
            <button
              type="button"
              onClick={() => toggleGroupExpand('scene')}
              className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              {expandedGroups.scene ? (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
              )}
              <Box className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
              <span className="text-[11px] font-semibold truncate text-[var(--sc-text)]">
                Об’єкти поточної картини
              </span>
              <span className="text-[10px] font-mono tabular-nums text-[var(--sc-text-muted)] shrink-0">
                {groupedPlacements.scene.length}
              </span>
            </button>
            {onChangeLayers && (
              <button
                type="button"
                onClick={() => {
                  onChangeLayers({ sceneLayer: !sceneVisible });
                  triggerHaptic(8);
                }}
                className="w-6 h-6 rounded-[4px] flex items-center justify-center hover:bg-[var(--sc-surface)] text-[var(--sc-text-muted)] cursor-pointer shrink-0"
                title={sceneVisible ? 'Приховати локальний реквізит' : 'Показати локальний реквізит'}
                aria-label="Видимість об’єктів поточної картини"
              >
                {sceneVisible ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-[var(--sc-danger-text)]" />
                )}
              </button>
            )}
          </div>
          {expandedGroups.scene && (
            <div className="p-1.5 space-y-1">
              {groupedPlacements.scene.length === 0 ? (
                <p className="text-[11px] text-[var(--sc-text-subtle)] px-2 py-2">
                  Локальний реквізит у цій картині відсутній.
                </p>
              ) : (
                groupedPlacements.scene.map(renderObjectRow)
              )}
            </div>
          )}
        </section>

        {/* 3. СВІТЛОВІ ПРИЛАДИ */}
        <section className="rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)]/50 overflow-hidden">
          <div className="h-8 px-2 flex items-center justify-between gap-2 bg-[var(--sc-elevated)] border-b border-[var(--sc-border)]">
            <button
              type="button"
              onClick={() => toggleGroupExpand('lighting')}
              className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              {expandedGroups.lighting ? (
                <ChevronDown className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
              )}
              <Lightbulb className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />
              <span className="text-[11px] font-semibold truncate text-[var(--sc-text)]">
                Світлові прилади
              </span>
              <span className="text-[10px] font-mono tabular-nums text-[var(--sc-text-muted)] shrink-0">
                {groupedPlacements.lighting.length}
              </span>
            </button>
            {onChangeLayers && (
              <button
                type="button"
                onClick={() => {
                  onChangeLayers({ lighting: !lightingVisible });
                  triggerHaptic(8);
                }}
                className="w-6 h-6 rounded-[4px] flex items-center justify-center hover:bg-[var(--sc-surface)] text-[var(--sc-text-muted)] cursor-pointer shrink-0"
                title={lightingVisible ? 'Приховати світлові прилади' : 'Показати світлові прилади'}
                aria-label="Видимість світлових приладів"
              >
                {lightingVisible ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-[var(--sc-danger-text)]" />
                )}
              </button>
            )}
          </div>
          {expandedGroups.lighting && (
            <div className="p-1.5 space-y-1">
              {groupedPlacements.lighting.length === 0 ? (
                <p className="text-[11px] text-[var(--sc-text-subtle)] px-2 py-2">
                  Прожектори та світлові зони ще не додані.
                </p>
              ) : (
                groupedPlacements.lighting.map(renderObjectRow)
              )}
            </div>
          )}
        </section>

        {/* 4. ТЕХНІЧНІ НАКЛАДЕННЯ (Synchronized with unified «Вигляд») */}
        {layers && onChangeLayers && (
          <section className="rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)]/50 overflow-hidden">
            <div className="h-8 px-2 flex items-center justify-between gap-2 bg-[var(--sc-elevated)] border-b border-[var(--sc-border)]">
              <button
                type="button"
                onClick={() => toggleGroupExpand('technical')}
                className="flex items-center gap-1.5 min-w-0 flex-1 text-left cursor-pointer"
              >
                {expandedGroups.technical ? (
                  <ChevronDown className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
                )}
                <Sliders className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
                <span className="text-[11px] font-semibold truncate text-[var(--sc-text)]">
                  Технічні накладення
                </span>
              </button>
              <span className="text-[10px] font-mono text-[var(--sc-text-muted)]">
                {technicalOverlays.filter((o) => o.active).length}/{technicalOverlays.length}
              </span>
            </div>
            {expandedGroups.technical && (
              <div className="p-1.5 space-y-1">
                {technicalOverlays.map((ov) => (
                  <button
                    key={ov.key}
                    type="button"
                    onClick={() => {
                      onChangeLayers({ [ov.key]: !ov.active });
                      triggerHaptic(6);
                    }}
                    className="w-full h-7 px-2 rounded-[4px] flex items-center justify-between gap-2 text-[11px] hover:bg-[var(--sc-surface)] cursor-pointer"
                  >
                    <span className="truncate text-[var(--sc-text)]">{ov.label}</span>
                    {ov.active ? (
                      <Eye className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-[var(--sc-text-subtle)] shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Physical Safety Invariance Note */}
      <div className="px-2.5 py-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] flex items-start gap-2 text-[11px] text-[var(--sc-text-muted)]">
        <ShieldCheck className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0 mt-0.5" />
        <span className="leading-snug">
          Приховування шару вимикає лише візуалізацію — вага, габарити та перевірки безпеки діють незмінно.
        </span>
      </div>
    </div>
  );
}
