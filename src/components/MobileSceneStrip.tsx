/**
 * MobileSceneStrip — compact horizontal scene switcher for iPhone.
 *
 * Hybrid: thin strip by default (A/C), expands to timeline controls on demand (B).
 * Supports quick switch, numbered scenes, and optional reorder affordance.
 */

import React, { memo, useRef, useCallback } from 'react';
import { Play, Pause, ChevronUp, Plus } from 'lucide-react';
import { StageScene } from '../types';
import { triggerHaptic } from '../utils/CollisionEngine';

export interface MobileSceneStripProps {
  scenes: StageScene[];
  currentSceneId: string;
  onSelectScene: (sceneId: string) => void;
  onAddScene?: () => void;
  isPlaying?: boolean;
  onTogglePlay?: () => void;
  onExpandTimeline?: () => void;
  theme?: 'light' | 'dark';
  className?: string;
}

export const MobileSceneStrip = memo(function MobileSceneStrip({
  scenes,
  currentSceneId,
  onSelectScene,
  onAddScene,
  isPlaying = false,
  onTogglePlay,
  onExpandTimeline,
  theme = 'dark',
  className = '',
}: MobileSceneStripProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleSelect = useCallback(
    (id: string) => {
      if (id === currentSceneId) return;
      triggerHaptic(8);
      onSelectScene(id);
    },
    [currentSceneId, onSelectScene]
  );

  return (
    <div
      className={`
        flex items-center gap-1.5 h-11 px-2
        border-t border-[var(--sc-border)]
        bg-[var(--sc-surface)]/90 backdrop-blur-md
        ${className}
      `}
      role="navigation"
      aria-label="Сцени"
    >
      {onTogglePlay && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(10);
            onTogglePlay();
          }}
          className="
            flex items-center justify-center min-w-[40px] min-h-[40px] rounded-[12px]
            text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]
          "
          aria-label={isPlaying ? 'Пауза' : 'Відтворення'}
        >
          {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
        </button>
      )}

      <div
        ref={scrollRef}
        className="flex-1 flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth py-1"
        style={{ WebkitOverflowScrolling: 'touch' }}
      >
        {scenes.map((scene, index) => {
          const isActive = scene.id === currentSceneId;
          const number = scene.number ?? index + 1;
          const label = scene.name?.trim() || `Сцена ${number}`;

          return (
            <button
              key={scene.id}
              type="button"
              onClick={() => handleSelect(scene.id)}
              className={`
                shrink-0 flex items-center gap-1.5 min-h-[36px] px-3 rounded-full
                text-[12px] font-medium transition-all duration-150
                focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]
                ${
                  isActive
                    ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)] shadow-sm'
                    : 'bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
                }
              `}
              aria-current={isActive ? 'true' : undefined}
              aria-label={label}
              title={label}
            >
              <span className="tabular-nums opacity-80">{number}</span>
              <span className="max-w-[72px] truncate">{scene.name?.trim() || ''}</span>
            </button>
          );
        })}

        {onAddScene && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic(8);
              onAddScene();
            }}
            className="
              shrink-0 flex items-center justify-center min-w-[36px] min-h-[36px] rounded-full
              bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]
              focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]
            "
            aria-label="Додати сцену"
          >
            <Plus className="w-4 h-4" />
          </button>
        )}
      </div>

      {onExpandTimeline && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic(8);
            onExpandTimeline();
          }}
          className="
            flex items-center justify-center min-w-[40px] min-h-[40px] rounded-[12px]
            text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]
            focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]
          "
          aria-label="Розгорнути таймлайн"
        >
          <ChevronUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
});

export default MobileSceneStrip;
