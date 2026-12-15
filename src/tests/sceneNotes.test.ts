import assert from 'node:assert/strict';
import test from 'node:test';
import { StageScene } from '../types';
import {
  countFilledSceneNotes,
  extractSceneNoteDraft,
  getPrintableSceneNoteSections,
} from '../utils/sceneNotes';

function createScene(overrides: Partial<StageScene> = {}): StageScene {
  return {
    id: 'scene-1',
    pictureId: 'pic-1',
    number: 'Сцена 1',
    title: 'Пролог',
    description: '',
    durationSec: 15,
    sceneryProps: [],
    actors: [],
    ...overrides,
  };
}

test('sceneNotes: extractSceneNoteDraft initializes empty strings for missing notes and reads existing values', () => {
  const emptyScene = createScene();
  assert.deepEqual(extractSceneNoteDraft(emptyScene), {
    lightingNotes: '',
    actorNotes: '',
    directorNotes: '',
  });

  const annotatedScene = createScene({
    lightingNotes: 'Теплий контровий прожектор 60%',
    actorNotes: 'Пауза 3 секунди перед реплікою',
    directorNotes: 'Пришвидшити темп у фіналі',
  });
  assert.deepEqual(extractSceneNoteDraft(annotatedScene), {
    lightingNotes: 'Теплий контровий прожектор 60%',
    actorNotes: 'Пауза 3 секунди перед реплікою',
    directorNotes: 'Пришвидшити темп у фіналі',
  });
});

test('sceneNotes: countFilledSceneNotes ignores whitespace-only entries', () => {
  assert.equal(
    countFilledSceneNotes({
      lightingNotes: '   ',
      actorNotes: 'Вихід з правої куліси',
      directorNotes: '',
    }),
    1
  );

  assert.equal(
    countFilledSceneNotes({
      lightingNotes: 'Світло 50%',
      actorNotes: 'Крок до рампи',
      directorNotes: 'Акцент на репліці',
    }),
    3
  );
});

test('sceneNotes: getPrintableSceneNoteSections includes lighting, actor, director, and crew notes without empty blocks', () => {
  const scene = createScene({
    description: 'Зустріч біля столу',
    lightingNotes: 'Синій задник + спот на авансцену',
    actorNotes: '   ',
    directorNotes: 'Тримати паузу до затемнення',
    crewNotes: 'Закріпити гальма помосту',
  });

  const sections = getPrintableSceneNoteSections(scene);
  assert.deepEqual(
    sections.map((s) => s.key),
    ['description', 'lightingNotes', 'directorNotes', 'crewNotes']
  );
  assert.equal(sections[1].label, 'Вказівки для освітлення');
  assert.equal(sections[1].text, 'Синій задник + спот на авансцену');

  const overridden = getPrintableSceneNoteSections(scene, {
    actorNotes: 'Синхронний вихід обох акторів',
  });
  assert.equal(overridden.some((s) => s.key === 'actorNotes'), true);
});
