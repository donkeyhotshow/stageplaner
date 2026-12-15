import React, { useEffect, useState } from 'react';
import { Clapperboard, Clock, FileText, Ruler, Tag } from 'lucide-react';
import {
  EasingType,
  SceneryItem,
  StageDimensions,
  StagePlacement,
  StageScene,
  TransitionPerformer,
  TransitionType,
} from '../../types';
import { InspectorSectionId } from '../../hooks/useInspectorSections';
import { NumericInput } from '../../design-system';
import { ColorTagOrganizerCard } from '../ColorTagOrganizerCard';
import { SectionAccordion } from './SectionAccordion';

export interface SceneInspectorPanelProps {
  theme: 'light' | 'dark';
  currentScene?: StageScene;
  dimensions: StageDimensions;
  allPlacements: StagePlacement[];
  catalog: SceneryItem[];
  selectedIds: string[];
  sceneTotalWeight: number;
  openSections: Record<InspectorSectionId, boolean>;
  onToggleSection: (id: InspectorSectionId) => void;
  onUpdateScene?: (sceneId: string, updated: Partial<StageScene>) => void;
  onUpdatePlacement: (instanceId: string, updated: Partial<StagePlacement>) => void;
  onUpdatePlacementBatch?: (
    updates: Record<string, Partial<StagePlacement>>,
    commitToHistory?: boolean
  ) => void;
  onSelectIds?: (ids: string[]) => void;
  onOpenResizeModal?: () => void;
  onOpenScenePassport?: () => void;
}

export function SceneInspectorPanel({
  theme,
  currentScene,
  dimensions,
  allPlacements,
  catalog,
  selectedIds,
  sceneTotalWeight,
  openSections,
  onToggleSection,
  onUpdateScene,
  onUpdatePlacement,
  onUpdatePlacementBatch,
  onSelectIds,
  onOpenResizeModal,
  onOpenScenePassport,
}: SceneInspectorPanelProps) {
  const [sceneTitleDraft, setSceneTitleDraft] = useState(currentScene?.title || '');

  useEffect(() => {
    if (currentScene) {
      setSceneTitleDraft(currentScene.title || '');
    }
  }, [currentScene?.id, currentScene?.title]);

  return (
    <div id="inspector-scene-panel" className="space-y-2.5">
      {/* Scene Identity & Weight Summary */}
      <div className="p-2.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <Clapperboard className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
            <span className="text-[11px] font-mono font-semibold text-[var(--sc-accent-text)] uppercase">
              {currentScene?.number || 'Сцена'}
            </span>
          </div>
          <span className="text-[10px] font-mono tabular-nums text-[var(--sc-text-muted)]">
            {allPlacements.length} об’єкт. · {sceneTotalWeight} кг
          </span>
        </div>

        {currentScene && (
          <input
            type="text"
            value={sceneTitleDraft}
            onChange={(e) => setSceneTitleDraft(e.target.value)}
            onBlur={() => {
              if (sceneTitleDraft.trim() && sceneTitleDraft !== currentScene.title) {
                onUpdateScene?.(currentScene.id, { title: sceneTitleDraft.trim() });
              }
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                (e.target as HTMLInputElement).blur();
              }
            }}
            placeholder="Назва картини…"
            className="w-full h-8 px-2.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[13px] font-semibold text-[var(--sc-text)] focus:outline-none focus:border-[var(--sc-accent)]"
          />
        )}

        <div className="grid grid-cols-2 gap-1.5 pt-0.5">
          {onOpenResizeModal && (
            <button
              type="button"
              onClick={onOpenResizeModal}
              className="h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Ruler className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
              <span className="font-mono tabular-nums">
                {dimensions.width}×{dimensions.depth} м
              </span>
            </button>
          )}
          {onOpenScenePassport && (
            <button
              type="button"
              onClick={onOpenScenePassport}
              className="h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
              <span>Паспорт</span>
            </button>
          )}
        </div>
      </div>

      {/* Transition & Timing Section */}
      {currentScene && onUpdateScene && (
        <SectionAccordion
          id="sceneTiming"
          title="Переміна та таймінг"
          icon={Clock}
          isOpen={openSections.sceneTiming}
          onToggle={onToggleSection}
          badge={
            <span className="text-[10px] font-mono tabular-nums text-[var(--sc-text-muted)]">
              {currentScene.durationSec} с
            </span>
          }
        >
          <div className="grid grid-cols-2 gap-2">
            <NumericInput
              label="Тривалість"
              unit="с"
              value={currentScene.durationSec || 10}
              min={1}
              max={300}
              step={1}
              precision={0}
              onChange={(val) => onUpdateScene(currentScene.id, { durationSec: val })}
            />
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Крива переходу
              </label>
              <select
                value={currentScene.easing || 'ease-in-out'}
                onChange={(e) =>
                  onUpdateScene(currentScene.id, { easing: e.target.value as EasingType })
                }
                className="w-full h-8 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[12px] text-[var(--sc-text)]"
              >
                <option value="linear">Лінійна</option>
                <option value="ease-in">Плавний старт</option>
                <option value="ease-out">Плавний фініш</option>
                <option value="ease-in-out">Плавний перехід</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Тип переміни
              </label>
              <select
                value={currentScene.transitionType || 'blackout'}
                onChange={(e) =>
                  onUpdateScene(currentScene.id, {
                    transitionType: e.target.value as TransitionType,
                  })
                }
                className="w-full h-8 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[12px] text-[var(--sc-text)]"
              >
                <option value="blackout">Затемнення</option>
                <option value="open">Чиста переміна</option>
                <option value="curtain">Під завісою</option>
                <option value="interlude">Інтермедія</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Виконавець
              </label>
              <select
                value={currentScene.transitionPerformer || 'crew'}
                onChange={(e) =>
                  onUpdateScene(currentScene.id, {
                    transitionPerformer: e.target.value as TransitionPerformer,
                  })
                }
                className="w-full h-8 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[12px] text-[var(--sc-text)]"
              >
                <option value="crew">Монтувальники</option>
                <option value="actors">Актори</option>
                <option value="combined">Спільно</option>
              </select>
            </div>
          </div>
        </SectionAccordion>
      )}

      {/* Director / Lighting / Crew Notes */}
      {currentScene && onUpdateScene && (
        <SectionAccordion
          id="sceneNotes"
          title="Ремарки служб"
          icon={FileText}
          isOpen={openSections.sceneNotes}
          onToggle={onToggleSection}
        >
          <div className="space-y-2 text-[12px]">
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Нотатки режисера
              </label>
              <textarea
                rows={2}
                value={currentScene.directorNotes || ''}
                onChange={(e) =>
                  onUpdateScene(currentScene.id, { directorNotes: e.target.value })
                }
                placeholder="Сценічна задача, акценти…"
                className="w-full px-2 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[12px] text-[var(--sc-text)] resize-y"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Світло / Акторський / Монтувальний коментар
              </label>
              <textarea
                rows={2}
                value={currentScene.lightingNotes || ''}
                onChange={(e) =>
                  onUpdateScene(currentScene.id, { lightingNotes: e.target.value })
                }
                placeholder="Світлова партитура та акценти…"
                className="w-full px-2 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[12px] text-[var(--sc-text)] resize-y"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                Нотатки монтувальників
              </label>
              <textarea
                rows={2}
                value={currentScene.crewNotes || ''}
                onChange={(e) =>
                  onUpdateScene(currentScene.id, { crewNotes: e.target.value })
                }
                placeholder="Послідовність перестановок, штанкети…"
                className="w-full px-2 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[12px] text-[var(--sc-text)] resize-y"
              />
            </div>
          </div>
        </SectionAccordion>
      )}

      {/* Scene Organizational Color & Tag Grouping */}
      <SectionAccordion
        id="sceneTags"
        title="Теги та групи картини"
        icon={Tag}
        isOpen={openSections.sceneTags}
        onToggle={onToggleSection}
      >
        <ColorTagOrganizerCard
          theme={theme}
          allPlacements={allPlacements}
          catalog={catalog}
          selectedIds={selectedIds}
          onSelectIds={(ids) => onSelectIds?.(ids)}
          onApplyBatchUpdates={(updates) => {
            if (onUpdatePlacementBatch) {
              onUpdatePlacementBatch(updates, true);
            } else {
              Object.entries(updates).forEach(([id, patch]) => onUpdatePlacement(id, patch));
            }
          }}
        />
      </SectionAccordion>
    </div>
  );
}
