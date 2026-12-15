import { PictureGroup, StagePlacement, StageScene } from '../types';

const DEFAULT_AUTO_SCENE_TITLE_RE = /^Нова сцена \d+$/;

export function formatSceneNumber(index: number): string {
  return `Сцена ${index + 1}`;
}

/**
 * Re-computes sequential scene numbers (`Сцена 1`, `Сцена 2`, ...) according to
 * their exact position in the project's scenes array.
 * Keeps auto-generated default titles (`Нова сцена N`) aligned while preserving
 * any custom user-defined scene titles.
 */
export function renumberScenes(scenes: StageScene[]): StageScene[] {
  let changed = false;
  const next = scenes.map((scene, idx) => {
    const expectedNumber = formatSceneNumber(idx);
    const hasDefaultTitle =
      typeof scene.title === 'string' && DEFAULT_AUTO_SCENE_TITLE_RE.test(scene.title.trim());
    const expectedTitle = hasDefaultTitle ? `Нова сцена ${idx + 1}` : scene.title;

    if (scene.number === expectedNumber && scene.title === expectedTitle) {
      return scene;
    }

    changed = true;
    return {
      ...scene,
      number: expectedNumber,
      title: expectedTitle,
    };
  });

  return changed ? next : scenes;
}

/**
 * Synchronizes each PictureGroup's `sceneIds` with the current sequential order of `scenes`.
 */
export function syncPicturesSceneOrder(
  pictures: PictureGroup[],
  scenes: StageScene[]
): PictureGroup[] {
  if (!Array.isArray(pictures) || pictures.length === 0) {
    return pictures;
  }

  const idsByPicture = new Map<string, string[]>();
  for (const pic of pictures) {
    idsByPicture.set(pic.id, []);
  }

  const fallbackPicId = pictures[0]?.id;
  for (const scene of scenes) {
    const targetPicId =
      scene.pictureId && idsByPicture.has(scene.pictureId)
        ? scene.pictureId
        : fallbackPicId;
    if (targetPicId) {
      idsByPicture.get(targetPicId)!.push(scene.id);
    }
  }

  return pictures.map((pic) => {
    const nextIds = idsByPicture.get(pic.id) || [];
    const isUnchanged =
      pic.sceneIds.length === nextIds.length &&
      pic.sceneIds.every((id, idx) => id === nextIds[idx]);
    return isUnchanged ? pic : { ...pic, sceneIds: nextIds };
  });
}

export interface CreateSceneOptions {
  newSceneId: string;
  pictureId?: string;
  inheritedSceneryProps?: StagePlacement[];
  insertAfterSceneId?: string;
}

/**
 * Creates a new scene, inserts it (after `insertAfterSceneId` or at the end),
 * auto-numbers all scenes sequentially, and syncs `pictures[].sceneIds`.
 */
export function createSceneWithAutoNumbering(
  scenes: StageScene[],
  pictures: PictureGroup[],
  options: CreateSceneOptions
): { scenes: StageScene[]; pictures: PictureGroup[]; createdScene: StageScene } {
  const targetPicId = options.pictureId || pictures[0]?.id || 'pic-1';
  const insertAfterIdx = options.insertAfterSceneId
    ? scenes.findIndex((s) => s.id === options.insertAfterSceneId)
    : -1;
  const insertIdx = insertAfterIdx >= 0 ? insertAfterIdx + 1 : scenes.length;
  const initialSeq = insertIdx + 1;

  const draftScene: StageScene = {
    id: options.newSceneId,
    pictureId: targetPicId,
    number: formatSceneNumber(insertIdx),
    title: `Нова сцена ${initialSeq}`,
    description: 'Сцена наслідує попереднє розташування декорацій',
    durationSec: 10,
    sceneryProps: options.inheritedSceneryProps
      ? JSON.parse(JSON.stringify(options.inheritedSceneryProps))
      : [],
    actors: [],
  };

  const nextRaw = [...scenes];
  nextRaw.splice(insertIdx, 0, draftScene);

  const renumbered = renumberScenes(nextRaw);
  const createdScene = renumbered[insertIdx] || draftScene;
  const nextPictures = syncPicturesSceneOrder(pictures, renumbered);

  return {
    scenes: renumbered,
    pictures: nextPictures,
    createdScene,
  };
}

/**
 * Duplicates a scene right after the original, auto-numbers all scenes sequentially,
 * and syncs `pictures[].sceneIds`.
 */
export function duplicateSceneWithAutoNumbering(
  scenes: StageScene[],
  pictures: PictureGroup[],
  sourceSceneId: string,
  newSceneId: string
): { scenes: StageScene[]; pictures: PictureGroup[]; duplicatedScene: StageScene | null } {
  const idx = scenes.findIndex((s) => s.id === sourceSceneId);
  if (idx < 0) {
    return { scenes, pictures, duplicatedScene: null };
  }

  const original = scenes[idx];
  const baseTitle = original.title || original.number || `Сцена ${idx + 1}`;
  const cloned: StageScene = {
    ...JSON.parse(JSON.stringify(original)),
    id: newSceneId,
    title: `${baseTitle} (Копія)`,
  };

  const nextRaw = [...scenes];
  nextRaw.splice(idx + 1, 0, cloned);

  const renumbered = renumberScenes(nextRaw);
  const duplicatedScene = renumbered[idx + 1] || cloned;
  const nextPictures = syncPicturesSceneOrder(pictures, renumbered);

  return {
    scenes: renumbered,
    pictures: nextPictures,
    duplicatedScene,
  };
}

/**
 * Deletes a scene (preserving at least 1 scene), auto-numbers remaining scenes sequentially,
 * and syncs `pictures[].sceneIds`.
 */
export function deleteSceneWithAutoNumbering(
  scenes: StageScene[],
  pictures: PictureGroup[],
  sceneId: string
): { scenes: StageScene[]; pictures: PictureGroup[]; fallbackSceneId: string | null } {
  if (scenes.length <= 1) {
    return {
      scenes,
      pictures,
      fallbackSceneId: scenes[0]?.id || null,
    };
  }

  const idx = scenes.findIndex((s) => s.id === sceneId);
  if (idx < 0) {
    return {
      scenes,
      pictures,
      fallbackSceneId: scenes[0]?.id || null,
    };
  }

  const filtered = scenes.filter((s) => s.id !== sceneId);
  const renumbered = renumberScenes(filtered);
  const nextPictures = syncPicturesSceneOrder(pictures, renumbered);
  const nextActiveIdx = Math.min(idx, renumbered.length - 1);

  return {
    scenes: renumbered,
    pictures: nextPictures,
    fallbackSceneId: renumbered[nextActiveIdx]?.id || null,
  };
}

/**
 * Applies a reordered scenes array (e.g., from timeline drag-and-drop),
 * auto-numbers all scenes sequentially, and syncs `pictures[].sceneIds`.
 */
export function reorderScenesWithAutoNumbering(
  reorderedScenes: StageScene[],
  pictures: PictureGroup[]
): { scenes: StageScene[]; pictures: PictureGroup[] } {
  const renumbered = renumberScenes(reorderedScenes);
  const nextPictures = syncPicturesSceneOrder(pictures, renumbered);
  return {
    scenes: renumbered,
    pictures: nextPictures,
  };
}

/**
 * Shifts a scene by `delta` (-1 left / +1 right) in the timeline and renumbers sequentially.
 */
export function moveSceneByOffsetWithAutoNumbering(
  scenes: StageScene[],
  pictures: PictureGroup[],
  sceneId: string,
  delta: -1 | 1
): { scenes: StageScene[]; pictures: PictureGroup[]; moved: boolean } {
  const idx = scenes.findIndex((s) => s.id === sceneId);
  const targetIdx = idx + delta;
  if (idx < 0 || targetIdx < 0 || targetIdx >= scenes.length) {
    return { scenes, pictures, moved: false };
  }

  const next = [...scenes];
  const [item] = next.splice(idx, 1);
  next.splice(targetIdx, 0, item);

  const reordered = reorderScenesWithAutoNumbering(next, pictures);
  return {
    ...reordered,
    moved: true,
  };
}
