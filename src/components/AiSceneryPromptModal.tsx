import React, { useState } from 'react';
import { SceneryItem } from '../types';
import {
  Sparkles,
  Loader2,
  Check,
  Wand2,
  Lightbulb,
} from 'lucide-react';
import { triggerHaptic } from '../utils/CollisionEngine';
import { Badge, Button, Dialog } from '../design-system';

interface AiSceneryPromptModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSceneryGenerated: (item: SceneryItem, dropOnStage?: boolean) => void;
}

const INSPIRATION_CHIPS = [
  'Великий дубовий стіл 2.2 × 1 м',
  'Поміст 3 × 2 м висотою 0.8 м для хору',
  'Стілець на помості висотою 0.8 м',
  'Червона оксамитова куліса 4 × 1 м',
  "Тяжкий кам'яний трон",
  'Королівський трон із багряним оксамитом та золотом',
  'Ковані металеві сходи на станок 0.8м',
];

export function AiSceneryPromptModal({
  isOpen,
  onClose,
  onSceneryGenerated,
}: AiSceneryPromptModalProps) {
  const [prompt, setPrompt] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [generatedItems, setGeneratedItems] = useState<SceneryItem[]>([]);

  const handleGenerate = async (textToUse?: string) => {
    const finalPrompt = textToUse || prompt;
    if (!finalPrompt.trim()) {
      setError('Введіть назву або опис декорації.');
      return;
    }

    if (finalPrompt.trim().length < 2) {
      setError('Запит занадто короткий. Опишіть обʼєкт детальніше.');
      return;
    }

    setIsLoading(true);
    setError(null);
    setGeneratedItems([]);

    try {
      const response = await fetch('/api/generate-scenery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: finalPrompt.trim() }),
      });

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        throw new Error(errData.error || `Помилка сервера: ${response.status}`);
      }

      const data = await response.json();
      if (Array.isArray(data.items) && data.items.length > 0) {
        setGeneratedItems(data.items);
        triggerHaptic(15);
      } else {
        throw new Error('ШІ не зміг створити декорацію за цим запитом. Спробуйте уточнити деталі.');
      }
    } catch (err: unknown) {
      console.error('AI Generation error:', err);
      const message = err instanceof Error ? err.message : 'Не вдалося згенерувати декорацію.';
      setError(message);
      triggerHaptic([30, 50, 30]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAcceptItem = (item: SceneryItem, dropOnStage: boolean) => {
    onSceneryGenerated(item, dropOnStage);
    triggerHaptic(10);
    onClose();
  };

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      size="md"
      className="max-w-lg"
      icon={<Sparkles />}
      title={
        <span className="flex items-center gap-2 flex-wrap">
          <span>ШІ-Генератор декорацій</span>
          <Badge variant="accent" size="sm" mono>
            AI Studio
          </Badge>
        </span>
      }
      description="Створення елементів сценографії за текстовим описом"
      footer={
        <div className="w-full flex items-center justify-between gap-3">
          <span className="text-[11px] text-[var(--sc-text-muted)] font-mono">
            Ctrl+Enter для генерації
          </span>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="md" onClick={onClose}>
              Закрити
            </Button>
            <Button
              variant="primary"
              size="md"
              onClick={() => handleGenerate()}
              disabled={isLoading || !prompt.trim()}
              leftIcon={isLoading ? <Loader2 className="animate-spin" /> : <Sparkles />}
            >
              {isLoading ? 'Генеруємо…' : 'Згенерувати'}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Prompt input */}
        <div className="space-y-1.5">
          <label
            htmlFor="ai-prompt-input"
            className="text-[12px] font-semibold text-[var(--sc-text)] flex items-center gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
            <span>Опишіть бажану декорацію, меблі чи поміст</span>
          </label>
          <textarea
            id="ai-prompt-input"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                handleGenerate();
              }
            }}
            placeholder="Наприклад: Масивний дубовий стіл для трапези 2.2х1.2м з темного дерева або кам'яний поміст-станок 0.8м для акторів..."
            className="w-full bg-[var(--sc-bg)] border border-[var(--sc-border)] focus:border-[var(--sc-accent)] rounded-[6px] p-3 text-[13px] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] focus:outline-none transition-colors resize-none"
          />
        </div>

        {/* Quick inspiration chips */}
        <div className="space-y-1.5">
          <div className="flex items-center gap-1.5 text-[11px] text-[var(--sc-text-muted)] font-medium">
            <Lightbulb className="w-3.5 h-3.5 text-[var(--sc-warning-text)]" />
            <span>Швидкі ідеї (клік для вставки та генерації):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {INSPIRATION_CHIPS.map((chip, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setPrompt(chip);
                  handleGenerate(chip);
                }}
                className="px-2.5 py-1 rounded-[6px] bg-[var(--sc-bg)] hover:bg-[var(--sc-accent-tint)] text-[var(--sc-text-muted)] hover:text-[var(--sc-accent-text)] border border-[var(--sc-border)] hover:border-[var(--sc-accent-border)] text-[11px] transition-colors cursor-pointer text-left"
              >
                {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Error notice */}
        {error && (
          <div
            role="alert"
            className="p-2.5 rounded-[6px] bg-[var(--sc-danger-tint)] border border-[var(--sc-danger-border)] text-[var(--sc-danger-text)] text-[12px]"
          >
            {error}
          </div>
        )}

        {/* Loading indicator */}
        {isLoading && (
          <div className="p-6 rounded-[6px] bg-[var(--sc-bg)] border border-[var(--sc-accent-border)] flex flex-col items-center justify-center gap-2 text-center">
            <Loader2 className="w-6 h-6 text-[var(--sc-accent-text)] animate-spin" />
            <div className="text-[13px] font-semibold text-[var(--sc-text)]">
              Генеруємо точні сценічні параметри декорації…
            </div>
            <div className="text-[11px] text-[var(--sc-text-muted)]">
              Розрахунок пропорцій, ваги, габаритів та кольору за сценографічними стандартами
            </div>
          </div>
        )}

        {/* Generated items list */}
        {generatedItems.length > 0 && !isLoading && (
          <div className="space-y-2.5 pt-2 border-t border-[var(--sc-border)]">
            <span className="text-[12px] font-semibold text-[var(--sc-accent-text)] flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              <span>Згенеровано елементів ({generatedItems.length}):</span>
            </span>

            <div className="space-y-2.5">
              {generatedItems.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-[6px] bg-[var(--sc-bg)] border border-[var(--sc-accent-border)] space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-4 h-4 rounded-full border border-[var(--sc-border)] shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <div className="min-w-0">
                        <span className="font-semibold text-[13px] text-[var(--sc-text)] block truncate">
                          {item.name}
                        </span>
                        <span className="text-[10px] text-[var(--sc-text-muted)] uppercase font-mono">
                          {item.category === 'furniture' && 'Меблі'}
                          {item.category === 'structure' && 'Сценічна конструкція / Поміст'}
                          {item.category === 'textile' && 'Текстиль / Завіса'}
                          {item.category === 'scenery' && 'Декорація'}
                          {item.category === 'lighting' && 'Світло'}
                        </span>
                      </div>
                    </div>

                    <Badge variant="accent" size="sm" mono>
                      {item.width}м × {item.depth}м × {item.height}м
                    </Badge>
                  </div>

                  {/* Specs Metadata */}
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[var(--sc-text-muted)]">
                    {item.material && (
                      <>
                        <span>
                          Матеріал:{' '}
                          <span className="text-[var(--sc-text)] capitalize font-medium">
                            {item.material}
                          </span>
                        </span>
                        <span aria-hidden="true">·</span>
                      </>
                    )}
                    <span>
                      Вага:{' '}
                      <span className="text-[var(--sc-text)] font-mono tabular-nums font-medium">
                        {item.weight} кг
                      </span>
                    </span>
                    {item.isPlatform && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--sc-accent-text)] font-medium">
                          Поміст (h: +{item.platformHeight || item.height}м)
                        </span>
                      </>
                    )}
                    {item.zElevation !== undefined && item.zElevation > 0 && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[var(--sc-warning-text)] font-medium">
                          Висота Z: +{item.zElevation}м
                        </span>
                      </>
                    )}
                    {item.notes && (
                      <span className="text-[var(--sc-text-muted)] italic text-[11px] block w-full pt-1">
                        «{item.notes}»
                      </span>
                    )}
                  </div>

                  {/* Action buttons */}
                  <div className="flex items-center justify-end gap-2 pt-2 border-t border-[var(--sc-border-subtle)]">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleAcceptItem(item, false)}
                    >
                      Зберегти в каталог
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      leftIcon={<Sparkles />}
                      onClick={() => handleAcceptItem(item, true)}
                    >
                      Виставити на сцену (1-тап)
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
