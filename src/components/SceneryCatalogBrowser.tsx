import React, { useMemo, useState } from 'react';
import {
  Search,
  X,
  Plus,
  Check,
  Star,
  LayoutGrid,
  List,
  Sparkles,
  FileUp,
  Clock,
  Bookmark,
  Layers,
  Wrench,
} from 'lucide-react';
import { ElementCategory, LayerVisibility, SceneryItem } from '../types';
import { ScenerySilhouette, ScenerySymbolsDefs } from '../utils/scenerySilhouettes';
import { getCategoryOutlineColor } from '../utils/layerVisibility';
import { triggerHaptic } from '../utils/CollisionEngine';
import { useCatalogPreferences } from '../hooks/useCatalogPreferences';
import { useCatalogTouchDrag } from '../hooks/useCatalogTouchDrag';
import { Dialog } from '../design-system';

export type LibraryViewTab = 'all' | 'favorites' | 'recent' | 'custom';
export type LibraryLayoutMode = 'grid' | 'list';

export interface SceneryCatalogBrowserProps {
  catalog: SceneryItem[];
  layers?: LayerVisibility;
  theme?: 'light' | 'dark';
  compact?: boolean;
  onAddScenery: (item: SceneryItem) => void;
  onCreateCustomScenery?: (item: SceneryItem) => void;
  onOpenImportPlan?: () => void;
  onOpenAiGenerator?: () => void;
  onAfterRareAction?: () => void;
}

const VIEW_TABS: Array<{ id: LibraryViewTab; label: string }> = [
  { id: 'all', label: 'Усі' },
  { id: 'favorites', label: 'Обрані' },
  { id: 'recent', label: 'Нещодавні' },
  { id: 'custom', label: 'Власні' },
];

const CATEGORY_OPTIONS: Array<{ id: 'all' | ElementCategory; label: string; shortLabel: string }> = [
  { id: 'all', label: 'Усі категорії', shortLabel: 'Усі' },
  { id: 'furniture', label: 'Меблі', shortLabel: 'Меблі' },
  { id: 'structure', label: 'Сценічні конструкції', shortLabel: 'Конструкції' },
  { id: 'textile', label: 'Текстиль', shortLabel: 'Текстиль' },
  { id: 'scenery', label: 'Декорації', shortLabel: 'Декорації' },
  { id: 'lighting', label: 'Світло', shortLabel: 'Світло' },
];

const CATEGORY_LABEL_MAP: Record<ElementCategory, string> = {
  furniture: 'Меблі',
  structure: 'Сценічні конструкції',
  textile: 'Текстиль',
  scenery: 'Декорації',
  lighting: 'Світло',
};

const LAYOUT_STORAGE_KEY = 'stagecraft_library_layout_v1';

function isCustomLibraryItem(item: SceneryItem): boolean {
  return Boolean(
    item.generatedByAI ||
      item.isImported ||
      item.id.startsWith('custom-') ||
      item.id.startsWith('cat-imp-') ||
      item.id.startsWith('ai-')
  );
}

function computePreviewBox(item: SceneryItem) {
  const ratio = (item.width || 1) / Math.max(0.2, item.depth || 1);
  if (ratio > 1.4) {
    return { w: 36, d: Math.max(11, Math.round(36 / ratio)) };
  }
  if (ratio < 0.75) {
    const d = 28;
    return { w: Math.max(11, Math.round(d * ratio)), d };
  }
  return { w: 26, d: 24 };
}

export function SceneryCatalogBrowser({
  catalog,
  layers,
  theme = 'light',
  compact = false,
  onAddScenery,
  onCreateCustomScenery,
  onOpenImportPlan,
  onOpenAiGenerator,
  onAfterRareAction,
}: SceneryCatalogBrowserProps) {
  const { favoriteIds, recentIds, toggleFavorite, recordRecentItem } = useCatalogPreferences();
  const { getDragProps, shouldSuppressClick } = useCatalogTouchDrag();
  const [viewTab, setViewTab] = useState<LibraryViewTab>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ElementCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [layoutMode, setLayoutMode] = useState<LibraryLayoutMode>(() => {
    try {
      const saved = localStorage.getItem(LAYOUT_STORAGE_KEY);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  // Inline dialog for creating custom scenery object/preset
  const [isCustomModalOpen, setIsCustomModalOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customCategory, setCustomCategory] = useState<ElementCategory>('furniture');
  const [customWidth, setCustomWidth] = useState(1.6);
  const [customDepth, setCustomDepth] = useState(0.8);
  const [customHeight, setCustomHeight] = useState(0.8);
  const [customWeight, setCustomWeight] = useState(18);
  const [customColor, setCustomColor] = useState('#B68453');
  const [customShape, setCustomShape] = useState<'rectangle' | 'circle'>('rectangle');
  const [customIsPlatform, setCustomIsPlatform] = useState(false);

  const handleToggleLayout = (mode: LibraryLayoutMode) => {
    setLayoutMode(mode);
    try {
      localStorage.setItem(LAYOUT_STORAGE_KEY, mode);
    } catch {
      // ignore
    }
    triggerHaptic(6);
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = catalog.filter((item) => {
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (q) {
        const catLabel = (CATEGORY_LABEL_MAP[item.category] || '').toLowerCase();
        const matchesName = item.name.toLowerCase().includes(q);
        const matchesCat = catLabel.includes(q);
        const matchesMat = (item.material || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCat && !matchesMat) return false;
      }
      if (viewTab === 'favorites') return favoriteIds.includes(item.id);
      if (viewTab === 'recent') return recentIds.includes(item.id);
      if (viewTab === 'custom') return isCustomLibraryItem(item);
      return true;
    });

    if (viewTab === 'recent') {
      const orderMap = new Map(recentIds.map((id, i) => [id, i]));
      return [...list].sort((a, b) => (orderMap.get(a.id) ?? 999) - (orderMap.get(b.id) ?? 999));
    }
    return list;
  }, [catalog, categoryFilter, searchQuery, viewTab, favoriteIds, recentIds]);

  const handleAddClick = (item: SceneryItem) => {
    recordRecentItem(item.id);
    onAddScenery(item);
    setJustAddedId(item.id);
    triggerHaptic(12);
    window.setTimeout(() => {
      setJustAddedId((prev) => (prev === item.id ? null : prev));
    }, 850);
  };

  const handleCreateCustomSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customName.trim();
    if (!trimmed) return;

    const isLighting = customCategory === 'lighting';
    const created: SceneryItem = {
      id: `custom-${Date.now()}`,
      name: trimmed,
      category: customCategory,
      width: Math.max(0.2, Math.min(25, Number(customWidth) || 1)),
      depth: Math.max(0.2, Math.min(25, Number(customDepth) || 1)),
      height: Math.max(0.1, Math.min(12, Number(customHeight) || 0.8)),
      weight: isLighting ? 0 : Math.max(0, Number(customWeight) || 0),
      color: customColor,
      shape: isLighting ? 'circle' : customShape,
      isPlatform: customCategory === 'structure' && customIsPlatform,
      platformHeight:
        customCategory === 'structure' && customIsPlatform ? Number(customHeight) || 0.4 : undefined,
      isLoadBearing: customCategory === 'structure' && customIsPlatform,
      maxLoadKg: customCategory === 'structure' && customIsPlatform ? 400 : undefined,
      defaultLightRadius: isLighting ? 2.5 : undefined,
    };

    onCreateCustomScenery?.(created);
    recordRecentItem(created.id);
    onAddScenery(created);
    setIsCustomModalOpen(false);
    setCustomName('');
    setViewTab('custom');
    triggerHaptic(14);
  };

  return (
    <div
      data-testid="scenery-catalog-browser"
      className="flex flex-col h-full min-h-0 select-none text-[var(--sc-text)]"
    >
      {/* Hidden SVG sprite definitions so silhouettes render identically everywhere */}
      <svg className="w-0 h-0 absolute pointer-events-none" aria-hidden="true">
        <ScenerySymbolsDefs />
      </svg>

      {/* Search + Grid/List Layout Toggle */}
      <div className="space-y-2 shrink-0 pb-2 border-b border-[var(--sc-border)]">
        <div className="flex items-center gap-1.5">
          <div className="relative flex-1 min-w-0">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[var(--sc-text-muted)] pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Пошук реквізиту, світла, категорії…"
              className="w-full h-9 pl-8 pr-7 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[12px] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] focus:outline-none focus:bg-[var(--sc-surface)] focus:border-[var(--sc-accent)] transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="w-7 h-7 absolute right-1 top-1/2 -translate-y-1/2 rounded-[4px] flex items-center justify-center text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer"
                aria-label="Очистити пошук"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Grid / List View Switch (hidden in the compact phone sheet: grid is always used) */}
          {!compact && (<div
            role="group"
            aria-label="Режим відображення каталогу"
            className="flex items-center p-0.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] shrink-0"
          >
            <button
              type="button"
              onClick={() => handleToggleLayout('grid')}
              className={`w-8 h-8 rounded-[4px] flex items-center justify-center transition-colors cursor-pointer ${
                layoutMode === 'grid'
                  ? 'bg-[var(--sc-surface)] text-[var(--sc-text)] border border-[var(--sc-border)]'
                  : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
              }`}
              title="Сітка"
              aria-label="Відображати сіткою"
              aria-pressed={layoutMode === 'grid'}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => handleToggleLayout('list')}
              className={`w-8 h-8 rounded-[4px] flex items-center justify-center transition-colors cursor-pointer ${
                layoutMode === 'list'
                  ? 'bg-[var(--sc-surface)] text-[var(--sc-text)] border border-[var(--sc-border)]'
                  : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
              }`}
              title="Список"
              aria-label="Відображати списком"
              aria-pressed={layoutMode === 'list'}
            >
              <List className="w-3.5 h-3.5" />
            </button>
          </div>)}
        </div>

        {/* Collections View Tabs: Усі | Обрані | Нещодавні | Власні */}
        <div
          role="tablist"
          aria-label="Колекції бібліотеки"
          className={`${compact ? 'hidden' : 'grid'} grid-cols-4 gap-0.5 p-0.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)]`}
        >
          {VIEW_TABS.map((tab) => {
            const active = viewTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setViewTab(tab.id);
                  triggerHaptic(6);
                }}
                className={`h-7 px-1.5 rounded-[4px] text-[11px] font-semibold truncate transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--sc-surface)] text-[var(--sc-text)] border border-[var(--sc-border)]'
                    : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] border border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* 5 Core Categories Filter Strip */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
          {compact &&
            VIEW_TABS.filter((tab) => tab.id !== 'all').map((tab) => (
              <button
                key={`view-${tab.id}`}
                type="button"
                onClick={() => {
                  setViewTab(viewTab === tab.id ? 'all' : tab.id);
                  triggerHaptic(6);
                }}
                aria-pressed={viewTab === tab.id}
                className={`h-9 px-2.5 rounded-[4px] text-[11px] font-semibold whitespace-nowrap shrink-0 border cursor-pointer order-1 ${
                  viewTab === tab.id
                    ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                    : 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text-muted)]'
                }`}
              >
                {tab.id === 'favorites' ? '★ ' : ''}{tab.label}
              </button>
            ))}
          {CATEGORY_OPTIONS.map((cat) => {
            const active = categoryFilter === cat.id && (!compact || viewTab === 'all');
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setCategoryFilter(cat.id);
                  if (compact) setViewTab('all');
                }}
                title={cat.label}
                className={`${cat.id === 'all' ? 'order-0' : 'order-2'} h-7 max-[1023px]:h-9 px-2.5 rounded-[4px] text-[11px] font-semibold whitespace-nowrap shrink-0 border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                    : 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
                }`}
              >
                {cat.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Items Area */}
      <div className="flex-1 min-h-0 overflow-y-auto py-2.5 pr-0.5">
        {filteredItems.length === 0 ? (
          <div className="py-8 px-3 text-center rounded-[8px] border border-dashed border-[var(--sc-border)] bg-[var(--sc-elevated)] space-y-2">
            <div className="w-9 h-9 mx-auto rounded-[6px] bg-[var(--sc-surface)] border border-[var(--sc-border)] flex items-center justify-center text-[var(--sc-text-muted)]">
              {viewTab === 'favorites' ? (
                <Star className="w-4 h-4 text-[var(--sc-warning-text)]" />
              ) : viewTab === 'recent' ? (
                <Clock className="w-4 h-4" />
              ) : viewTab === 'custom' ? (
                <Bookmark className="w-4 h-4" />
              ) : (
                <Layers className="w-4 h-4" />
              )}
            </div>
            <p className="text-[12px] font-semibold text-[var(--sc-text)]">
              {viewTab === 'favorites'
                ? 'У списку «Обрані» ще немає об’єктів'
                : viewTab === 'recent'
                ? 'Ще немає нещодавно доданих об’єктів'
                : viewTab === 'custom'
                ? 'Власні пресети ще не створені'
                : 'За цим фільтром нічого не знайдено'}
            </p>
            <p className="text-[11px] text-[var(--sc-text-muted)] max-w-[220px] mx-auto leading-snug">
              {viewTab === 'favorites'
                ? 'Натискайте зірочку на картці будь-якого об’єкта, щоб закріти його тут.'
                : viewTab === 'custom'
                ? 'Натисніть «Власний об’єкт» унизу, щоб додати свій реквізит до бібліотеки.'
                : 'Спробуйте змінити категорію або скинути пошук.'}
            </p>
            <div className="flex items-center justify-center gap-2 pt-1">
              {viewTab === 'custom' && onCreateCustomScenery ? (
                <button
                  type="button"
                  onClick={() => setIsCustomModalOpen(true)}
                  className="h-8 px-3 rounded-[4px] bg-[var(--sc-accent-solid)] text-white text-[11px] font-semibold cursor-pointer"
                >
                  Створити об’єкт
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setViewTab('all');
                    setCategoryFilter('all');
                    setSearchQuery('');
                  }}
                  className="h-8 px-3 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] text-[11px] font-semibold cursor-pointer hover:bg-[var(--sc-surface-hover)]"
                >
                  Показати всі
                </button>
              )}
            </div>
          </div>
        ) : layoutMode === 'grid' ? (
          <div className={`grid gap-2 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-2'}`}>
            {filteredItems.map((item) => {
              const isJustAdded = justAddedId === item.id;
              const isFav = favoriteIds.includes(item.id);
              const outlineColor = getCategoryOutlineColor(item.category, layers);
              const box = computePreviewBox(item);
              const catLabel = CATEGORY_LABEL_MAP[item.category] || item.category;

              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      'application/json',
                      JSON.stringify({ type: 'scenery', id: item.id })
                    );
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  data-drag-label={item.name}
                  {...getDragProps(item.id)}
                  onClick={() => {
                    if (shouldSuppressClick()) return;
                    handleAddClick(item);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleAddClick(item);
                    }
                  }}
                  title={`${item.name} (${item.width}×${item.depth} м) — клік або перетягніть на сцену`}
                  className={`group relative p-2 rounded-[6px] border text-left transition-colors cursor-pointer flex flex-col gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
                    isJustAdded
                      ? 'border-[var(--sc-accent-border)] bg-[var(--sc-accent-tint)]'
                      : 'border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)]'
                  }`}
                >
                  {/* Top SVG Preview Frame */}
                  <div className="w-full h-12 rounded-[4px] bg-[var(--sc-canvas)] border border-[var(--sc-border)] flex items-center justify-center relative overflow-hidden">
                    <svg
                      width="44"
                      height="32"
                      viewBox="-24 -18 48 36"
                      className="overflow-visible transition-transform duration-150 group-hover:scale-105"
                    >
                      <ScenerySilhouette item={item} w={box.w} d={box.d} theme={theme} />
                    </svg>

                    {outlineColor && (
                      <span
                        className="absolute top-1.5 left-1.5 w-2 h-2 rounded-[2px]"
                        style={{ backgroundColor: outlineColor }}
                        aria-hidden="true"
                      />
                    )}

                    {/* Favorite star button */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(item.id);
                        triggerHaptic(8);
                      }}
                      className={`absolute bottom-1 left-1 w-6 h-6 rounded-[4px] flex items-center justify-center transition-opacity cursor-pointer ${
                        isFav
                          ? 'text-[var(--sc-warning-text)] opacity-100 bg-[var(--sc-surface)]/90'
                          : 'text-[var(--sc-text-muted)] opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:text-[var(--sc-text)] bg-[var(--sc-surface)]/90'
                      }`}
                      title={isFav ? 'Прибрати з обраних' : 'Додати в обрані'}
                      aria-label={isFav ? 'Прибрати з обраних' : 'Додати в обрані'}
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                    </button>

                    <span
                      className={`absolute top-1 right-1 w-5 h-5 rounded-[4px] flex items-center justify-center transition-opacity ${
                        isJustAdded
                          ? 'bg-[var(--sc-accent-solid)] text-white opacity-100'
                          : 'bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-text-muted)] opacity-0 group-hover:opacity-100'
                      }`}
                    >
                      {isJustAdded ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
                    </span>
                  </div>

                  {/* Clean Unboxed Metadata */}
                  <div className="min-w-0">
                    <div className="text-[12px] font-semibold truncate text-[var(--sc-text)] leading-tight">
                      {item.name}
                    </div>
                    <div className="flex items-center justify-between gap-1 mt-0.5 text-[10px]">
                      <span className="truncate text-[var(--sc-text-muted)]">{catLabel}</span>
                      <span className="font-mono tabular-nums text-[var(--sc-text-subtle)] shrink-0">
                        {item.width}×{item.depth}м
                      </span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* List Mode */
          <div className="space-y-1">
            {filteredItems.map((item) => {
              const isJustAdded = justAddedId === item.id;
              const isFav = favoriteIds.includes(item.id);
              const box = computePreviewBox(item);
              const catLabel = CATEGORY_LABEL_MAP[item.category] || item.category;

              return (
                <div
                  key={item.id}
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.setData(
                      'application/json',
                      JSON.stringify({ type: 'scenery', id: item.id })
                    );
                    e.dataTransfer.effectAllowed = 'copy';
                  }}
                  data-drag-label={item.name}
                  {...getDragProps(item.id)}
                  onClick={() => {
                    if (shouldSuppressClick()) return;
                    handleAddClick(item);
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleAddClick(item);
                    }
                  }}
                  className={`group px-2 py-1.5 rounded-[6px] border flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                    isJustAdded
                      ? 'border-[var(--sc-accent-border)] bg-[var(--sc-accent-tint)]'
                      : 'border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)]'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <div className="w-9 h-7 rounded-[4px] bg-[var(--sc-canvas)] border border-[var(--sc-border)] flex items-center justify-center shrink-0 overflow-hidden">
                      <svg width="32" height="24" viewBox="-24 -18 48 36" className="overflow-visible">
                        <ScenerySilhouette item={item} w={box.w} d={box.d} theme={theme} />
                      </svg>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-semibold truncate text-[var(--sc-text)] leading-tight">
                        {item.name}
                      </div>
                      <div className="text-[10px] text-[var(--sc-text-muted)] truncate flex items-center gap-1.5">
                        <span>{catLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          {item.width}×{item.depth}×{item.height} м
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFavorite(item.id);
                        triggerHaptic(8);
                      }}
                      className={`w-7 h-7 rounded-[4px] flex items-center justify-center cursor-pointer ${
                        isFav
                          ? 'text-[var(--sc-warning-text)]'
                          : 'text-[var(--sc-text-subtle)] opacity-70 sm:opacity-0 sm:group-hover:opacity-100 hover:text-[var(--sc-text)]'
                      }`}
                      title={isFav ? 'Прибрати з обраних' : 'Додати в обрані'}
                      aria-label={isFav ? 'Прибрати з обраних' : 'Додати в обрані'}
                    >
                      <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                    <span
                      className={`w-7 h-7 rounded-[4px] flex items-center justify-center ${
                        isJustAdded
                          ? 'bg-[var(--sc-accent-solid)] text-white'
                          : 'bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] group-hover:text-[var(--sc-accent-text)]'
                      }`}
                    >
                      {isJustAdded ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer: Rare Creation Actions tucked away cleanly (Custom Object, SVG/PDF/DXF Import, AI Generator) */}
      {(onCreateCustomScenery || onOpenImportPlan || onOpenAiGenerator) && (
        <div className="pt-2 border-t border-[var(--sc-border)] flex flex-wrap items-center gap-1.5 shrink-0">
          {onCreateCustomScenery && (
            <button
              type="button"
              id="library-btn-create-custom"
              onClick={() => setIsCustomModalOpen(true)}
              className={`${compact ? 'h-11 w-full justify-center text-[13px]' : 'h-8 text-[11px]'} px-2.5 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] font-semibold text-[var(--sc-text)] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap`}
              title="Створити власний пресет декорації або реквізиту"
            >
              <Wrench className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
              <span>Власний об’єкт</span>
            </button>
          )}
          {!compact && onOpenImportPlan && (
            <button
              type="button"
              id="library-btn-import-plan"
              onClick={() => {
                onAfterRareAction?.();
                onOpenImportPlan();
                triggerHaptic(8);
              }}
              className="h-8 px-2.5 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-semibold text-[var(--sc-text)] flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap"
              title="Імпортувати креслення або елементи з SVG / PDF / DXF"
            >
              <FileUp className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
              <span>SVG/PDF/DXF</span>
            </button>
          )}
          {!compact && onOpenAiGenerator && (
            <button
              type="button"
              id="library-btn-ai-generator"
              onClick={() => {
                onAfterRareAction?.();
                onOpenAiGenerator();
                triggerHaptic(8);
              }}
              className="h-8 px-2.5 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-semibold text-[var(--sc-text)] flex items-center gap-1 cursor-pointer transition-colors ml-auto whitespace-nowrap"
              title="Згенерувати реквізит або елемент сценографії за описом"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
              <span>ШІ-генератор</span>
            </button>
          )}
        </div>
      )}

      {/* Custom Scenery Object Dialog */}
      <Dialog
        open={isCustomModalOpen}
        onClose={() => setIsCustomModalOpen(false)}
        title="Новий власний об’єкт"
        description="Створений об’єкт збережеться у вкладці «Власні» та одразу додасться на сцену."
        size="sm"
      >
        <form onSubmit={handleCreateCustomSubmit} className="space-y-3 text-[12px]">
          <div>
            <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
              Назва об’єкта
            </label>
            <input
              type="text"
              required
              autoFocus
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Напр., Ширма деревʼяна, Тумба, Софіт"
              className="w-full h-9 px-2.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] focus:outline-none focus:border-[var(--sc-accent)]"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Категорія
              </label>
              <select
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value as ElementCategory)}
                className="w-full h-9 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] focus:outline-none focus:border-[var(--sc-accent)]"
              >
                <option value="furniture">Меблі</option>
                <option value="structure">Сценічні конструкції</option>
                <option value="textile">Текстиль</option>
                <option value="scenery">Декорації</option>
                <option value="lighting">Світло</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Форма на плані
              </label>
              <select
                value={customCategory === 'lighting' ? 'circle' : customShape}
                disabled={customCategory === 'lighting'}
                onChange={(e) => setCustomShape(e.target.value as 'rectangle' | 'circle')}
                className="w-full h-9 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] focus:outline-none focus:border-[var(--sc-accent)] disabled:opacity-60"
              >
                <option value="rectangle">Прямокутник</option>
                <option value="circle">Коло / Овал</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Ширина (м)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.2"
                max="25"
                value={customWidth}
                onChange={(e) => setCustomWidth(parseFloat(e.target.value) || 0.2)}
                className="w-full h-9 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Глибина (м)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.2"
                max="25"
                value={customDepth}
                onChange={(e) => setCustomDepth(parseFloat(e.target.value) || 0.2)}
                className="w-full h-9 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Висота (м)
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                max="12"
                value={customHeight}
                onChange={(e) => setCustomHeight(parseFloat(e.target.value) || 0.1)}
                className="w-full h-9 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 items-end">
            {customCategory !== 'lighting' && (
              <div>
                <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                  Вага (кг)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="2000"
                  value={customWeight}
                  onChange={(e) => setCustomWeight(parseFloat(e.target.value) || 0)}
                  className="w-full h-9 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[var(--sc-text)] font-mono tabular-nums"
                />
              </div>
            )}
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Колір
              </label>
              <div className="flex items-center gap-2 h-9 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)]">
                <input
                  type="color"
                  value={customColor}
                  onChange={(e) => setCustomColor(e.target.value)}
                  className="w-5 h-5 rounded border-0 bg-transparent cursor-pointer"
                />
                <span className="font-mono text-[11px] text-[var(--sc-text-muted)]">
                  {customColor}
                </span>
              </div>
            </div>
          </div>

          {customCategory === 'structure' && (
            <label className="flex items-center gap-2 pt-0.5 cursor-pointer text-[12px] text-[var(--sc-text)]">
              <input
                type="checkbox"
                checked={customIsPlatform}
                onChange={(e) => setCustomIsPlatform(e.target.checked)}
                className="w-4 h-4 rounded accent-[var(--sc-accent-solid)]"
              />
              <span>Несучий поміст / станок (автоматичне підняття по Z)</span>
            </label>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-[var(--sc-border)]">
            <button
              type="button"
              onClick={() => setIsCustomModalOpen(false)}
              className="h-9 px-3 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text)] font-medium cursor-pointer"
            >
              Скасувати
            </button>
            <button
              type="submit"
              className="h-9 px-3 rounded-[6px] bg-[var(--sc-accent-solid)] hover:opacity-95 text-white font-semibold cursor-pointer"
            >
              Створити і додати
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
