import {
  PlacementChangeLogEntry,
  ProductionProject,
  StagePlacement,
  StageScene,
} from '../types';

function isLockedPlacement(p?: Pick<StagePlacement, 'isLocked' | 'lock' | 'locked'> | null): boolean {
  return Boolean(p && (p.isLocked || p.lock || p.locked));
}

function normalizeLockFlags(p: StagePlacement): StagePlacement {
  const locked = isLockedPlacement(p);
  return {
    ...p,
    isLocked: locked,
    lock: locked,
    locked: locked,
  };
}

/**
 * Normalizes legacy project data structures into the Single Source of Truth architecture (Milestone M1.1).
 * 
 * In legacy projects, static / Master decorations (portals, permanent machinery, backdrops)
 * were duplicated inside each scene's `sceneryProps` array.
 * 
 * This migration:
 * 1. Collects all master items across all scenes and deduplicates them into `project.masterScenery`.
 * 2. Removes master items from each `scene.sceneryProps`, leaving ONLY dynamic scene-specific props.
 * 3. Ensures consistent `isMaster` and `layer` properties.
 * 4. Preserves any existing `sceneOverrides` if already present.
 */
export function normalizeProjectMasterScenery(raw: any): ProductionProject {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid project structure passed to migration');
  }

  const masterSceneryList: StagePlacement[] = Array.isArray(raw.masterScenery) ? [...raw.masterScenery] : [];
  const scenesList: StageScene[] = Array.isArray(raw.scenes) ? raw.scenes : [];

  const project: ProductionProject = {
    ...raw,
    masterScenery: masterSceneryList,
    scenes: scenesList,
  };

  const masterMap = new Map<string, StagePlacement>();

  // 1. Register existing root masterScenery items
  for (const item of masterSceneryList) {
    if (item && item.instanceId) {
      masterMap.set(item.instanceId, {
        ...normalizeLockFlags(item),
        isMaster: true,
        layer: 'master' as const,
        sceneOverrides: item.sceneOverrides ? { ...item.sceneOverrides } : {},
      });
    }
  }

  // 2. Scan scenes for legacy master items embedded inside sceneryProps
  const normalizedScenes: StageScene[] = project.scenes.map((scene) => {
    if (!scene || !Array.isArray(scene.sceneryProps)) {
      return scene;
    }

    const sceneSpecificProps: StagePlacement[] = [];

    for (const prop of scene.sceneryProps) {
      if (!prop) continue;

      const isItemMaster = Boolean(prop.isMaster || prop.layer === 'master' || masterMap.has(prop.instanceId));

      if (isItemMaster) {
        // If not already in root masterScenery, adopt this item as a root master scenery definition
        if (!masterMap.has(prop.instanceId)) {
          masterMap.set(prop.instanceId, {
            ...normalizeLockFlags(prop),
            isMaster: true,
            layer: 'master' as const,
            sceneOverrides: prop.sceneOverrides ? { ...prop.sceneOverrides } : {},
          });
        } else {
          // If this master item has scene-specific overrides in this scene, record them
          const existingMaster = masterMap.get(prop.instanceId)!;
          if (
            (prop.x !== undefined && prop.x !== existingMaster.x) ||
            (prop.y !== undefined && prop.y !== existingMaster.y) ||
            (prop.rotation !== undefined && prop.rotation !== existingMaster.rotation) ||
            (prop.visible !== undefined && prop.visible !== existingMaster.visible)
          ) {
            existingMaster.sceneOverrides = existingMaster.sceneOverrides || {};
            if (!existingMaster.sceneOverrides[scene.id]) {
              existingMaster.sceneOverrides[scene.id] = {
                ...(prop.x !== undefined && prop.x !== existingMaster.x ? { x: prop.x } : {}),
                ...(prop.y !== undefined && prop.y !== existingMaster.y ? { y: prop.y } : {}),
                ...(prop.rotation !== undefined && prop.rotation !== existingMaster.rotation ? { rotation: prop.rotation } : {}),
                ...(prop.visible !== undefined && prop.visible !== existingMaster.visible ? { visible: prop.visible } : {}),
              };
            }
          }
        }
      } else {
        // Pure scene-specific dynamic prop
        sceneSpecificProps.push({
          ...normalizeLockFlags(prop),
          isMaster: false,
          layer: 'scene' as const,
        });
      }
    }

    return {
      ...scene,
      sceneryProps: sceneSpecificProps,
    };
  });

  return {
    ...project,
    masterScenery: Array.from(masterMap.values()),
    scenes: normalizedScenes,
  };
}

/**
 * Composes the complete list of placements for rendering on stage in a specific scene.
 * Applies any scene-specific overrides for master items (e.g. hidden if detached, or tweaked coordinates).
 * Strictly guarantees that every returned placement has a unique instanceId (no duplicate React keys).
 */
export function composeScenePlacements(
  masterScenery: StagePlacement[] = [],
  sceneProps: StagePlacement[] = [],
  sceneId: string
): StagePlacement[] {
  const effectiveMaster: StagePlacement[] = [];
  const seenIds = new Set<string>();

  for (const master of masterScenery) {
    if (!master || !master.instanceId) continue;

    const override = master.sceneOverrides?.[sceneId];
    if (override) {
      // If detached or deleted in this specific scene, skip rendering the master copy
      // Visual eye-hide sets `visuallyHidden: true` so the item remains in Layers & SafetyEngine
      if (override.visible === false && !override.visuallyHidden) {
        continue;
      }
      effectiveMaster.push({
        ...master,
        ...override,
        isMaster: true,
        layer: 'master' as const,
      });
      seenIds.add(master.instanceId);
    } else {
      effectiveMaster.push({
        ...master,
        isMaster: true,
        layer: 'master' as const,
      });
      seenIds.add(master.instanceId);
    }
  }

  // Combine resolved Master scenery with scene-specific dynamic props, strictly avoiding duplicate keys
  const effectiveSceneProps: StagePlacement[] = [];
  for (const prop of sceneProps) {
    if (!prop || !prop.instanceId) continue;
    if (seenIds.has(prop.instanceId)) {
      continue;
    }
    seenIds.add(prop.instanceId);
    effectiveSceneProps.push(prop);
  }

  return [...effectiveMaster, ...effectiveSceneProps];
}

/**
 * Detaches a Master object for a specific scene:
 * 1. Clones the object into the active scene's `sceneryProps` array with `isMaster: false`.
 * 2. Hides the global master item in that specific scene via `sceneOverrides[sceneId] = { visible: false }`.
 * 3. Leaves all other scenes completely untouched and rendering the global master object.
 */
export function detachMasterObjectForScene(
  project: ProductionProject,
  instanceId: string,
  sceneId: string
): { updatedProject: ProductionProject; detachedPlacement: StagePlacement | null } {
  const masterList = project.masterScenery || [];
  const targetMaster = masterList.find((p) => p.instanceId === instanceId);

  if (!targetMaster) {
    return { updatedProject: project, detachedPlacement: null };
  }

  // Create unique clone for the local scene
  const clonedPlacement: StagePlacement = {
    ...targetMaster,
    instanceId: `${targetMaster.instanceId}-detached-${sceneId}`,
    name: `${targetMaster.name || 'Декорація'} (локальна копія)`,
    isMaster: false,
    layer: 'scene',
    isLocked: false,
    lock: false,
    locked: false,
    sceneOverrides: undefined,
  };

  // Hide the master object in the target scene via override
  const updatedMasterScenery = masterList.map((p) => {
    if (p.instanceId !== instanceId) return p;
    return {
      ...p,
      sceneOverrides: {
        ...(p.sceneOverrides || {}),
        [sceneId]: { visible: false },
      },
    };
  });

  // Append cloned object into the target scene's sceneryProps
  const updatedScenes = project.scenes.map((scene) => {
    if (scene.id !== sceneId) return scene;
    return {
      ...scene,
      sceneryProps: [...(scene.sceneryProps || []), clonedPlacement],
    };
  });

  const updatedProject: ProductionProject = {
    ...project,
    masterScenery: updatedMasterScenery,
    scenes: updatedScenes,
    updatedAt: new Date().toISOString(),
  };

  return {
    updatedProject,
    detachedPlacement: clonedPlacement,
  };
}

/**
 * Reconciles a project with a target composed placement array for `sceneId` (used on Undo/Redo,
 * group transforms, and batch commits) WITHOUT corrupting `master.sceneOverrides` for other scenes.
 */
export function reconcileProjectWithComposedScene(
  project: ProductionProject,
  sceneId: string,
  composedPlacements: StagePlacement[],
  options?: {
    objectChangeLogs?: Record<string, PlacementChangeLogEntry[]>;
  }
): ProductionProject {
  const composedMap = new Map<string, StagePlacement>();
  for (const item of composedPlacements) {
    if (item && item.instanceId) {
      composedMap.set(item.instanceId, item);
    }
  }

  const masterList = project.masterScenery || [];
  const masterIds = new Set(masterList.map((m) => m.instanceId));

  const nextMaster: StagePlacement[] = masterList.map((m) => {
    const restored = composedMap.get(m.instanceId);
    const preservedOverrides: Record<string, Partial<StagePlacement>> = {
      ...(m.sceneOverrides || {}),
    };

    if (!restored) {
      // Removed/detached in THIS scene only — keep other scenes' overrides intact
      preservedOverrides[sceneId] = {
        ...(preservedOverrides[sceneId] || {}),
        visible: false,
      };
      delete preservedOverrides[sceneId].visuallyHidden;
      return {
        ...normalizeLockFlags(m),
        isMaster: true,
        layer: 'master' as const,
        sceneOverrides: preservedOverrides,
      };
    }

    // Strip embedded sceneOverrides from snapshot before reconciling
    const { sceneOverrides: _snapshotOverrides, ...restoredFields } = restored;

    // If the item is visually hidden via eye-toggle in THIS scene, store { visible: false, visuallyHidden: true }
    // locally in sceneOverrides[sceneId] without hiding base Master in other scenes.
    const isVisuallyHidden = restoredFields.visible === false;
    if (isVisuallyHidden) {
      preservedOverrides[sceneId] = {
        ...(preservedOverrides[sceneId] || {}),
        visible: false,
        visuallyHidden: true,
      };
    } else {
      const sceneOverride = preservedOverrides[sceneId];
      if (sceneOverride && (sceneOverride.visible === false || sceneOverride.visuallyHidden)) {
        const { visible: _omitted, visuallyHidden: _vh, ...restOverride } = sceneOverride;
        if (Object.keys(restOverride).length === 0) {
          delete preservedOverrides[sceneId];
        } else {
          preservedOverrides[sceneId] = restOverride;
        }
      }
    }

    // If this master item has local non-deletion overrides for `sceneId`,
    // update `sceneOverrides[sceneId]` with changed fields instead of overwriting base master.
    const existingScenePatch = preservedOverrides[sceneId];
    if (existingScenePatch && Object.keys(existingScenePatch).length > 0) {
      const nextScenePatch: Partial<StagePlacement> = { ...existingScenePatch };
      for (const key of MASTER_OVERRIDE_CHECK_KEYS) {
        if (key === 'visible') continue;
        const restoredVal = (restoredFields as unknown as Record<string, unknown>)[key];
        const baseVal = (m as unknown as Record<string, unknown>)[key];
        if (restoredVal !== baseVal) {
          (nextScenePatch as unknown as Record<string, unknown>)[key] = restoredVal;
        } else {
          delete (nextScenePatch as unknown as Record<string, unknown>)[key];
        }
      }
      if (isVisuallyHidden) {
        nextScenePatch.visible = false;
        nextScenePatch.visuallyHidden = true;
      }
      if (Object.keys(nextScenePatch).length === 0) {
        delete preservedOverrides[sceneId];
      } else {
        preservedOverrides[sceneId] = nextScenePatch;
      }
      return {
        ...normalizeLockFlags(m),
        isMaster: true,
        layer: 'master' as const,
        sceneOverrides: preservedOverrides,
      };
    }

    return {
      ...m,
      ...normalizeLockFlags({ ...m, ...restoredFields }),
      isMaster: true,
      layer: 'master' as const,
      sceneOverrides: preservedOverrides,
    };
  });

  const nextSceneProps: StagePlacement[] = composedPlacements
    .filter((p) => !masterIds.has(p.instanceId))
    .map((p) => ({
      ...normalizeLockFlags(p),
      isMaster: false,
      layer: 'scene' as const,
      sceneOverrides: undefined,
    }));

  const nextScenes = project.scenes.map((s) => {
    if (s.id !== sceneId) return s;
    return {
      ...s,
      sceneryProps: nextSceneProps,
      ...(options?.objectChangeLogs !== undefined
        ? { objectChangeLogs: options.objectChangeLogs }
        : {}),
    };
  });

  return {
    ...project,
    masterScenery: nextMaster,
    scenes: nextScenes,
    updatedAt: new Date().toISOString(),
  };
}

const MASTER_OVERRIDE_CHECK_KEYS: Array<keyof StagePlacement> = [
  'name',
  'x',
  'y',
  'z',
  'rotation',
  'scaleX',
  'scaleY',
  'opacity',
  'zOrder',
  'visible',
  'dropShadow',
  'customColor',
  'customNotes',
  'customWidth',
  'customDepth',
  'colorLabel',
  'tag',
  'lightRadius',
  'lightBeamOffset',
  'isLocked',
];

export interface MasterOverrideStatus {
  isMaster: boolean;
  hasSceneOverride: boolean;
  overriddenKeys: string[];
}

export function getMasterOverrideStatus(
  masterScenery: StagePlacement[] | undefined,
  instanceId: string,
  sceneId: string
): MasterOverrideStatus {
  const master = (masterScenery || []).find((m) => m.instanceId === instanceId);
  if (!master) {
    return { isMaster: false, hasSceneOverride: false, overriddenKeys: [] };
  }
  const scenePatch = master.sceneOverrides?.[sceneId];
  if (!scenePatch) {
    return { isMaster: true, hasSceneOverride: false, overriddenKeys: [] };
  }
  const overriddenKeys = Object.keys(scenePatch).filter(
    (k) => k !== 'visuallyHidden' && (k !== 'visible' || scenePatch.visible === false)
  );
  return {
    isMaster: true,
    hasSceneOverride: overriddenKeys.length > 0,
    overriddenKeys,
  };
}

export function applyMasterScopedUpdate(
  project: ProductionProject,
  instanceId: string,
  sceneId: string,
  patch: Partial<StagePlacement>,
  scope: 'scene' | 'production'
): ProductionProject {
  const isTogglingLock = 'isLocked' in patch || 'lock' in patch || 'locked' in patch;
  const masterList = project.masterScenery || [];
  const nextMaster = masterList.map((m) => {
    if (m.instanceId !== instanceId) return m;
    if (scope === 'scene') {
      const prevOverrides = { ...(m.sceneOverrides || {}) };
      const prevScenePatch = { ...(prevOverrides[sceneId] || {}) };
      // Never write visible:false on local scene patch via property edit (deletion/detach handles that)
      const sanitizedPatch = { ...patch };
      if (sanitizedPatch.visible === false) {
        delete sanitizedPatch.visible;
      }
      const nextScenePatch: Partial<StagePlacement> = {
        ...prevScenePatch,
        ...sanitizedPatch,
      };
      if (isTogglingLock) {
        const lockVal = Boolean(patch.isLocked ?? patch.lock ?? patch.locked);
        nextScenePatch.isLocked = lockVal;
        nextScenePatch.lock = lockVal;
        nextScenePatch.locked = lockVal;
      }
      return {
        ...m,
        sceneOverrides: {
          ...prevOverrides,
          [sceneId]: nextScenePatch,
        },
      };
    }

    // Production-wide edit: update base master AND clear edited keys from current scene override so changes show immediately
    const merged = { ...m, ...patch, isMaster: true, layer: 'master' as const };
    const normalized = isTogglingLock ? normalizeLockFlags(merged) : merged;
    const prevOverrides = { ...(m.sceneOverrides || {}) };
    if (prevOverrides[sceneId]) {
      const cleaned = { ...prevOverrides[sceneId] };
      for (const k of Object.keys(patch)) {
        delete (cleaned as Record<string, unknown>)[k];
      }
      if (isTogglingLock) {
        delete cleaned.isLocked;
        delete cleaned.lock;
        delete cleaned.locked;
      }
      if (Object.keys(cleaned).length === 0) {
        delete prevOverrides[sceneId];
      } else {
        prevOverrides[sceneId] = cleaned;
      }
    }
    return {
      ...normalized,
      isMaster: true,
      layer: 'master' as const,
      sceneOverrides: prevOverrides,
    };
  });

  return {
    ...project,
    masterScenery: nextMaster,
    updatedAt: new Date().toISOString(),
  };
}

export function resetMasterSceneOverride(
  project: ProductionProject,
  instanceId: string,
  sceneId: string
): ProductionProject {
  const nextMaster = (project.masterScenery || []).map((m) => {
    if (m.instanceId !== instanceId) return m;
    const nextOverrides = { ...(m.sceneOverrides || {}) };
    delete nextOverrides[sceneId];
    return {
      ...m,
      sceneOverrides: nextOverrides,
    };
  });

  return {
    ...project,
    masterScenery: nextMaster,
    updatedAt: new Date().toISOString(),
  };
}

export function toggleMasterLayerMembership(
  project: ProductionProject,
  instanceId: string,
  sceneId: string,
  makeMaster: boolean
): ProductionProject {
  if (makeMaster) {
    const activeScene = project.scenes.find((s) => s.id === sceneId);
    const localProp = activeScene?.sceneryProps.find((p) => p.instanceId === instanceId);
    if (!localProp) return project;
    const masterItem: StagePlacement = {
      ...normalizeLockFlags(localProp),
      isMaster: true,
      layer: 'master' as const,
      sceneOverrides: {},
    };
    return {
      ...project,
      masterScenery: [...(project.masterScenery || []), masterItem],
      scenes: project.scenes.map((s) =>
        s.id !== sceneId
          ? s
          : { ...s, sceneryProps: s.sceneryProps.filter((p) => p.instanceId !== instanceId) }
      ),
      updatedAt: new Date().toISOString(),
    };
  }

  // Demote Master -> local scene prop (only in current scene, remove from masterScenery)
  const masterProp = (project.masterScenery || []).find((m) => m.instanceId === instanceId);
  if (!masterProp) return project;
  const override = masterProp.sceneOverrides?.[sceneId];
  const { sceneOverrides: _so, ...restMaster } = masterProp;
  const localCopy: StagePlacement = {
    ...normalizeLockFlags({ ...restMaster, ...(override || {}) }),
    isMaster: false,
    layer: 'scene' as const,
    sceneOverrides: undefined,
  };
  return {
    ...project,
    masterScenery: (project.masterScenery || []).filter((m) => m.instanceId !== instanceId),
    scenes: project.scenes.map((s) =>
      s.id !== sceneId
        ? s
        : { ...s, sceneryProps: [...s.sceneryProps, localCopy] }
    ),
    updatedAt: new Date().toISOString(),
  };
}


