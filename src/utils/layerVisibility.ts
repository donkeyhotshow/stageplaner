import { ElementCategory, LayerVisibility, SceneryItem, StagePlacement } from '../types';

export interface CategoryOutlineMeta {
  category: ElementCategory;
  label: string;
  shortLabel: string;
  color: string;
  strokeTint: string;
  description: string;
}

export const CATEGORY_OUTLINE_ORDER: ElementCategory[] = [
  'structure',
  'textile',
  'furniture',
  'scenery',
  'lighting',
];

export const CATEGORY_OUTLINE_CONFIG: Record<ElementCategory, CategoryOutlineMeta> = {
  structure: {
    category: 'structure',
    label: 'Конструкції та станки',
    shortLabel: 'Конструкції',
    color: '#16A34A', // Green
    strokeTint: 'rgba(22, 163, 74, 0.14)',
    description: 'Станки, помости, куби, сходи',
  },
  textile: {
    category: 'textile',
    label: 'Текстиль та одяг сцени',
    shortLabel: 'Текстиль',
    color: '#2563EB', // Blue
    strokeTint: 'rgba(37, 99, 235, 0.14)',
    description: 'Куліси, завіси, задники, килими',
  },
  furniture: {
    category: 'furniture',
    label: 'Меблі',
    shortLabel: 'Меблі',
    color: '#D97706', // Amber
    strokeTint: 'rgba(217, 119, 6, 0.14)',
    description: 'Столи, стільці, трони, дивани',
  },
  scenery: {
    category: 'scenery',
    label: 'Декорації та бутафорія',
    shortLabel: 'Декорації',
    color: '#7C3AED', // Violet
    strokeTint: 'rgba(124, 58, 237, 0.14)',
    description: 'Арки, колони, ширми, реквізит',
  },
  lighting: {
    category: 'lighting',
    label: 'Світлові зони та прожектори',
    shortLabel: 'Світло',
    color: '#EAB308', // Stage Gold
    strokeTint: 'rgba(234, 179, 8, 0.18)',
    description: 'Прожектори, плями заливки, контрове світло',
  },
};

export function normalizeElementCategory(category?: string | null): ElementCategory {
  if (
    category === 'structure' ||
    category === 'textile' ||
    category === 'furniture' ||
    category === 'scenery' ||
    category === 'lighting'
  ) {
    return category;
  }
  return 'scenery';
}

export function getCategoryOutlineMeta(
  category?: ElementCategory | string | null,
  layers?: Partial<LayerVisibility>
): CategoryOutlineMeta {
  const normalized = normalizeElementCategory(category);
  const base = CATEGORY_OUTLINE_CONFIG[normalized];
  const customColor = layers?.categoryOutlineColors?.[normalized];
  if (customColor && customColor.trim()) {
    return {
      ...base,
      color: customColor.trim(),
    };
  }
  return base;
}

/**
 * Resolves the automatic color-coded outline for an object based on its category
 * and current LayerVisibility settings. Returns `null` when category outlines are disabled.
 */
export function getCategoryOutlineColor(
  category?: ElementCategory | string | null,
  layers?: Partial<LayerVisibility>
): string | null {
  if (layers?.categoryOutlines === false) {
    return null;
  }
  return getCategoryOutlineMeta(category, layers).color;
}

/**
 * Determines whether an element category should currently be visible on the stage canvas
 * based on per-category overrides and legacy `scenery` / `furniture` / `lighting` layer booleans.
 */
export function isCategoryVisibleInLayers(
  category: ElementCategory | string | undefined,
  layers: LayerVisibility
): boolean {
  const normalized = normalizeElementCategory(category);
  const perCategory = layers.categoryVisibility?.[normalized];
  if (typeof perCategory === 'boolean') {
    return perCategory;
  }
  if (normalized === 'furniture') {
    return Boolean(layers.furniture);
  }
  if (normalized === 'lighting') {
    return layers.lighting !== undefined ? Boolean(layers.lighting) : Boolean(layers.scenery);
  }
  return Boolean(layers.scenery);
}

/**
 * Toggles visibility for a single ElementCategory while keeping legacy `scenery` / `furniture` / `lighting`
 * layer flags synchronized cleanly.
 */
export function toggleCategoryVisibilityInLayers(
  category: ElementCategory,
  layers: LayerVisibility
): Partial<LayerVisibility> {
  const nextVisible = !isCategoryVisibleInLayers(category, layers);
  const nextCategoryVisibility: Partial<Record<ElementCategory, boolean>> = {
    ...(layers.categoryVisibility || {}),
    [category]: nextVisible,
  };

  if (category === 'furniture') {
    return {
      furniture: nextVisible,
      categoryVisibility: nextCategoryVisibility,
    };
  }

  if (category === 'lighting') {
    return {
      lighting: nextVisible,
      categoryVisibility: nextCategoryVisibility,
    };
  }

  // Keep structure / textile / scenery consistent with the aggregate `scenery` toggle
  const sceneryGroup: ElementCategory[] = ['structure', 'textile', 'scenery'];
  sceneryGroup.forEach((cat) => {
    if (cat !== category && typeof nextCategoryVisibility[cat] !== 'boolean') {
      nextCategoryVisibility[cat] = Boolean(layers.scenery);
    }
  });

  const anySceneryGroupVisible = sceneryGroup.some((cat) =>
    typeof nextCategoryVisibility[cat] === 'boolean'
      ? Boolean(nextCategoryVisibility[cat])
      : Boolean(layers.scenery)
  );

  return {
    scenery: anySceneryGroupVisible,
    categoryVisibility: nextCategoryVisibility,
  };
}

export function areAllCategoriesHidden(layers: LayerVisibility): boolean {
  return CATEGORY_OUTLINE_ORDER.every((cat) => !isCategoryVisibleInLayers(cat, layers));
}

export interface CategoryLayerSummaryItem {
  meta: CategoryOutlineMeta;
  color: string;
  outlinesEnabled: boolean;
  visible: boolean;
  count: number;
}

export function getCategoryLayerSummary(
  placements: StagePlacement[],
  catalog: SceneryItem[],
  layers: LayerVisibility
): CategoryLayerSummaryItem[] {
  const catalogById = new Map(catalog.map((item) => [item.id, item]));
  const counts: Record<ElementCategory, number> = {
    structure: 0,
    textile: 0,
    furniture: 0,
    scenery: 0,
    lighting: 0,
  };

  placements.forEach((p) => {
    const cat = normalizeElementCategory(catalogById.get(p.elementId)?.category);
    counts[cat] += 1;
  });

  const outlinesEnabled = layers.categoryOutlines !== false;

  return CATEGORY_OUTLINE_ORDER.map((category) => {
    const meta = getCategoryOutlineMeta(category, layers);
    return {
      meta,
      color: meta.color,
      outlinesEnabled,
      visible: isCategoryVisibleInLayers(category, layers),
      count: counts[category],
    };
  });
}

/**
 * Merges a partial LayerVisibility update while ensuring global `scenery`/`furniture`/`lighting`
 * toggles reset conflicting per-category overrides when not explicitly specified.
 */
export function applyLayerVisibilityPatch(
  prev: LayerVisibility,
  updated: Partial<LayerVisibility>
): LayerVisibility {
  const next: LayerVisibility = { ...prev, ...updated };

  if (!('categoryVisibility' in updated) && prev.categoryVisibility) {
    const cleaned = { ...prev.categoryVisibility };
    if ('furniture' in updated) {
      delete cleaned.furniture;
    }
    if ('lighting' in updated) {
      delete cleaned.lighting;
    }
    if ('scenery' in updated) {
      delete cleaned.structure;
      delete cleaned.textile;
      delete cleaned.scenery;
    }
    next.categoryVisibility = Object.keys(cleaned).length > 0 ? cleaned : undefined;
  }

  return next;
}
