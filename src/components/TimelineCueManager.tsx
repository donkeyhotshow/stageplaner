import React, { useRef, useEffect, useState, memo } from 'react';
import {
  StageScene,
  PictureGroup,
  SceneDifference,
  SceneryItem,
  EasingType,
} from '../types';
import {
  Play,
  Pause,
  Plus,
  Landmark,
  Lock,
  Unlock,
  X,
  Check,
  MessageSquareText,
  Tag,
  MoreHorizontal,
  Copy,
  Trash2,
  ScrollText,
  ChevronLeft,
  ChevronRight,
  PanelBottomClose,
  ArrowRightLeft,
  Table,
} from 'lucide-react';
import { triggerHaptic } from '../utils/CollisionEngine';
import { getCommandTooltip } from '../utils/commandRegistry';
import { WorkspaceMode } from '../hooks/useWorkspaceLayout';
import { Button, Dialog } from '../design-system';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';

interface TimelineCueManagerProps {
  theme?: 'light' | 'dark';
  pictures?: PictureGroup[];
  scenes: StageScene[];
  currentSceneId: string;
  compareSceneId?: string | null;
  catalog?: SceneryItem[];
  sceneDiff?: SceneDifference;
  isPlaying: boolean;
  playbackProgress: number;
  easing?: EasingType;
  isMasterMode?: boolean;
  onToggleMasterMode?: () => void;
  onOpenResizeModal?: () => void;
  stageDimensions?: { width: number; depth: number };
  onChangeEasing?: (easing: EasingType) => void;
  onSelectScene: (sceneId: string) => void;
  onChangeCompareScene?: (sceneId: string | null) => void;
  onTogglePlay: () => void;
  onScrubProgress?: (progress: number) => void;
  onStepPrev?: () => void;
  onStepNext?: () => void;
  onSaveSceneSnapshot?: () => void;
  onCreateScene?: (pictureId?: string) => void;
  onDuplicateScene?: (sceneId: string) => void;
  onDeleteScene?: (sceneId: string) => void;
  onUpdateScene?: (sceneId: string, updated: Partial<StageScene>) => void;
  onHighlightDiffItem?: (instanceId: string, type: 'added' | 'removed' | 'moved') => void;
  showOnlyChanges?: boolean;
  onToggleShowOnlyChanges?: () => void;
  onOpenQuickShift?: () => void;
  onOpenScenePassport?: () => void;
  onOpenSchedule?: () => void;
  onReorderScenes?: (newScenes: StageScene[]) => void;
  onOpenDrawer?: () => void;
  workspaceMode?: WorkspaceMode;
  onToggleCollapse?: () => void;
}

export function computeTimelineEdgeScrollSpeed(
  clientX: number,
  containerLeft: number,
  containerRight: number,
  edgeThresholdPx: number = 48,
  maxSpeedPx: number = 12
): number {
  if (clientX < containerLeft + edgeThresholdPx) {
    const ratio = Math.min(1, Math.max(0, (containerLeft + edgeThresholdPx - clientX) / edgeThresholdPx));
    return -Math.ceil(ratio * maxSpeedPx);
  }
  if (clientX > containerRight - edgeThresholdPx) {
    const ratio = Math.min(1, Math.max(0, (clientX - (containerRight - edgeThresholdPx)) / edgeThresholdPx));
    return Math.ceil(ratio * maxSpeedPx);
  }
  return 0;
}

export function reorderSceneListItem<T>(items: T[], fromIdx: number, toIdx: number): T[] {
  if (fromIdx === toIdx || fromIdx < 0 || toIdx < 0 || fromIdx >= items.length || toIdx >= items.length) {
    return items;
  }
  const next = [...items];
  const [moved] = next.splice(fromIdx, 1);
  next.splice(toIdx, 0, moved);
  return next;
}

export const TimelineCueManager = memo(function TimelineCueManager({
  theme = 'light',
  scenes,
  currentSceneId,
  sceneDiff,
  isPlaying,
  playbackProgress,
  isMasterMode = false,
  onToggleMasterMode,
  onSelectScene,
  onTogglePlay,
  onScrubProgress,
  onStepPrev,
  onStepNext,
  onCreateScene,
  onDuplicateScene,
  onDeleteScene,
  onUpdateScene,
  onOpenQuickShift,
  onOpenScenePassport,
  onOpenSchedule,
  onReorderScenes,
  workspaceMode = 'stage',
  onToggleCollapse,
}: TimelineCueManagerProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const activeSceneRef = useRef<HTMLButtonElement>(null);

  const [draggedSceneIndex, setDraggedSceneIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);

  const pointerDragRef = useRef<{
    fromIdx: number;
    pointerId: number;
    pointerType: string;
    startX: number;
    startY: number;
    lastX: number;
    isActive: boolean;
    longPressTimer: ReturnType<typeof setTimeout> | null;
    suppressNextClick: boolean;
  } | null>(null);
  const autoScrollRafRef = useRef<number | null>(null);
  const onReorderScenesRef = useRef(onReorderScenes);
  onReorderScenesRef.current = onReorderScenes;
  const scenesRef = useRef(scenes);
  scenesRef.current = scenes;
  const dragOverIndexRef = useRef<number | null>(null);
  dragOverIndexRef.current = dragOverIndex;
  const suppressClickUntilRef = useRef<number>(0);

  // Scene Context Menu state
  const [sceneMenu, setSceneMenu] = useState<{
    sceneId: string;
    x: number;
    y: number;
  } | null>(null);

  // Director Notes Modal state
  const [editingNotesScene, setEditingNotesScene] = useState<StageScene | null>(null);
  const [draftNotes, setDraftNotes] = useState<string>('');

  const currentIndex = scenes.findIndex((s) => s.id === currentSceneId);

  useEffect(() => {
    if (activeSceneRef.current) {
      activeSceneRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [currentSceneId, isMasterMode]);

  useEscapeLayer(
    Boolean(sceneMenu),
    ESCAPE_PRIORITY.POPOVER,
    () => setSceneMenu(null),
    'timeline-scene-context-menu'
  );

  const handleOpenNotes = (scene: StageScene, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setEditingNotesScene(scene);
    setDraftNotes(scene.directorNotes || '');
    triggerHaptic(10);
  };

  const handleSaveNotes = () => {
    if (editingNotesScene && onUpdateScene) {
      onUpdateScene(editingNotesScene.id, { directorNotes: draftNotes.trim() });
      triggerHaptic(15);
    }
    setEditingNotesScene(null);
  };

  const handleAddTag = (tagText: string) => {
    setDraftNotes((prev) => {
      const trimmed = prev.trim();
      return trimmed ? `${trimmed}\n${tagText}` : tagText;
    });
    triggerHaptic(5);
  };

  const openSceneContextMenu = (sceneId: string, clientX: number, clientY: number) => {
    setSceneMenu({
      sceneId,
      x: clientX,
      y: clientY,
    });
    triggerHaptic(10);
  };

  useEffect(() => {
    const stopAutoScroll = () => {
      if (autoScrollRafRef.current !== null) {
        cancelAnimationFrame(autoScrollRafRef.current);
        autoScrollRafRef.current = null;
      }
    };

    const runAutoScrollStep = () => {
      const drag = pointerDragRef.current;
      const container = scrollContainerRef.current;
      if (!drag || !drag.isActive || !container) {
        autoScrollRafRef.current = null;
        return;
      }
      const rect = container.getBoundingClientRect();
      const delta = computeTimelineEdgeScrollSpeed(drag.lastX, rect.left, rect.right);
      if (delta !== 0) {
        container.scrollLeft += delta;
      }
      autoScrollRafRef.current = requestAnimationFrame(runAutoScrollStep);
    };

    const updateDropTargetAtClientX = (clientX: number) => {
      const container = scrollContainerRef.current;
      if (!container) return;
      const cardEls = Array.from(container.querySelectorAll<HTMLElement>('[data-scene-idx]'));
      let matchedIdx: number | null = null;
      for (const el of cardEls) {
        const idxAttr = el.getAttribute('data-scene-idx');
        if (idxAttr === null) continue;
        const r = el.getBoundingClientRect();
        if (clientX >= r.left && clientX <= r.right) {
          matchedIdx = Number(idxAttr);
          break;
        }
      }
      if (matchedIdx === null && cardEls.length > 0) {
        const firstRect = cardEls[0].getBoundingClientRect();
        const lastRect = cardEls[cardEls.length - 1].getBoundingClientRect();
        if (clientX < firstRect.left) matchedIdx = 0;
        else if (clientX > lastRect.right) matchedIdx = cardEls.length - 1;
      }
      if (matchedIdx !== null && matchedIdx !== dragOverIndexRef.current) {
        dragOverIndexRef.current = matchedIdx;
        setDragOverIndex(matchedIdx);
      }
    };

    const finishPointerDrag = (pointerId: number) => {
      const drag = pointerDragRef.current;
      if (!drag || drag.pointerId !== pointerId) return;
      if (drag.longPressTimer) {
        clearTimeout(drag.longPressTimer);
        drag.longPressTimer = null;
      }
      stopAutoScroll();

      if (drag.isActive && onReorderScenesRef.current) {
        const targetIdx = dragOverIndexRef.current;
        if (targetIdx !== null && targetIdx !== drag.fromIdx) {
          const reordered = reorderSceneListItem(scenesRef.current, drag.fromIdx, targetIdx);
          if (reordered !== scenesRef.current) {
            onReorderScenesRef.current(reordered);
            triggerHaptic(15);
          }
        }
      }

      if (drag.isActive) {
        suppressClickUntilRef.current = Date.now() + 180;
      }
      pointerDragRef.current = null;
      setDraggedSceneIndex(null);
      setDragOverIndex(null);
    };

    const handleWindowPointerMove = (e: PointerEvent) => {
      const drag = pointerDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      drag.lastX = e.clientX;
      const dist = Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY);

      if (!drag.isActive) {
        if (drag.pointerType === 'touch') {
          // For touch, movement before long-press means normal horizontal timeline swipe scroll
          if (dist > 8 && drag.longPressTimer) {
            clearTimeout(drag.longPressTimer);
            drag.longPressTimer = null;
            pointerDragRef.current = null;
          }
          return;
        }
        // Mouse / Apple Pencil activates immediately after 6px horizontal/diagonal drag
        if (dist < 6) return;
        drag.isActive = true;
        drag.suppressNextClick = true;
        setDraggedSceneIndex(drag.fromIdx);
        setDragOverIndex(drag.fromIdx);
        triggerHaptic(10);
        if (autoScrollRafRef.current === null) {
          autoScrollRafRef.current = requestAnimationFrame(runAutoScrollStep);
        }
      }

      if (drag.isActive) {
        if (e.cancelable) e.preventDefault();
        updateDropTargetAtClientX(e.clientX);
      }
    };

    const handleWindowPointerUp = (e: PointerEvent) => {
      finishPointerDrag(e.pointerId);
    };

    window.addEventListener('pointermove', handleWindowPointerMove, { passive: false });
    window.addEventListener('pointerup', handleWindowPointerUp);
    window.addEventListener('pointercancel', handleWindowPointerUp);
    return () => {
      stopAutoScroll();
      window.removeEventListener('pointermove', handleWindowPointerMove);
      window.removeEventListener('pointerup', handleWindowPointerUp);
      window.removeEventListener('pointercancel', handleWindowPointerUp);
    };
  }, []);

  const menuScene = sceneMenu ? scenes.find((s) => s.id === sceneMenu.sceneId) : null;

  return (
    <>
      <div
        id="landscape-timeline"
        className="h-full w-full px-2 sm:px-3.5 flex items-center justify-between gap-1.5 sm:gap-2.5 shrink-0 z-30 relative select-none transition-colors bg-[var(--sc-surface)] text-[var(--sc-text)]"
      >
        {/* 1. Left: Master Layer Button */}
        {onToggleMasterMode && (
          <div className="flex items-center shrink-0">
            <button
              type="button"
              id="timeline-btn-master-layer"
              onClick={onToggleMasterMode}
              className={`h-10 sm:h-11 px-2.5 sm:px-3.5 rounded-[6px] text-[13px] font-semibold flex items-center gap-2 transition-colors cursor-pointer border active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
                isMasterMode
                  ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] border-[var(--sc-accent-border)]'
                  : 'bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] border-[var(--sc-border)]'
              }`}
              title="Базові стаціонарні декорації (Master Layer)"
            >
              <Landmark className="w-[18px] h-[18px] shrink-0" />
              <span className="hidden md:inline">Базові</span>
            </button>
          </div>
        )}

        {/* 2. Middle: Horizontally Scrollable Scene Cards + Add */}
        <div
          ref={scrollContainerRef}
          className="flex-1 flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar py-1 justify-start min-w-0"
        >
          {scenes.map((scene, idx) => {
            const isSelected = !isMasterMode && scene.id === currentSceneId;
            const isLocked = Boolean(scene.locked);
            const hasNotes = Boolean(scene.directorNotes && scene.directorNotes.trim().length > 0);
            const isBeingDragged = draggedSceneIndex === idx;
            const isDropTarget = dragOverIndex === idx && draggedSceneIndex !== idx;

            return (
              <div
                key={scene.id}
                data-scene-idx={idx}
                onPointerDown={(e) => {
                  if (!onReorderScenes || e.button > 0) return;
                  const targetEl = e.target as HTMLElement | null;
                  if (targetEl?.closest('button[data-scene-action]')) return;
                  if (pointerDragRef.current?.longPressTimer) {
                    clearTimeout(pointerDragRef.current.longPressTimer);
                  }
                  const pointerId = e.pointerId;
                  const pointerType = e.pointerType || 'mouse';
                  const startX = e.clientX;
                  const startY = e.clientY;
                  let longPressTimer: ReturnType<typeof setTimeout> | null = null;
                  if (pointerType === 'touch') {
                    longPressTimer = setTimeout(() => {
                      const cur = pointerDragRef.current;
                      if (!cur || cur.pointerId !== pointerId) return;
                      cur.isActive = true;
                      cur.suppressNextClick = true;
                      setDraggedSceneIndex(idx);
                      setDragOverIndex(idx);
                      triggerHaptic(14);
                    }, 220);
                  }
                  pointerDragRef.current = {
                    fromIdx: idx,
                    pointerId,
                    pointerType,
                    startX,
                    startY,
                    lastX: startX,
                    isActive: false,
                    longPressTimer,
                    suppressNextClick: false,
                  };
                }}
                onContextMenu={(e) => {
                  e.preventDefault();
                  openSceneContextMenu(scene.id, e.clientX, e.clientY);
                }}
                className={`group relative flex items-center shrink-0 h-10 sm:h-11 rounded-[6px] transition-colors font-medium border ${
                  isBeingDragged
                    ? 'opacity-45 scale-95 border-dashed border-[var(--sc-accent)]'
                    : isDropTarget
                    ? 'border-[var(--sc-accent)] ring-2 ring-[var(--sc-focus-ring)]'
                    : isSelected
                    ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-text)] border-[var(--sc-accent-border)] font-semibold'
                    : 'bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text)] border-[var(--sc-border)]'
                }`}
              >
                {isDropTarget && (
                  <div className="absolute -left-1 top-1 bottom-1 w-1 bg-[var(--sc-accent)] rounded-full z-20 pointer-events-none" />
                )}

                <button
                  ref={isSelected ? activeSceneRef : null}
                  type="button"
                  onClick={() => {
                    if (draggedSceneIndex !== null || Date.now() < suppressClickUntilRef.current) {
                      return;
                    }
                    if (isMasterMode && onToggleMasterMode) onToggleMasterMode();
                    onSelectScene(scene.id);
                  }}
                  className="h-full pl-2.5 sm:pl-3 pr-2 flex items-center gap-1.5 sm:gap-2 text-left cursor-pointer outline-none max-w-[170px] sm:max-w-[220px] focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] rounded-l-[6px]"
                  title={`${scene.number || `Сцена ${idx + 1}`}: ${scene.title || 'Без назви'} (перетягніть для зміни порядку, ПКМ — меню сцени)`}
                >
                  {isLocked && (
                    <Lock
                      className={`w-3.5 h-3.5 shrink-0 ${
                        isSelected ? 'text-[var(--sc-accent-text)]' : 'text-[var(--sc-text-subtle)]'
                      }`}
                    />
                  )}
                  <span
                    className={`text-[12px] sm:text-[13px] font-mono tabular-nums font-semibold whitespace-nowrap ${
                      isSelected ? 'text-[var(--sc-accent-text)]' : 'text-[var(--sc-text)]'
                    }`}
                  >
                    {scene.number || `Сцена ${idx + 1}`}
                  </span>
                  <span className="text-[12px] sm:text-[13px] truncate text-[var(--sc-text-muted)]">
                    {scene.title || 'Без назви'}
                  </span>
                </button>

                {/* Notes trigger (when active or has notes) */}
                {(isSelected || hasNotes) && (
                  <button
                    type="button"
                    data-scene-action="notes"
                    onClick={(e) => handleOpenNotes(scene, e)}
                    className={`${hasNotes ? 'flex' : 'hidden min-[1024px]:flex'} w-11 h-11 min-[1024px]:w-8 min-[1024px]:h-8 rounded-md items-center justify-center transition-colors cursor-pointer ${
                      hasNotes
                        ? 'text-[var(--sc-warning-text)] hover:bg-[var(--sc-surface-hover)]'
                        : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-surface-hover)]'
                    }`}
                    title={hasNotes ? `Вказівки: ${scene.directorNotes}` : 'Додати вказівки режисера'}
                    aria-label="Вказівки"
                  >
                    <MessageSquareText className="w-4 h-4" />
                  </button>
                )}

                {/* Context menu trigger button (visible on active or hover) */}
                <button
                  type="button"
                  data-scene-action="menu"
                  onClick={(e) => {
                    e.stopPropagation();
                    const rect = e.currentTarget.getBoundingClientRect();
                    openSceneContextMenu(scene.id, rect.left, rect.top);
                  }}
                  className={`${isSelected ? 'flex' : 'hidden min-[1024px]:flex'} mr-1 w-11 h-11 min-[1024px]:w-8 min-[1024px]:h-8 rounded-md items-center justify-center transition-opacity cursor-pointer text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-surface-hover)] ${
                    isSelected
                      ? 'opacity-80 hover:opacity-100'
                      : 'opacity-0 group-hover:opacity-100 focus:opacity-100'
                  }`}
                  title="Дії зі сценою"
                  aria-label={`Дії зі сценою ${scene.title || scene.number}`}
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>
              </div>
            );
          })}

          {/* Add Scene Button [+] */}
          {onCreateScene && (
            <button
              type="button"
              id="timeline-btn-add-scene"
              onClick={() => {
                onCreateScene();
                triggerHaptic(12);
              }}
              className="w-10 h-10 sm:w-11 sm:h-11 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] flex items-center justify-center cursor-pointer transition-colors shrink-0 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
              title={getCommandTooltip('scene.add')}
              aria-label="Додати сцену"
            >
              <Plus className="w-5 h-5 stroke-[2.2]" />
            </button>
          )}
        </div>

        {/* 3. Right: Contextual Changeover Strip + Step Prev/Next, Play/Pause, Scrubber & Collapse */}
        <div className="flex items-center gap-2 shrink-0">
          {workspaceMode === 'changeover' && sceneDiff && (
            <div className="hidden lg:flex items-center gap-1.5 pr-1.5 mr-1 border-r border-[var(--sc-border)]">
              <span
                className="h-11 min-[1024px]:h-9 px-2.5 rounded-[6px] bg-[var(--sc-elevated)] border border-[var(--sc-border)] text-[13px] font-mono tabular-nums flex items-center gap-2 text-[var(--sc-text)]"
                title="Зміни перестановки відносно попередньої сцени: додано / пересунуто / прибрано"
              >
                <span className="text-[var(--sc-accent-text)]">+{sceneDiff.sceneryAdded.length}</span>
                <span className="text-[var(--sc-warning-text)]">↻{sceneDiff.sceneryMoved.length}</span>
                <span className="text-[var(--sc-danger-text)]">-{sceneDiff.sceneryRemoved.length}</span>
              </span>
              {onOpenQuickShift && (
                <button
                  type="button"
                  id="timeline-btn-quick-shift"
                  onClick={() => {
                    onOpenQuickShift();
                    triggerHaptic(8);
                  }}
                  className="h-11 min-[1024px]:h-9 px-3 rounded-[6px] border border-[var(--sc-accent-border)] bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] text-[13px] font-semibold flex items-center gap-1.5 cursor-pointer hover:opacity-90"
                  title="Покроковий монтаж перестановки"
                >
                  <ArrowRightLeft className="w-4 h-4" />
                  <span>Монтаж</span>
                </button>
              )}
              {onOpenSchedule && (
                <button
                  type="button"
                  id="timeline-btn-schedule"
                  onClick={() => {
                    onOpenSchedule();
                    triggerHaptic(8);
                  }}
                  className="h-11 min-[1024px]:h-9 px-3 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text)] text-[13px] font-medium flex items-center gap-1.5 cursor-pointer"
                  title="Відкрити графік перемін"
                >
                  <Table className="w-4 h-4 text-[var(--sc-text-muted)]" />
                  <span>Графік</span>
                </button>
              )}
            </div>
          )}

          {onStepPrev && (
            <button
              type="button"
              onClick={onStepPrev}
              disabled={currentIndex <= 0}
              className="hidden md:flex w-11 h-11 min-[1024px]:w-9 min-[1024px]:h-9 rounded-[6px] items-center justify-center transition-colors cursor-pointer text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
              title="Попередня сцена"
              aria-label="Попередня сцена"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            id="timeline-btn-play"
            onClick={onTogglePlay}
            className="w-10 h-10 sm:w-11 sm:h-11 rounded-[6px] bg-[var(--sc-accent-solid)] hover:opacity-90 text-white flex items-center justify-center transition-opacity active:scale-95 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] shrink-0"
            title={getCommandTooltip('scene.playPause', isPlaying ? 'Пауза' : 'Відтворити перестановку')}
            aria-label={isPlaying ? 'Пауза' : 'Відтворити'}
          >
            {isPlaying ? (
              <Pause className="w-5 h-5 fill-white text-white" />
            ) : (
              <Play className="w-5 h-5 translate-x-0.5 fill-white text-white" />
            )}
          </button>

          {onStepNext && (
            <button
              type="button"
              onClick={onStepNext}
              disabled={currentIndex >= scenes.length - 1}
              className="hidden md:flex w-11 h-11 min-[1024px]:w-9 min-[1024px]:h-9 rounded-[6px] items-center justify-center transition-colors cursor-pointer text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
              title="Наступна сцена"
              aria-label="Наступна сцена"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}

          {/* Scrubber slider track (hidden on < 640px so scene cards have space on mobile) */}
          <div
            onClick={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              const pos = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
              onScrubProgress?.(pos);
            }}
            title="Перетягніть або натисніть для перегляду перестановки"
            className="hidden sm:flex w-24 lg:w-36 h-10 relative items-center cursor-pointer group py-2"
          >
            <div className="w-full h-2 rounded-[4px] relative overflow-hidden bg-[var(--sc-border)]">
              <div
                className="h-full rounded-[4px] bg-[var(--sc-accent)] transition-all duration-100"
                style={{ width: `${Math.round((playbackProgress || 0) * 100)}%` }}
              />
            </div>
            <div
              className="w-3.5 h-3.5 rounded-full shadow-sm bg-[var(--sc-accent-solid)] ring-2 ring-[var(--sc-surface)] absolute -translate-x-1/2 group-hover:scale-125 transition-transform pointer-events-none"
              style={{ left: `${Math.round((playbackProgress || 0) * 100)}%` }}
            />
          </div>

          {/* Cue Readout */}
          <span className="text-[13px] font-mono tabular-nums font-semibold shrink-0 hidden sm:inline whitespace-nowrap px-1.5 text-[var(--sc-text-muted)]">
            {currentIndex >= 0 ? `${currentIndex + 1}/${scenes.length}` : `0/${scenes.length}`}
          </span>

          {/* Collapse Timeline Strip Button */}
          {onToggleCollapse && (
            <button
              type="button"
              id="timeline-btn-collapse"
              onClick={() => {
                triggerHaptic(6);
                onToggleCollapse();
              }}
              className="hidden md:flex w-10 h-10 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
              title={getCommandTooltip('workspace.toggleTimeline', 'Згорнути стрічку сцен')}
              aria-label="Згорнути стрічку сцен"
            >
              <PanelBottomClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* SCENE CONTEXT MENU */}
      {sceneMenu && menuScene && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setSceneMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setSceneMenu(null);
            }}
            aria-hidden="true"
          />
          <div
            id="timeline-scene-context-menu"
            role="menu"
            style={{
              left: Math.min(
                typeof window !== 'undefined' ? window.innerWidth - 228 : 400,
                Math.max(12, sceneMenu.x)
              ),
              top: Math.max(12, sceneMenu.y - 290),
            }}
            className="fixed z-50 w-56 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-1.5 text-xs space-y-0.5 select-none"
          >
            <div className="px-2.5 py-1.5 mb-1 border-b border-[var(--sc-border)] text-[11px] font-semibold truncate text-[var(--sc-text-muted)]">
              {menuScene.number} · {menuScene.title}
            </div>

            {onUpdateScene && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  const nextLock = !menuScene.locked;
                  onUpdateScene(menuScene.id, { locked: nextLock });
                  setSceneMenu(null);
                  triggerHaptic(10);
                }}
                className="w-full h-11 min-[1024px]:h-9 px-2.5 rounded-[6px] flex items-center gap-2.5 cursor-pointer transition-colors hover:bg-[var(--sc-elevated)]"
              >
                {menuScene.locked ? (
                  <Unlock className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />
                ) : (
                  <Lock className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
                )}
                <span className="font-medium">
                  {menuScene.locked ? 'Розблокувати сцену' : 'Заблокувати сцену'}
                </span>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                const target = menuScene;
                setSceneMenu(null);
                handleOpenNotes(target);
              }}
              className="w-full h-11 min-[1024px]:h-9 px-2.5 rounded-[6px] flex items-center gap-2.5 cursor-pointer transition-colors hover:bg-[var(--sc-elevated)]"
            >
              <MessageSquareText className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0" />
              <span className="font-medium">Вказівки режисера…</span>
            </button>

            {onDuplicateScene && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onDuplicateScene(menuScene.id);
                  setSceneMenu(null);
                  triggerHaptic(12);
                }}
                className="w-full h-11 min-[1024px]:h-9 px-2.5 rounded-[6px] flex items-center gap-2.5 cursor-pointer transition-colors hover:bg-[var(--sc-elevated)]"
              >
                <Copy className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
                <span className="font-medium">Дублювати сцену</span>
              </button>
            )}

            {onReorderScenes && scenes.length > 1 && (() => {
              const menuIdx = scenes.findIndex((s) => s.id === menuScene.id);
              const canMoveLeft = menuIdx > 0;
              const canMoveRight = menuIdx >= 0 && menuIdx < scenes.length - 1;
              return (
                <div className="flex items-center gap-1 pt-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!canMoveLeft}
                    onClick={() => {
                      if (!canMoveLeft) return;
                      const reordered = reorderSceneListItem(scenes, menuIdx, menuIdx - 1);
                      onReorderScenes(reordered);
                      setSceneMenu(null);
                      triggerHaptic(10);
                    }}
                    className="flex-1 h-8 px-2 rounded-[6px] flex items-center justify-center gap-1 cursor-pointer transition-colors hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed"
                    title="Пересунути сцену лівіше в таймлайні"
                  >
                    <ChevronLeft className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-medium">Лівіше</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={!canMoveRight}
                    onClick={() => {
                      if (!canMoveRight) return;
                      const reordered = reorderSceneListItem(scenes, menuIdx, menuIdx + 1);
                      onReorderScenes(reordered);
                      setSceneMenu(null);
                      triggerHaptic(10);
                    }}
                    className="flex-1 h-8 px-2 rounded-[6px] flex items-center justify-center gap-1 cursor-pointer transition-colors hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed"
                    title="Пересунути сцену правіше в таймлайні"
                  >
                    <span className="font-medium">Правіше</span>
                    <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
              );
            })()}

            {onOpenScenePassport && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  onSelectScene(menuScene.id);
                  setSceneMenu(null);
                  onOpenScenePassport();
                  triggerHaptic(10);
                }}
                className="w-full h-11 min-[1024px]:h-9 px-2.5 rounded-[6px] flex items-center gap-2.5 cursor-pointer transition-colors hover:bg-[var(--sc-elevated)]"
              >
                <ScrollText className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
                <span className="font-medium">Паспорт сцени…</span>
              </button>
            )}

            {onDeleteScene && (
              <>
                <div className="h-px my-1 bg-[var(--sc-border)]" />
                <button
                  type="button"
                  role="menuitem"
                  disabled={scenes.length <= 1}
                  onClick={() => {
                    onDeleteScene(menuScene.id);
                    setSceneMenu(null);
                    triggerHaptic(15);
                  }}
                  className="w-full h-11 min-[1024px]:h-9 px-2.5 rounded-[6px] flex items-center gap-2.5 cursor-pointer transition-colors disabled:opacity-40 disabled:cursor-not-allowed text-[var(--sc-danger-text)] hover:bg-[var(--sc-danger-tint)]"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-medium">Видалити сцену</span>
                </button>
              </>
            )}
          </div>
        </>
      )}

      {/* 4. MODAL: Director Notes & Cues Editor for Scene */}
      <Dialog
        open={Boolean(editingNotesScene)}
        onClose={() => setEditingNotesScene(null)}
        size="md"
        icon={<MessageSquareText />}
        title="Вказівки режисера"
        description={
          editingNotesScene ? `${editingNotesScene.number} · ${editingNotesScene.title}` : undefined
        }
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setEditingNotesScene(null)}>
              Скасувати
            </Button>
            <Button
              variant="primary"
              size="md"
              leftIcon={<Check />}
              onClick={handleSaveNotes}
            >
              Зберегти вказівки
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {/* Quick remark tags */}
          <div className="space-y-1.5">
            <span className="text-[11px] font-medium flex items-center gap-1 text-[var(--sc-text-muted)]">
              <Tag className="w-3 h-3" />
              Швидкі ремарки:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {[
                '[Затемнення]',
                '[Швидка перестановка]',
                '[Винос реквізиту]',
                '[Світловий акцент]',
                '[Ліва куліса]',
                '[Пауза 3 с]',
              ].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleAddTag(tag)}
                  className="px-2.5 py-1 rounded-[6px] text-[11px] font-medium transition-colors cursor-pointer active:scale-95 border bg-[var(--sc-bg)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] border-[var(--sc-border)]"
                >
                  {tag}
                </button>
              ))}
            </div>
          </div>

          {/* Textarea */}
          <div className="space-y-1">
            <textarea
              value={draftNotes}
              onChange={(e) => setDraftNotes(e.target.value)}
              placeholder="Введіть вказівки для освітлення, монтувальної служби або акторів..."
              rows={4}
              className="w-full p-3 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[13px] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] focus:border-[var(--sc-accent)] focus:bg-[var(--sc-surface)] outline-none transition-colors resize-none"
              autoFocus
            />
            <div className="flex justify-between items-center text-[11px] px-0.5 text-[var(--sc-text-muted)]">
              <span>Зберігається у паспорті сцени та райдері</span>
              <span className="font-mono tabular-nums">{draftNotes.length} симв.</span>
            </div>
          </div>
        </div>
      </Dialog>
    </>
  );
});
