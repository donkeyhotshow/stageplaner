import { SceneDifference, SceneryItem, GroupedSceneDiff, GroupedDiffItem, StagePlacement } from '../types';

export type { GroupedSceneDiff, GroupedDiffItem };

/**
 * Standard theatrical size presets for scenery items
 */
export const DEFAULT_SIZE_PRESETS = [
  // Furniture
  { id: 'chair-std', label: 'Стілець (0.5×0.5м)', category: 'furniture', width: 0.5, depth: 0.5, height: 0.9 },
  { id: 'armchair-std', label: 'Крісло (0.8×0.8м)', category: 'furniture', width: 0.8, depth: 0.8, height: 0.85 },
  { id: 'table-small', label: 'Стіл малий (1.2×0.8м)', category: 'furniture', width: 1.2, depth: 0.8, height: 0.75 },
  { id: 'table-large', label: 'Стіл обідній (1.8×0.9м)', category: 'furniture', width: 1.8, depth: 0.9, height: 0.75 },
  { id: 'sofa-2p', label: 'Диван 2-місний (1.6×0.85м)', category: 'furniture', width: 1.6, depth: 0.85, height: 0.8 },
  // Platforms / Structures
  { id: 'platform-1x1', label: 'Поміст 1×1м (H:0.4м)', category: 'structure', width: 1.0, depth: 1.0, height: 0.4, isPlatform: true },
  { id: 'platform-1x2', label: 'Поміст 1×2м (H:0.4м)', category: 'structure', width: 2.0, depth: 1.0, height: 0.4, isPlatform: true },
  { id: 'platform-2x2', label: 'Поміст 2×2м (H:0.6м)', category: 'structure', width: 2.0, depth: 2.0, height: 0.6, isPlatform: true },
  { id: 'stairs-3step', label: 'Сходи 3 ступені (1×1.2м)', category: 'structure', width: 1.0, depth: 1.2, height: 0.6, isPlatform: true },
  { id: 'cube-50', label: 'Сценічний куб (0.5×0.5м)', category: 'structure', width: 0.5, depth: 0.5, height: 0.5, isPlatform: true },
  // Textiles
  { id: 'wing-std', label: 'Куліса текстильна (1.5×0.2м)', category: 'textile', width: 1.5, depth: 0.2, height: 6.0 },
  { id: 'backdrop-std', label: 'Задник / Екран (10×0.2м)', category: 'textile', width: 10.0, depth: 0.2, height: 6.5 },
  { id: 'border-std', label: 'Падуга стельова (10×0.2м)', category: 'textile', width: 10.0, depth: 0.2, height: 1.5 },
  // Scenery / Props
  { id: 'column-std', label: 'Колона (0.6×0.6м)', category: 'scenery', width: 0.6, depth: 0.6, height: 3.5 },
  { id: 'screen-3p', label: 'Ширма 3-стулкова (2.0×0.2м)', category: 'scenery', width: 2.0, depth: 0.2, height: 1.8 },
  { id: 'arch-std', label: 'Арка портальна (2.4×0.5м)', category: 'scenery', width: 2.4, depth: 0.5, height: 3.2 },
];

/**
 * Groups raw SceneDifference items into aggregated groups:
 * e.g. instead of ["chair-1", "chair-2", "chair-3"], produces "+3 стільці"
 */
export function groupSceneDifference(
  diff: SceneDifference | null | undefined,
  catalogMap: Map<string, SceneryItem>
): GroupedSceneDiff {
  if (!diff) {
    return {
      added: [],
      removed: [],
      moved: [],
      summaryText: 'Без змін',
    };
  }

  // 1. Group Added items by catalog elementId / normalized name
  const addedMap = new Map<string, GroupedDiffItem>();
  for (const item of diff.sceneryAdded) {
    const catalogItem = catalogMap.get(item.elementId);
    const key = item.elementId || item.name || 'unknown';
    const name = item.name || catalogItem?.name || 'Декорація';
    const existing = addedMap.get(key);
    if (existing) {
      existing.count += 1;
      existing.instances.push(item);
    } else {
      addedMap.set(key, {
        elementId: item.elementId,
        name,
        count: 1,
        instances: [item],
        category: catalogItem?.category,
      });
    }
  }

  // 2. Group Removed items by catalog elementId / normalized name
  const removedMap = new Map<string, GroupedDiffItem>();
  for (const item of diff.sceneryRemoved) {
    const catalogItem = catalogMap.get(item.elementId);
    const key = item.elementId || item.name || 'unknown';
    const name = item.name || catalogItem?.name || 'Декорація';
    const existing = removedMap.get(key);
    if (existing) {
      existing.count += 1;
      existing.instances.push(item);
    } else {
      removedMap.set(key, {
        elementId: item.elementId,
        name,
        count: 1,
        instances: [item],
        category: catalogItem?.category,
      });
    }
  }

  // 3. Process Moved items
  const moved = diff.sceneryMoved.map(({ from, to, distance, rotDelta }) => {
    const catalogItem = catalogMap.get(from.elementId);
    return {
      item: to,
      name: to.name || from.name || catalogItem?.name || 'Декорація',
      distance,
      rotDelta,
      from,
      to,
    };
  });

  const added = Array.from(addedMap.values());
  const removed = Array.from(removedMap.values());

  // 4. Build friendly Ukrainian summary string
  const summaryParts: string[] = [];

  if (added.length > 0) {
    const addedText = added
      .map((g) => (g.count > 1 ? `+${g.count} ${getPluralUkrainian(g.name, g.count)}` : `+1 ${g.name}`))
      .join(', ');
    summaryParts.push(addedText);
  }

  if (removed.length > 0) {
    const removedText = removed
      .map((g) => (g.count > 1 ? `–${g.count} ${getPluralUkrainian(g.name, g.count)}` : `–1 ${g.name}`))
      .join(', ');
    summaryParts.push(removedText);
  }

  if (moved.length > 0) {
    if (moved.length === 1) {
      summaryParts.push(`зсув ${moved[0].name.toLowerCase()}`);
    } else {
      summaryParts.push(`зсув ${moved.length} декорацій`);
    }
  }

  const summaryText = summaryParts.length > 0 ? summaryParts.join(' · ') : 'Декорації без змін';

  return {
    added,
    removed,
    moved,
    summaryText,
  };
}

/**
 * Basic plural helper for Ukrainian nouns
 */
function getPluralUkrainian(name: string, count: number): string {
  const lower = name.toLowerCase();
  if (lower.endsWith('ць') || lower.endsWith('ець')) {
    return name.slice(0, -3) + 'ьці'; // стілець -> стільці
  }
  if (lower.endsWith('са')) {
    return name.slice(0, -1) + 'си'; // куліса -> куліси
  }
  if (lower.endsWith('а')) {
    return name.slice(0, -1) + 'и'; // колона -> колони
  }
  if (lower.endsWith('о')) {
    return name.slice(0, -1) + 'а'; // крісло -> крісла
  }
  if (lower.endsWith('л')) {
    return name + 'и'; // стіл -> столи
  }
  if (lower.endsWith('ст')) {
    return name + 'и'; // поміст -> помости
  }
  return `${name} (x${count})`;
}
