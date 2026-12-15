import {
  PlacementChangeAction,
  PlacementChangeLogEntry,
  StagePlacement,
  TrackablePlacementSnapshot,
} from '../types';

export const DEFAULT_MAX_CHANGELOG_ENTRIES = 30;

const NUMERIC_TRACK_EPSILON = 0.005;

export function extractTrackableSnapshot(
  placement: Partial<StagePlacement>
): TrackablePlacementSnapshot {
  return {
    x: Number((placement.x ?? 0).toFixed(2)),
    y: Number((placement.y ?? 0).toFixed(2)),
    z: Number((placement.z ?? 0).toFixed(2)),
    rotation: Math.round(placement.rotation ?? 0),
    scaleX: Number((placement.scaleX ?? 1).toFixed(2)),
    scaleY: Number((placement.scaleY ?? 1).toFixed(2)),
    zOrder: Math.round(placement.zOrder ?? 0),
    visible: placement.visible ?? true,
    isLocked: Boolean(placement.isLocked ?? placement.lock ?? placement.locked),
    customColor: placement.customColor,
    customNotes: placement.customNotes,
    colorLabel: placement.colorLabel,
    tag: placement.tag,
  };
}

function valuesDiffer(a: unknown, b: unknown): boolean {
  if (typeof a === 'number' && typeof b === 'number') {
    return Math.abs(a - b) > NUMERIC_TRACK_EPSILON;
  }
  return a !== b;
}

export function computeTrackableDiff(
  prev: Partial<TrackablePlacementSnapshot>,
  next: Partial<TrackablePlacementSnapshot>
): {
  prevDiff: Partial<TrackablePlacementSnapshot>;
  newDiff: Partial<TrackablePlacementSnapshot>;
  changedKeys: Array<keyof TrackablePlacementSnapshot>;
} {
  const keys: Array<keyof TrackablePlacementSnapshot> = [
    'x',
    'y',
    'z',
    'rotation',
    'scaleX',
    'scaleY',
    'zOrder',
    'visible',
    'isLocked',
    'customColor',
    'customNotes',
    'colorLabel',
    'tag',
  ];

  const prevDiff: Partial<TrackablePlacementSnapshot> = {};
  const newDiff: Partial<TrackablePlacementSnapshot> = {};
  const changedKeys: Array<keyof TrackablePlacementSnapshot> = [];

  for (const key of keys) {
    if (valuesDiffer(prev[key], next[key])) {
      changedKeys.push(key);
      (prevDiff as Record<string, unknown>)[key] = prev[key];
      (newDiff as Record<string, unknown>)[key] = next[key];
    }
  }

  return { prevDiff, newDiff, changedKeys };
}

export function detectPlacementAction(
  changedKeys: Array<keyof TrackablePlacementSnapshot>
): PlacementChangeAction {
  if (changedKeys.includes('isLocked') && changedKeys.length === 1) return 'lock';
  if (changedKeys.includes('zOrder') && changedKeys.length === 1) return 'z-order';
  if (changedKeys.includes('z') && !changedKeys.includes('x') && !changedKeys.includes('y')) {
    return 'elevation';
  }
  if (changedKeys.includes('scaleX') || changedKeys.includes('scaleY')) return 'scale';
  if (changedKeys.includes('rotation') && !changedKeys.includes('x') && !changedKeys.includes('y')) {
    return 'rotate';
  }
  if (changedKeys.includes('x') || changedKeys.includes('y')) return 'move';
  return 'property';
}

export function formatChangeSummary(
  action: PlacementChangeAction,
  prevDiff: Partial<TrackablePlacementSnapshot>,
  newDiff: Partial<TrackablePlacementSnapshot>,
  itemName?: string
): string {
  const prefix = itemName ? `${itemName}: ` : '';
  switch (action) {
    case 'create':
      return `${prefix}Додано на сцену (X: ${newDiff.x ?? 0}м, Y: ${newDiff.y ?? 0}м)`;
    case 'revert':
      return `${prefix}Відкат до попереднього стану`;
    case 'lock':
      return newDiff.isLocked ? `${prefix}Заблоковано` : `${prefix}Розблоковано`;
    case 'z-order':
      return `${prefix}Z-Index: ${prevDiff.zOrder ?? 0} → ${newDiff.zOrder ?? 0}`;
    case 'elevation':
      return `${prefix}Висота Z: ${(prevDiff.z ?? 0).toFixed(2)} → ${(newDiff.z ?? 0).toFixed(2)}м`;
    case 'rotate':
      return `${prefix}Поворот: ${prevDiff.rotation ?? 0}° → ${newDiff.rotation ?? 0}°`;
    case 'scale':
      return `${prefix}Масштаб: ${prevDiff.scaleX ?? 1}×${prevDiff.scaleY ?? 1} → ${newDiff.scaleX ?? 1}×${newDiff.scaleY ?? 1}`;
    case 'move': {
      const parts: string[] = [];
      if (newDiff.x !== undefined) parts.push(`X ${prevDiff.x ?? 0}→${newDiff.x}м`);
      if (newDiff.y !== undefined) parts.push(`Y ${prevDiff.y ?? 0}→${newDiff.y}м`);
      if (newDiff.z !== undefined) parts.push(`Z ${prevDiff.z ?? 0}→${newDiff.z}м`);
      return `${prefix}Переміщено (${parts.join(', ')})`;
    }
    default: {
      if (newDiff.visible !== undefined) {
        return newDiff.visible ? `${prefix}Показано на сцені` : `${prefix}Приховано`;
      }
      if (newDiff.customColor !== undefined) {
        return `${prefix}Змінено колір (${newDiff.customColor})`;
      }
      if (newDiff.customNotes !== undefined) {
        return `${prefix}Оновлено примітки`;
      }
      if (newDiff.colorLabel !== undefined || newDiff.tag !== undefined) {
        const tagPart = newDiff.tag ? `«${newDiff.tag}»` : '';
        const colorPart = newDiff.colorLabel ? `${newDiff.colorLabel}` : '';
        const detail = [tagPart, colorPart].filter(Boolean).join(' ');
        return detail ? `${prefix}Мітка / тег: ${detail}` : `${prefix}Знято мітку / тег`;
      }
      return `${prefix}Оновлено властивості`;
    }
  }
}

export function createPlacementChangeLogEntry(
  prevPlacement: StagePlacement | null,
  nextPlacement: StagePlacement,
  options?: {
    actionOverride?: PlacementChangeAction;
    userId?: string;
    timestamp?: number;
    itemName?: string;
  }
): PlacementChangeLogEntry | null {
  const ts = options?.timestamp ?? Date.now();
  const id = `chg-${ts}-${Math.random().toString(36).slice(2, 6)}`;

  if (!prevPlacement || options?.actionOverride === 'create') {
    const snap = extractTrackableSnapshot(nextPlacement);
    return {
      id,
      timestamp: ts,
      userId: options?.userId,
      action: 'create',
      summary: formatChangeSummary('create', {}, snap, options?.itemName ?? nextPlacement.name),
      prevState: {},
      newState: snap,
    };
  }

  const prevSnap = extractTrackableSnapshot(prevPlacement);
  const nextSnap = extractTrackableSnapshot(nextPlacement);
  const { prevDiff, newDiff, changedKeys } = computeTrackableDiff(prevSnap, nextSnap);

  if (changedKeys.length === 0) return null;

  const action = options?.actionOverride ?? detectPlacementAction(changedKeys);
  return {
    id,
    timestamp: ts,
    userId: options?.userId,
    action,
    summary: formatChangeSummary(action, prevDiff, newDiff, options?.itemName ?? nextPlacement.name),
    prevState: prevDiff,
    newState: newDiff,
  };
}

export function appendSceneChangeLog(
  existingLogs: Record<string, PlacementChangeLogEntry[]> | undefined,
  instanceId: string,
  entry: PlacementChangeLogEntry,
  maxEntriesPerObject = DEFAULT_MAX_CHANGELOG_ENTRIES
): Record<string, PlacementChangeLogEntry[]> {
  const base = existingLogs ? { ...existingLogs } : {};
  const list = Array.isArray(base[instanceId]) ? [...base[instanceId]] : [];
  list.push(entry);
  base[instanceId] = list.length > maxEntriesPerObject
    ? list.slice(list.length - maxEntriesPerObject)
    : list;
  return base;
}

export function buildSceneChangeLogsFromDiff(
  prevPlacements: StagePlacement[],
  nextPlacements: StagePlacement[],
  existingLogs: Record<string, PlacementChangeLogEntry[]> | undefined,
  options?: {
    actionOverride?: PlacementChangeAction;
    userId?: string;
    maxEntriesPerObject?: number;
  }
): Record<string, PlacementChangeLogEntry[]> {
  let logs = existingLogs ? { ...existingLogs } : {};
  const prevMap = new Map(prevPlacements.map((p) => [p.instanceId, p]));

  for (const nextP of nextPlacements) {
    const prevP = prevMap.get(nextP.instanceId) ?? null;
    const entry = createPlacementChangeLogEntry(prevP, nextP, {
      actionOverride: !prevP ? 'create' : options?.actionOverride,
      userId: options?.userId,
    });
    if (entry) {
      logs = appendSceneChangeLog(
        logs,
        nextP.instanceId,
        entry,
        options?.maxEntriesPerObject ?? DEFAULT_MAX_CHANGELOG_ENTRIES
      );
    }
  }

  return logs;
}

export function revertPlacementWithLog(
  currentPlacement: StagePlacement,
  entry: PlacementChangeLogEntry,
  existingLogs: Record<string, PlacementChangeLogEntry[]> | undefined
): {
  nextPlacement: StagePlacement;
  nextLogs: Record<string, PlacementChangeLogEntry[]>;
  changed: boolean;
} {
  const patch: Partial<StagePlacement> = { ...entry.prevState };
  if ('isLocked' in patch) {
    patch.lock = patch.isLocked;
    patch.locked = patch.isLocked;
  }

  const nextPlacement: StagePlacement = {
    ...currentPlacement,
    ...patch,
  };

  const revertEntry = createPlacementChangeLogEntry(currentPlacement, nextPlacement, {
    actionOverride: 'revert',
  });

  if (!revertEntry) {
    return {
      nextPlacement: currentPlacement,
      nextLogs: existingLogs ? { ...existingLogs } : {},
      changed: false,
    };
  }

  return {
    nextPlacement,
    nextLogs: appendSceneChangeLog(existingLogs, currentPlacement.instanceId, revertEntry),
    changed: true,
  };
}
