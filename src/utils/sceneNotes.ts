import { StageScene } from '../types';

export type EditableSceneNoteField = 'lightingNotes' | 'actorNotes' | 'directorNotes';

export interface SceneNoteDraft {
  lightingNotes: string;
  actorNotes: string;
  directorNotes: string;
}

export interface PrintableSceneNoteSection {
  key: EditableSceneNoteField | 'description' | 'crewNotes';
  label: string;
  text: string;
  accent: 'amber' | 'emerald' | 'sky' | 'slate';
}

export function extractSceneNoteDraft(scene?: Partial<StageScene> | null): SceneNoteDraft {
  return {
    lightingNotes: scene?.lightingNotes ?? '',
    actorNotes: scene?.actorNotes ?? '',
    directorNotes: scene?.directorNotes ?? '',
  };
}

export function countFilledSceneNotes(draft: SceneNoteDraft): number {
  let count = 0;
  if (draft.lightingNotes.trim().length > 0) count += 1;
  if (draft.actorNotes.trim().length > 0) count += 1;
  if (draft.directorNotes.trim().length > 0) count += 1;
  return count;
}

export function getPrintableSceneNoteSections(
  scene: Partial<StageScene>,
  draftOverride?: Partial<SceneNoteDraft>
): PrintableSceneNoteSection[] {
  const lighting = (draftOverride?.lightingNotes ?? scene.lightingNotes ?? '').trim();
  const actors = (draftOverride?.actorNotes ?? scene.actorNotes ?? '').trim();
  const director = (draftOverride?.directorNotes ?? scene.directorNotes ?? '').trim();
  const description = (scene.description ?? '').trim();
  const crew = (scene.crewNotes ?? '').trim();

  const sections: PrintableSceneNoteSection[] = [];

  if (description) {
    sections.push({
      key: 'description',
      label: 'Подія картини',
      text: description,
      accent: 'slate',
    });
  }
  if (lighting) {
    sections.push({
      key: 'lightingNotes',
      label: 'Вказівки для освітлення',
      text: lighting,
      accent: 'amber',
    });
  }
  if (actors) {
    sections.push({
      key: 'actorNotes',
      label: 'Вказівки для акторів',
      text: actors,
      accent: 'emerald',
    });
  }
  if (director) {
    sections.push({
      key: 'directorNotes',
      label: 'Загальна ремарка режисера',
      text: director,
      accent: 'sky',
    });
  }
  if (crew) {
    sections.push({
      key: 'crewNotes',
      label: 'Вказівка монтувальникам',
      text: crew,
      accent: 'slate',
    });
  }

  return sections;
}
