import React from 'react';
import { ChevronUp, Pause, Play, Plus } from 'lucide-react';
import { StageScene } from '../types';
import { triggerHaptic } from '../utils/CollisionEngine';

interface MobileSceneStripProps {
  scenes: StageScene[];
  currentSceneId: string;
  onSelectScene: (sceneId: string) => void;
  onAddScene?: () => void;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  onExpandTimeline?: () => void;
  theme?: 'light' | 'dark';
}

export function MobileSceneStrip({
  scenes,
  currentSceneId,
  onSelectScene,
  onAddScene,
  isPlaying = false,
  onTogglePlay,
  onExpandTimeline,
  theme = 'light',
}: MobileSceneStripProps) {
  return (
    <div
      className="fixed bottom-[calc(76px+env(safe-area-inset-bottom,0px))] left-2 right-2 z-40 flex h-14 items-center gap-1.5 rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface)]/95 p-1.5 text-[var(--sc-text)] shadow-lg backdrop-blur-xl min-[1024px]:hidden"
      data-theme={theme}
      aria-label="Картини вистави"
    >
      <button
        type="button"
        onClick={() => {
          triggerHaptic(8);
          onTogglePlay?.();
        }}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--sc-elevated)] text-[var(--sc-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
        aria-label={isPlaying ? 'Пауза' : 'Відтворити'}
      >
        {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
      </button>

      <div className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto no-scrollbar">
        {scenes.map((scene) => {
          const isCurrent = scene.id === currentSceneId;
          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => {
                if (!isCurrent) {
                  triggerHaptic(8);
                  onSelectScene(scene.id);
                }
              }}
              className={`h-11 min-w-11 shrink-0 rounded-xl px-2 font-mono text-[13px] font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
                isCurrent
                  ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
                  : 'bg-[var(--sc-elevated)] text-[var(--sc-text-muted)]'
              }`}
              aria-current={isCurrent ? 'step' : undefined}
              aria-label={`${scene.number}: ${scene.title}`}
            >
              {scene.number}
            </button>
          );
        })}
      </div>

      {onAddScene && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onAddScene();
          }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--sc-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
          aria-label="Додати картину"
        >
          <Plus className="h-4 w-4" />
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          triggerHaptic(8);
          onExpandTimeline?.();
        }}
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[var(--sc-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
        aria-label="Розгорнути стрічку сцен"
      >
        <ChevronUp className="h-5 w-5" />
      </button>
    </div>
  );
}
