import assert from 'node:assert/strict';
import { PictureGroup, StageScene } from '../types';
import {
  formatSceneNumber,
  renumberScenes,
  syncPicturesSceneOrder,
  createSceneWithAutoNumbering,
  duplicateSceneWithAutoNumbering,
  deleteSceneWithAutoNumbering,
  reorderScenesWithAutoNumbering,
  moveSceneByOffsetWithAutoNumbering,
} from '../utils/sceneNumbering';

function makeFixtures(): { scenes: StageScene[]; pictures: PictureGroup[] } {
  const scenes: StageScene[] = [
    {
      id: 'scene-1',
      pictureId: 'pic-1',
      number: '01',
      title: 'Пролог',
      description: '',
      durationSec: 10,
      sceneryProps: [],
      actors: [],
    },
    {
      id: 'scene-2',
      pictureId: 'pic-1',
      number: 'Сцена 2',
      title: 'Змова',
      description: '',
      durationSec: 12,
      sceneryProps: [],
      actors: [],
    },
    {
      id: 'scene-3',
      pictureId: 'pic-2',
      number: 'Сцена 3',
      title: 'Фінал',
      description: '',
      durationSec: 15,
      sceneryProps: [],
      actors: [],
    },
  ];

  const pictures: PictureGroup[] = [
    { id: 'pic-1', number: 'Картина 1', title: 'Дія 1', sceneIds: ['scene-1', 'scene-2'] },
    { id: 'pic-2', number: 'Картина 2', title: 'Дія 2', sceneIds: ['scene-3'] },
  ];

  return { scenes, pictures };
}

function runSceneNumberingTests() {
  assert.equal(formatSceneNumber(0), 'Сцена 1');
  assert.equal(formatSceneNumber(4), 'Сцена 5');

  // 1. renumberScenes normalizes numbers, updates auto titles, preserves custom titles
  const { scenes: initialScenes, pictures: initialPictures } = makeFixtures();
  const withAutoTitle: StageScene[] = [
    ...initialScenes,
    {
      id: 'scene-4',
      pictureId: 'pic-2',
      number: 'Сцена 99',
      title: 'Нова сцена 99',
      description: '',
      durationSec: 10,
      sceneryProps: [],
      actors: [],
    },
  ];

  const renumbered = renumberScenes(withAutoTitle);
  assert.deepEqual(
    renumbered.map((s) => s.number),
    ['Сцена 1', 'Сцена 2', 'Сцена 3', 'Сцена 4']
  );
  assert.equal(renumbered[0].title, 'Пролог');
  assert.equal(renumbered[3].title, 'Нова сцена 4');

  // Calling renumberScenes again when already aligned keeps references intact
  assert.equal(renumberScenes(renumbered), renumbered);

  // 2. createSceneWithAutoNumbering appends and sequentially numbers all scenes
  const created = createSceneWithAutoNumbering(initialScenes, initialPictures, {
    newSceneId: 'scene-new',
    pictureId: 'pic-2',
  });
  assert.deepEqual(
    created.scenes.map((s) => s.number),
    ['Сцена 1', 'Сцена 2', 'Сцена 3', 'Сцена 4']
  );
  assert.equal(created.createdScene.id, 'scene-new');
  assert.equal(created.createdScene.number, 'Сцена 4');
  assert.equal(created.createdScene.title, 'Нова сцена 4');
  assert.deepEqual(created.pictures[1].sceneIds, ['scene-3', 'scene-new']);

  // 3. duplicateSceneWithAutoNumbering inserts after original and shifts subsequent numbers
  const duplicated = duplicateSceneWithAutoNumbering(
    created.scenes,
    created.pictures,
    'scene-1',
    'scene-1-copy'
  );
  assert.deepEqual(
    duplicated.scenes.map((s) => s.id),
    ['scene-1', 'scene-1-copy', 'scene-2', 'scene-3', 'scene-new']
  );
  assert.deepEqual(
    duplicated.scenes.map((s) => s.number),
    ['Сцена 1', 'Сцена 2', 'Сцена 3', 'Сцена 4', 'Сцена 5']
  );
  assert.equal(duplicated.duplicatedScene?.title, 'Пролог (Копія)');
  assert.equal(duplicated.scenes[4].title, 'Нова сцена 5');
  assert.deepEqual(duplicated.pictures[0].sceneIds, ['scene-1', 'scene-1-copy', 'scene-2']);

  // 4. reorderScenesWithAutoNumbering updates numbers after drag-and-drop reorder
  const reversed = [...duplicated.scenes].reverse();
  const reordered = reorderScenesWithAutoNumbering(reversed, duplicated.pictures);
  assert.deepEqual(
    reordered.scenes.map((s) => s.id),
    ['scene-new', 'scene-3', 'scene-2', 'scene-1-copy', 'scene-1']
  );
  assert.deepEqual(
    reordered.scenes.map((s) => s.number),
    ['Сцена 1', 'Сцена 2', 'Сцена 3', 'Сцена 4', 'Сцена 5']
  );
  assert.equal(reordered.scenes[0].title, 'Нова сцена 1');
  assert.equal(reordered.scenes[1].title, 'Фінал');
  assert.deepEqual(reordered.pictures[0].sceneIds, ['scene-2', 'scene-1-copy', 'scene-1']);
  assert.deepEqual(reordered.pictures[1].sceneIds, ['scene-new', 'scene-3']);

  // 5. moveSceneByOffsetWithAutoNumbering shifts scene left/right and renumbers
  const movedLeft = moveSceneByOffsetWithAutoNumbering(
    reordered.scenes,
    reordered.pictures,
    'scene-3',
    -1
  );
  assert.equal(movedLeft.moved, true);
  assert.equal(movedLeft.scenes[0].id, 'scene-3');
  assert.equal(movedLeft.scenes[0].number, 'Сцена 1');
  assert.equal(movedLeft.scenes[1].id, 'scene-new');
  assert.equal(movedLeft.scenes[1].number, 'Сцена 2');

  // Boundary move returns moved=false without mutating order
  const blockedMove = moveSceneByOffsetWithAutoNumbering(
    movedLeft.scenes,
    movedLeft.pictures,
    'scene-3',
    -1
  );
  assert.equal(blockedMove.moved, false);

  // 6. deleteSceneWithAutoNumbering closes gaps and picks adjacent fallback
  const deleted = deleteSceneWithAutoNumbering(
    movedLeft.scenes,
    movedLeft.pictures,
    'scene-new'
  );
  assert.deepEqual(
    deleted.scenes.map((s) => s.number),
    ['Сцена 1', 'Сцена 2', 'Сцена 3', 'Сцена 4']
  );
  assert.equal(deleted.fallbackSceneId, 'scene-2');
  assert.equal(deleted.pictures[1].sceneIds.includes('scene-new'), false);

  // Cannot delete the final remaining scene
  const singleSceneList = [deleted.scenes[0]];
  const singleDelete = deleteSceneWithAutoNumbering(
    singleSceneList,
    syncPicturesSceneOrder(deleted.pictures, singleSceneList),
    singleSceneList[0].id
  );
  assert.equal(singleDelete.scenes.length, 1);

  console.log('✓ sceneNumbering tests passed');
}

runSceneNumberingTests();
