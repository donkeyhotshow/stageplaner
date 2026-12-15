import React, { useState, useRef, useMemo, useEffect, memo } from 'react';
import { StageScene, SceneDifference } from '../types';
import {
  ChevronDown,
  Check,
  Plus,
  FileText,
  Lock,
  Search,
  Clapperboard,
  X,
} from 'lucide-react';
import { triggerHaptic } from '../utils/CollisionEngine';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';

interface QuickSceneSwitcherProps {
  theme?: 'light' | 'dark';
  scenes: StageScene[];
  currentSceneId: string;
  onSelectScene: (sceneId: string) => void;
  onCreateScene?: () => void;
  sceneDiff?: SceneDifference;
  className?: string;
}

export const QuickSceneSwitcher = memo(function QuickSceneSwitcher({
  scenes,
  currentSceneId,
  onSelectScene,
  onCreateScene,
  className = '',
}: QuickSceneSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const popoverRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const currentIndex = scenes.findIndex((s) => s.id === currentSceneId);
  const currentScene = scenes[currentIndex] || scenes[0];

  useEscapeLayer(
    isOpen,
    ESCAPE_PRIORITY.POPOVER,
    () => {
      setIsOpen(false);
      triggerRef.current?.focus();
    },
    'quick-scene-switcher-popover'
  );

  const filteredScenes = useMemo(() => {
    if (!searchQuery.trim()) return scenes;
    const query = searchQuery.toLowerCase();
    return scenes.filter(
      (s) =>
        s.number.toLowerCase().includes(query) ||
        s.title.toLowerCase().includes(query) ||
        (s.directorNotes && s.directorNotes.toLowerCase().includes(query))
    );
  }, [scenes, searchQuery]);

  useEffect(() => {
    if (!isOpen) return;
    const panel = popoverRef.current;
    const initial = panel?.querySelector<HTMLElement>('input') ??
      panel?.querySelector<HTMLElement>('[aria-selected="true"]') ??
      panel?.querySelector<HTMLElement>('[role="option"]');
    initial?.focus();
  }, [isOpen]);

  const moveOptionFocus = (event: React.KeyboardEvent) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
    // Home and End remain ordinary editing keys when searching.
    if (event.target instanceof HTMLInputElement && ['Home', 'End'].includes(event.key)) return;
    const options = Array.from(popoverRef.current?.querySelectorAll<HTMLElement>('[role="option"]') ?? []);
    if (!options.length) return;
    event.preventDefault();
    event.stopPropagation();
    const current = options.indexOf(document.activeElement as HTMLElement);
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? options.length - 1 :
      event.key === 'ArrowDown' ? Math.min(options.length - 1, current + 1) :
      current < 0 ? options.length - 1 : Math.max(0, current - 1);
    options[next]?.focus();
  };

  return (
    <div className={`relative inline-block ${className}`}>
      {/* Central Trigger Button */}
      <button
        ref={triggerRef}
        type="button"
        id="topbar-quick-scene-switcher-btn"
        onClick={() => {
          setIsOpen((prev) => !prev);
          triggerHaptic(10);
        }}
        className={`max-w-full min-w-0 h-9 px-3 rounded-[6px] border flex items-center gap-2 transition-colors cursor-pointer select-none active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
          isOpen
            ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-text)] border-[var(--sc-accent-border)]'
            : 'bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text)] border-[var(--sc-border)]'
        }`}
        title="Швидкий вибір картини вистави (клік)"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <span className="font-mono tabular-nums text-[12px] font-bold text-[var(--sc-accent-text)] shrink-0 whitespace-nowrap">
          {currentScene?.number || `Сцена ${currentIndex + 1}`}
        </span>

        <span className="shrink-0 hidden sm:inline text-[var(--sc-border)]" aria-hidden="true">
          ·
        </span>

        <span className="text-[13px] font-semibold truncate max-w-[130px] sm:max-w-[240px] md:max-w-[320px]">
          {currentScene?.title || 'Без назви'}
        </span>

        <ChevronDown
          className={`w-4 h-4 shrink-0 text-[var(--sc-text-muted)] transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Floating Popover Dropdown */}
      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => {
              setIsOpen(false);
              triggerRef.current?.focus();
            }}
            aria-hidden="true"
          />

          <div
            ref={popoverRef}
            className="absolute left-0 sm:left-1/2 sm:-translate-x-1/2 top-full mt-2 w-[350px] sm:w-[400px] max-w-[94vw] rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_10px_28px_rgba(0,0,0,0.22)] p-3 z-50 select-none"
            role="listbox"
            onKeyDown={moveOptionFocus}
            aria-label="Список картин вистави"
          >
            {/* Popover Header */}
            <div className="px-1.5 pt-0.5 pb-2 flex items-center justify-between border-b border-[var(--sc-border)] mb-2">
              <div className="flex items-center gap-2">
                <Clapperboard className="w-4 h-4 text-[var(--sc-accent-text)]" />
                <span className="font-semibold text-[13px]">Картини вистави · {scenes.length}</span>
              </div>
            </div>

            {/* Search filter if scenes count > 4 */}
            {scenes.length > 4 && (
              <div className="pb-2">
                <div className="flex items-center gap-2 px-3 h-9 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[var(--sc-text)] text-[12px]">
                  <Search className="w-4 h-4 text-[var(--sc-text-muted)] shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Пошук картини..."
                    className="w-full bg-transparent outline-none text-[13px] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)]"
                    autoFocus
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="w-7 h-7 rounded-[4px] flex items-center justify-center text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer"
                      aria-label="Очистити пошук"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Scrollable List of Scenes */}
            <div className="max-h-[320px] overflow-y-auto space-y-1.5 pr-0.5 no-scrollbar">
              {filteredScenes.length === 0 ? (
                <div className="py-6 text-center text-[12px] text-[var(--sc-text-muted)]">
                  Картин за запитом не знайдено
                </div>
              ) : (
                filteredScenes.map((scene) => {
                  const isSelected = scene.id === currentSceneId;
                  const propsCount = scene.sceneryProps?.length || 0;
                  const hasNotes = Boolean(
                    scene.directorNotes && scene.directorNotes.trim().length > 0
                  );

                  return (
                    <button
                      key={scene.id}
                      type="button"
                      onClick={() => {
                        onSelectScene(scene.id);
                        triggerHaptic(10);
                        setIsOpen(false);
                        triggerRef.current?.focus();
                      }}
                      className={`w-full min-h-[48px] px-3 py-2 rounded-[6px] flex items-center justify-between gap-2.5 text-left transition-colors cursor-pointer border ${
                        isSelected
                          ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-text)] font-semibold border-[var(--sc-accent-border)]'
                          : 'border-transparent hover:bg-[var(--sc-elevated)] text-[var(--sc-text)]'
                      }`}
                      role="option"
                      aria-selected={isSelected}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`font-mono text-[12px] font-bold px-2 py-1 rounded-[6px] shrink-0 ${
                            isSelected
                              ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
                              : 'bg-[var(--sc-bg)] text-[var(--sc-text-muted)] border border-[var(--sc-border)]'
                          }`}
                        >
                          {scene.number}
                        </span>

                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[13px] font-semibold truncate block">
                              {scene.title}
                            </span>
                            {scene.locked && (
                              <Lock className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
                            )}
                          </div>

                          <div className="flex items-center gap-2 text-[11px] text-[var(--sc-text-muted)] font-normal mt-0.5">
                            <span className="tabular-nums">{propsCount} декор.</span>
                            {hasNotes && (
                              <span className="flex items-center gap-1 text-[var(--sc-warning-text)] font-medium truncate max-w-[180px]">
                                <FileText className="w-3 h-3 shrink-0" />
                                <span className="truncate">{scene.directorNotes}</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-1">
                        {isSelected && (
                          <div className="w-6 h-6 rounded-full bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)] flex items-center justify-center">
                            <Check className="w-3.5 h-3.5 stroke-[3]" />
                          </div>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            {/* Bottom Add Scene Action */}
            {onCreateScene && (
              <div className="pt-2 mt-2 border-t border-[var(--sc-border)]">
                <button
                  type="button"
                  onClick={() => {
                    onCreateScene();
                    triggerHaptic(15);
                    setIsOpen(false);
                  }}
                  className="w-full min-h-[42px] px-4 py-2 rounded-[6px] flex items-center justify-center gap-2 text-[13px] font-semibold transition-colors cursor-pointer bg-[var(--sc-accent-tint)] hover:bg-[var(--sc-elevated)] text-[var(--sc-accent-text)] border border-[var(--sc-accent-border)]"
                >
                  <Plus className="w-4 h-4 stroke-[2.2]" />
                  <span>Додати нову картину</span>
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
});
