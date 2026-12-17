import React, { useState, useEffect } from 'react';
import { StageScene, SceneDifference, SceneryItem } from '../types';
import {
  ChevronRight,
  ChevronLeft,
  Sparkles,
  Clock,
  Table,
  Check,
} from 'lucide-react';
import { Badge, Button, Dialog, Tabs } from '../design-system';

interface QuickShiftModalProps {
  currentScene: StageScene;
  targetScene: StageScene;
  catalog: SceneryItem[];
  diff: SceneDifference;
  onClose: () => void;
  onOpenSchedule?: () => void;
  onCompleteShift: () => void;
  onHighlightPlacement?: (instanceId: string, type: 'added' | 'removed' | 'moved') => void;
}

type ShiftStep = 'strike' | 'move' | 'set';

export function QuickShiftModal({
  currentScene,
  targetScene,
  catalog,
  diff,
  onClose,
  onOpenSchedule,
  onCompleteShift,
  onHighlightPlacement,
}: QuickShiftModalProps) {
  const catalogMap = new Map(catalog.map((c) => [c.id, c]));

  const [completedItems, setCompletedItems] = useState<Set<string>>(new Set());
  const [activeStep, setActiveStep] = useState<ShiftStep>('strike');

  const [seconds, setSeconds] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(true);

  useEffect(() => {
    if (!isTimerRunning) return;
    const interval = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isTimerRunning]);

  const toggleItemDone = (id: string) => {
    setCompletedItems((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const totalTasks =
    diff.sceneryRemoved.length + diff.sceneryMoved.length + diff.sceneryAdded.length;
  const completedCount = completedItems.size;
  const progressPercent = totalTasks > 0 ? Math.round((completedCount / totalTasks) * 100) : 100;

  const formatTimer = (s: number) => {
    const mins = Math.floor(s / 60);
    const secs = s % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      icon={<Sparkles />}
      title="Покроковий чек-лист перестановки сцени"
      description={`Швидкий монтаж · ${currentScene.number} → ${targetScene.number}`}
      headerActions={
        <>
        {onOpenSchedule && (
          <Button variant="outline" size="sm" leftIcon={<Table />} onClick={onOpenSchedule}>
            Весь графік
          </Button>
        )}
        <div className="flex items-center gap-1.5 px-2.5 py-1 bg-[var(--sc-bg)] rounded-[6px] border border-[var(--sc-border)] font-mono text-[12px] text-[var(--sc-warning-text)]">
          <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span className="tabular-nums font-semibold">{formatTimer(seconds)}</span>
          <button
            type="button"
            onClick={() => setIsTimerRunning((v) => !v)}
            className="text-[10px] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] ml-0.5 cursor-pointer px-1 rounded"
            title={isTimerRunning ? 'Пауза' : 'Продовжити'}
            aria-label={isTimerRunning ? 'Призупинити секундомір' : 'Продовжити секундомір'}
          >
            {isTimerRunning ? '❚❚' : '▶'}
          </button>
        </div>
        </>
      }
      bodyClassName="p-0 flex flex-col"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {activeStep === 'move' && (
              <Button
                variant="outline"
                size="md"
                leftIcon={<ChevronLeft />}
                onClick={() => setActiveStep('strike')}
              >
                Назад: Винос
              </Button>
            )}
            {activeStep === 'set' && (
              <Button
                variant="outline"
                size="md"
                leftIcon={<ChevronLeft />}
                onClick={() => setActiveStep('move')}
              >
                Назад: Зсув
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {activeStep === 'strike' && (
              <Button
                variant="primary"
                size="md"
                rightIcon={<ChevronRight />}
                onClick={() => setActiveStep('move')}
              >
                Далі: Зсув
              </Button>
            )}
            {activeStep === 'move' && (
              <Button
                variant="primary"
                size="md"
                rightIcon={<ChevronRight />}
                onClick={() => setActiveStep('set')}
              >
                Далі: Внос
              </Button>
            )}
            {activeStep === 'set' && (
              <Button
                variant="primary"
                size="md"
                leftIcon={<Check />}
                onClick={() => {
                  onCompleteShift();
                  onClose();
                }}
              >
                Завершити зміну ({formatTimer(seconds)})
              </Button>
            )}
          </div>
        </div>
      }
    >
      {/* Progress bar */}
      <div className="w-full bg-[var(--sc-elevated)] h-1.5 shrink-0">
        <div
          className="bg-[var(--sc-accent-solid)] h-full transition-all duration-300 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Step Navigation Tabs */}
      <div className="px-4 pt-2 border-b border-[var(--sc-border)] bg-[var(--sc-bg)] shrink-0">
        <Tabs<ShiftStep>
          fullWidth
          aria-label="Кроки перестановки"
          value={activeStep}
          onChange={setActiveStep}
          items={[
            { id: 'strike', label: '1. Винос', badge: diff.sceneryRemoved.length },
            { id: 'move', label: '2. Зсув', badge: diff.sceneryMoved.length },
            { id: 'set', label: '3. Внос', badge: diff.sceneryAdded.length },
          ]}
        />
      </div>

      {/* Step Checklist Content */}
      <div className="p-4 flex-1 overflow-y-auto max-h-[50vh] space-y-2.5">
        {/* STEP 1: STRIKE */}
        {activeStep === 'strike' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--sc-text-muted)] pb-1">
              <span>Зняти з планшета сцени та віднести у куліси:</span>
              <span className="font-mono text-[var(--sc-danger-text)] font-semibold">
                {diff.sceneryRemoved.length} поз.
              </span>
            </div>

            {diff.sceneryRemoved.length === 0 ? (
              <div className="p-6 text-center text-[var(--sc-text-muted)] italic bg-[var(--sc-bg)] rounded-[6px] border border-[var(--sc-border)]">
                У цій переміні нічого виносити не потрібно. Можна переходити до наступного кроку.
              </div>
            ) : (
              diff.sceneryRemoved.map((item) => {
                const taskId = `rem-${item.instanceId}`;
                const isDone = completedItems.has(taskId);
                const cat = catalogMap.get(item.elementId);

                return (
                  <div
                    key={item.instanceId}
                    onClick={() => toggleItemDone(taskId)}
                    onMouseEnter={() => onHighlightPlacement?.(item.instanceId, 'removed')}
                    className={`p-3 rounded-[6px] border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isDone
                        ? 'bg-[var(--sc-danger-tint)] border-[var(--sc-danger-border)] text-[var(--sc-text-muted)] opacity-70 line-through'
                        : 'bg-[var(--sc-bg)] border-[var(--sc-border)] hover:border-[var(--sc-danger-border)] text-[var(--sc-text)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-[4px] flex items-center justify-center border shrink-0 transition-colors ${
                          isDone
                            ? 'bg-[var(--sc-danger)] border-[var(--sc-danger)] text-[var(--sc-danger-contrast)]'
                            : 'border-[var(--sc-border)] bg-[var(--sc-surface)]'
                        }`}
                      >
                        {isDone && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-[13px] truncate">
                          {item.name || cat?.name}
                        </div>
                        <div className="text-[11px] text-[var(--sc-text-muted)] font-mono">
                          Позиція: X = {item.x > 0 ? `+${item.x}` : item.x}м, Y = {item.y}м
                        </div>
                      </div>
                    </div>
                    <Badge variant="danger" size="sm" mono>
                      Винести
                    </Badge>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* STEP 2: MOVE */}
        {activeStep === 'move' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--sc-text-muted)] pb-1">
              <span>Переставити декорації на нові координати планшета:</span>
              <span className="font-mono text-[var(--sc-warning-text)] font-semibold">
                {diff.sceneryMoved.length} поз.
              </span>
            </div>

            {diff.sceneryMoved.length === 0 ? (
              <div className="p-6 text-center text-[var(--sc-text-muted)] italic bg-[var(--sc-bg)] rounded-[6px] border border-[var(--sc-border)]">
                Декорації залишаються на своїх місцях або лише змінюються на нові.
              </div>
            ) : (
              diff.sceneryMoved.map(({ from, to, distance, rotDelta }) => {
                const taskId = `mov-${from.instanceId}`;
                const isDone = completedItems.has(taskId);
                const cat = catalogMap.get(from.elementId);

                return (
                  <div
                    key={from.instanceId}
                    onClick={() => toggleItemDone(taskId)}
                    onMouseEnter={() => onHighlightPlacement?.(to.instanceId, 'moved')}
                    className={`p-3 rounded-[6px] border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isDone
                        ? 'bg-[var(--sc-warning-tint)] border-[var(--sc-warning-border)] text-[var(--sc-text-muted)] opacity-70 line-through'
                        : 'bg-[var(--sc-bg)] border-[var(--sc-border)] hover:border-[var(--sc-warning-border)] text-[var(--sc-text)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-[4px] flex items-center justify-center border shrink-0 transition-colors ${
                          isDone
                            ? 'bg-[var(--sc-warning)] border-[var(--sc-warning)] text-[var(--sc-warning-contrast)]'
                            : 'border-[var(--sc-border)] bg-[var(--sc-surface)]'
                        }`}
                      >
                        {isDone && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-[13px] truncate">
                          {to.name || from.name || cat?.name}
                        </div>
                        <div className="text-[11px] text-[var(--sc-text-muted)] font-mono">
                          Було: ({from.x}м, {from.y}м) → Стало: ({to.x}м, {to.y}м)
                          {rotDelta > 0 && ` • Поворот +${rotDelta}°`}
                        </div>
                      </div>
                    </div>
                    <Badge variant="warning" size="sm" mono>
                      {distance}м
                    </Badge>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* STEP 3: SET */}
        {activeStep === 'set' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px] text-[var(--sc-text-muted)] pb-1">
              <span>Внести з куліс та встановити на зазначені точки:</span>
              <span className="font-mono text-[var(--sc-accent-text)] font-semibold">
                {diff.sceneryAdded.length} поз.
              </span>
            </div>

            {diff.sceneryAdded.length === 0 ? (
              <div className="p-6 text-center text-[var(--sc-text-muted)] italic bg-[var(--sc-bg)] rounded-[6px] border border-[var(--sc-border)]">
                Нових декорацій у цій зміні немає.
              </div>
            ) : (
              diff.sceneryAdded.map((item) => {
                const taskId = `add-${item.instanceId}`;
                const isDone = completedItems.has(taskId);
                const cat = catalogMap.get(item.elementId);

                return (
                  <div
                    key={item.instanceId}
                    onClick={() => toggleItemDone(taskId)}
                    onMouseEnter={() => onHighlightPlacement?.(item.instanceId, 'added')}
                    className={`p-3 rounded-[6px] border transition-colors cursor-pointer flex items-center justify-between gap-3 ${
                      isDone
                        ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-text-muted)] opacity-70 line-through'
                        : 'bg-[var(--sc-bg)] border-[var(--sc-border)] hover:border-[var(--sc-accent-border)] text-[var(--sc-text)]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-5 h-5 rounded-[4px] flex items-center justify-center border shrink-0 transition-colors ${
                          isDone
                            ? 'bg-[var(--sc-accent-solid)] border-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
                            : 'border-[var(--sc-border)] bg-[var(--sc-surface)]'
                        }`}
                      >
                        {isDone && <Check className="w-3.5 h-3.5" />}
                      </span>
                      <div className="min-w-0">
                        <div className="font-semibold text-[13px] truncate">
                          {item.name || cat?.name}
                        </div>
                        <div className="text-[11px] text-[var(--sc-text-muted)] font-mono">
                          Точка установки: X = {item.x > 0 ? `+${item.x}` : item.x}м, Y = {item.y}м
                          {item.rotation ? ` • ${item.rotation}°` : ''}
                        </div>
                      </div>
                    </div>
                    <Badge variant="accent" size="sm" mono>
                      Встановити
                    </Badge>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>
    </Dialog>
  );
}
