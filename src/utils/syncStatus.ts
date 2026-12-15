import { StagePlacement } from '../types';

export type ProjectSyncStatus = 'unsaved' | 'saving' | 'synced';

export interface SyncStatusMeta {
  status: ProjectSyncStatus;
  label: string;
  shortLabel: string;
  tooltip: string;
}

/**
 * Generates a lightweight structural signature of scenery placements
 * so uncommitted canvas interactions (such as dragging or rotating before release)
 * are detected accurately.
 */
export function getPlacementsSignature(placements: StagePlacement[]): string {
  return placements
    .map(
      (p) =>
        `${p.instanceId}:${p.x.toFixed(2)}:${p.y.toFixed(2)}:${p.rotation || 0}:${p.z || 0}:${p.zOrder ?? 0}:${p.scaleX || 1}:${p.scaleY || 1}:${p.customWidth ?? ''}:${p.customDepth ?? ''}:${p.customColor ?? ''}:${p.opacity ?? 1}:${p.visible === false ? 0 : 1}:${p.dropShadow === false ? 0 : 1}:${p.isLocked || p.lock || p.locked ? 1 : 0}`
    )
    .join('|');
}

/**
 * Returns true if active canvas placements differ from the currently committed project scene placements.
 */
export function havePlacementsDiverged(
  activePlacements: StagePlacement[],
  persistedPlacements: StagePlacement[]
): boolean {
  if (activePlacements.length !== persistedPlacements.length) return true;
  return getPlacementsSignature(activePlacements) !== getPlacementsSignature(persistedPlacements);
}

/**
 * Derives the top-bar Status badge state:
 * - 'saving': currently persisting to localStorage
 * - 'unsaved': live uncommitted stage edits, pending debounced save, or persistence failure
 * - 'synced': all project changes persisted to localStorage
 */
export function deriveProjectSyncStatus(params: {
  isSavingToStorage: boolean;
  hasPendingSave: boolean;
  hasUncommittedStageEdits: boolean;
  hasSaveError?: boolean;
}): ProjectSyncStatus {
  if (params.isSavingToStorage) return 'saving';
  if (params.hasSaveError || params.hasUncommittedStageEdits || params.hasPendingSave) {
    return 'unsaved';
  }
  return 'synced';
}

/**
 * Maps sync status into localized UI copy and tooltip metadata for the top app bar badge.
 */
export function getSyncStatusMeta(
  status: ProjectSyncStatus,
  lastSavedAt?: string | null
): SyncStatusMeta {
  if (status === 'saving') {
    return {
      status,
      label: 'Збереження...',
      shortLabel: 'Збереження',
      tooltip: 'Триває збереження проєкту в локальне сховище (localStorage)...',
    };
  }
  if (status === 'unsaved') {
    return {
      status,
      label: 'Є зміни',
      shortLabel: 'Є зміни',
      tooltip: 'Проєкт має незбережені зміни. Натисніть, щоб зберегти зараз.',
    };
  }
  const timeSuffix = lastSavedAt ? ` (${lastSavedAt})` : '';
  return {
    status,
    label: 'Синхронізовано',
    shortLabel: 'Збережено',
    tooltip: `Проєкт повністю синхронізовано з локальним сховищем${timeSuffix}`,
  };
}
