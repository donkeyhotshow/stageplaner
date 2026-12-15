/**
 * StageCraft Pro — Project Sync Status Badge Test Suite
 * Validates unsaved / saving / synced state derivation, divergence detection,
 * and UI badge copy/metadata formatting.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { StagePlacement } from '../types';
import {
  deriveProjectSyncStatus,
  getSyncStatusMeta,
  havePlacementsDiverged,
} from '../utils/syncStatus';

const makePlacement = (overrides: Partial<StagePlacement> = {}): StagePlacement => ({
  instanceId: 'inst-1',
  elementId: 'sc-table',
  x: 0,
  y: 2,
  rotation: 0,
  scaleX: 1,
  scaleY: 1,
  z: 0,
  opacity: 1,
  visible: true,
  zOrder: 1,
  ...overrides,
});

test('Sync Status: returns synced when no pending save, no storage write, and no uncommitted edits', () => {
  const status = deriveProjectSyncStatus({
    isSavingToStorage: false,
    hasPendingSave: false,
    hasUncommittedStageEdits: false,
    hasSaveError: false,
  });
  assert.equal(status, 'synced');
  const meta = getSyncStatusMeta(status, '19:30:00');
  assert.equal(meta.label, 'Синхронізовано');
  assert.ok(meta.tooltip.includes('19:30:00'));
});

test('Sync Status: returns saving when actively writing to localStorage (takes priority over unsaved)', () => {
  const status = deriveProjectSyncStatus({
    isSavingToStorage: true,
    hasPendingSave: true,
    hasUncommittedStageEdits: false,
  });
  assert.equal(status, 'saving');
  const meta = getSyncStatusMeta(status);
  assert.equal(meta.label, 'Збереження...');
});

test('Sync Status: returns unsaved for uncommitted stage edits, pending debounce, or storage error', () => {
  assert.equal(
    deriveProjectSyncStatus({
      isSavingToStorage: false,
      hasPendingSave: false,
      hasUncommittedStageEdits: true,
    }),
    'unsaved'
  );
  assert.equal(
    deriveProjectSyncStatus({
      isSavingToStorage: false,
      hasPendingSave: true,
      hasUncommittedStageEdits: false,
    }),
    'unsaved'
  );
  assert.equal(
    deriveProjectSyncStatus({
      isSavingToStorage: false,
      hasPendingSave: false,
      hasUncommittedStageEdits: false,
      hasSaveError: true,
    }),
    'unsaved'
  );

  const meta = getSyncStatusMeta('unsaved');
  assert.equal(meta.label, 'Є зміни');
});

test('Sync Status: havePlacementsDiverged detects active drag/edit deltas accurately', () => {
  const persisted = [makePlacement({ instanceId: 'p1', x: 1.0, y: 2.0 })];
  const identical = [makePlacement({ instanceId: 'p1', x: 1.0, y: 2.0 })];
  const movedDuringDrag = [makePlacement({ instanceId: 'p1', x: 1.5, y: 2.0 })];
  const shadowToggled = [makePlacement({ instanceId: 'p1', x: 1.0, y: 2.0, dropShadow: false })];

  assert.equal(havePlacementsDiverged(identical, persisted), false);
  assert.equal(havePlacementsDiverged(movedDuringDrag, persisted), true);
  assert.equal(havePlacementsDiverged(shadowToggled, persisted), true);
  assert.equal(havePlacementsDiverged([], persisted), true);
});
