import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Command, Search, History, Eye } from 'lucide-react';
import {
  ALL_COMMANDS,
  COMMAND_CATEGORY_LABELS,
  CommandAvailabilityContext,
  CommandDefinition,
  CommandHandlerMap,
  canExecuteCommand,
  executeRegisteredCommand,
  isCommandVisible,
} from '../utils/commandRegistry';
import { triggerHaptic } from '../utils/CollisionEngine';

export interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  availabilityCtx: CommandAvailabilityContext;
  handlers: CommandHandlerMap;
}

export function CommandPalette({
  isOpen,
  onClose,
  availabilityCtx,
  handlers,
}: CommandPaletteProps) {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveIndex(0);
    const timer = requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
    return () => cancelAnimationFrame(timer);
  }, [isOpen]);

  const visibleCommands = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matched = ALL_COMMANDS.filter((cmd) => {
      if (!isCommandVisible(cmd.id, availabilityCtx)) return false;
      if (!q) return true;
      const categoryLabel = COMMAND_CATEGORY_LABELS[cmd.category] || '';
      return (
        cmd.label.toLowerCase().includes(q) ||
        (cmd.shortLabel && cmd.shortLabel.toLowerCase().includes(q)) ||
        cmd.description.toLowerCase().includes(q) ||
        categoryLabel.toLowerCase().includes(q) ||
        (cmd.shortcut && cmd.shortcut.toLowerCase().includes(q)) ||
        cmd.id.toLowerCase().includes(q)
      );
    });

    // Prioritize enabled commands first, then preserve registry order
    return [...matched].sort((a, b) => {
      const aEnabled = canExecuteCommand(a.id, availabilityCtx) ? 0 : 1;
      const bEnabled = canExecuteCommand(b.id, availabilityCtx) ? 0 : 1;
      return aEnabled - bEnabled;
    });
  }, [query, availabilityCtx]);

  useEffect(() => {
    if (activeIndex >= visibleCommands.length) {
      setActiveIndex(0);
    }
  }, [visibleCommands.length, activeIndex]);

  useEffect(() => {
    if (!listRef.current) return;
    const activeEl = listRef.current.querySelector(`[data-cmd-idx="${activeIndex}"]`);
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const handleRunCommand = (cmd: CommandDefinition) => {
    if (!canExecuteCommand(cmd.id, availabilityCtx)) return;
    const ran = executeRegisteredCommand(cmd.id, handlers, availabilityCtx);
    if (ran) {
      triggerHaptic(10);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div
      id="command-palette-backdrop"
      className="fixed inset-0 z-50 flex items-start justify-center pt-[12vh] px-4 bg-[var(--sc-overlay-scrim)]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        id="command-palette-dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Палітра команд StageCraft Pro"
        className="w-full max-w-lg rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_16px_40px_rgba(0,0,0,0.34)] overflow-hidden flex flex-col"
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            onClose();
            return;
          }
          if (e.key === 'ArrowDown') {
            e.preventDefault();
            if (visibleCommands.length > 0) {
              setActiveIndex((prev) => (prev + 1) % visibleCommands.length);
            }
            return;
          }
          if (e.key === 'ArrowUp') {
            e.preventDefault();
            if (visibleCommands.length > 0) {
              setActiveIndex((prev) => (prev - 1 + visibleCommands.length) % visibleCommands.length);
            }
            return;
          }
          if (e.key === 'Enter') {
            e.preventDefault();
            const target = visibleCommands[activeIndex];
            if (target) {
              handleRunCommand(target);
            }
          }
        }}
      >
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 px-3.5 py-2.5 border-b border-[var(--sc-border)] bg-[var(--sc-bg)]">
          <Search className="w-4 h-4 text-[var(--sc-text-muted)] shrink-0" aria-hidden="true" />
          <input
            ref={inputRef}
            id="command-palette-input"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            placeholder="Введіть назву команди, інструмента або скорочення…"
            className="flex-1 bg-transparent text-[13px] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] outline-none"
            autoComplete="off"
            spellCheck={false}
          />
          <kbd className="px-1.5 py-0.5 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[10px] font-mono text-[var(--sc-text-muted)] shrink-0">
            Esc
          </kbd>
        </div>

        {/* Context Banner */}
        <div className="px-3.5 py-1.5 border-b border-[var(--sc-border-subtle)] bg-[var(--sc-surface)] flex items-center justify-between text-[11px] text-[var(--sc-text-muted)]">
          <span className="flex items-center gap-1.5">
            <Command className="w-3 h-3 text-[var(--sc-accent-text)]" />
            <span>
              {availabilityCtx.selectedCount === 0
                ? 'Контекст: планшет сцени'
                : availabilityCtx.selectedCount === 1
                ? 'Контекст: 1 виділений обʼєкт'
                : `Контекст: ${availabilityCtx.selectedCount} виділених обʼєктів`}
              {availabilityCtx.isLightingSelected ? ' · Світло' : ''}
              {availabilityCtx.isSelectedColliding ? ' · Колізія' : ''}
            </span>
          </span>
          <span className="font-mono tabular-nums text-[var(--sc-text-subtle)]">
            {visibleCommands.length} команд
          </span>
        </div>

        {/* Commands List */}
        <div
          ref={listRef}
          role="listbox"
          aria-label="Доступні команди"
          className="max-h-[52vh] overflow-y-auto p-1.5 space-y-0.5"
        >
          {visibleCommands.length === 0 ? (
            <div className="py-10 px-4 text-center text-[12px] text-[var(--sc-text-muted)]">
              Команд за запитом «{query}» не знайдено.
            </div>
          ) : (
            visibleCommands.map((cmd, idx) => {
              const Icon = cmd.icon;
              const enabled = canExecuteCommand(cmd.id, availabilityCtx);
              const isHighlighted = idx === activeIndex;
              return (
                <button
                  key={cmd.id}
                  type="button"
                  role="option"
                  aria-selected={isHighlighted}
                  aria-disabled={!enabled}
                  disabled={!enabled}
                  data-cmd-idx={idx}
                  onMouseEnter={() => setActiveIndex(idx)}
                  onClick={() => handleRunCommand(cmd)}
                  className={`w-full px-2.5 py-2 rounded-[6px] flex items-center justify-between gap-2.5 text-left transition-colors ${
                    !enabled
                      ? 'opacity-45 cursor-not-allowed text-[var(--sc-text-muted)]'
                      : isHighlighted
                      ? 'bg-[var(--sc-accent-tint)] border border-[var(--sc-accent-border)] text-[var(--sc-text)] cursor-pointer'
                      : 'border border-transparent hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] cursor-pointer'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-[5px] border flex items-center justify-center shrink-0 ${
                        isHighlighted && enabled
                          ? 'bg-[var(--sc-surface)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                          : 'bg-[var(--sc-elevated)] border-[var(--sc-border)] text-[var(--sc-text-muted)]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[13px] font-medium truncate">{cmd.label}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded-[4px] bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] shrink-0">
                          {COMMAND_CATEGORY_LABELS[cmd.category]}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--sc-text-muted)] truncate mt-0.5">
                        {cmd.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      title={cmd.undoRule.description}
                      className="hidden sm:inline-flex items-center gap-1 text-[10px] text-[var(--sc-text-subtle)]"
                    >
                      {cmd.undoRule.recordsHistory ? (
                        <>
                          <History className="w-3 h-3" />
                          <span>Undo</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3" />
                          <span>Вигляд</span>
                        </>
                      )}
                    </span>
                    {cmd.shortcut && (
                      <kbd className="px-1.5 py-0.5 min-w-[24px] text-center rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-bg)] font-mono text-[10px] text-[var(--sc-text)]">
                        {cmd.shortcut}
                      </kbd>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div className="px-3.5 py-2 border-t border-[var(--sc-border)] bg-[var(--sc-bg)] flex items-center justify-between text-[11px] text-[var(--sc-text-muted)]">
          <div className="flex items-center gap-3">
            <span>
              <kbd className="font-mono text-[var(--sc-text)]">↑↓</kbd> навігація
            </span>
            <span>
              <kbd className="font-mono text-[var(--sc-text)]">Enter</kbd> виконати
            </span>
          </div>
          <span>
            <kbd className="font-mono text-[var(--sc-text)]">Ctrl+K</kbd> відкрити/закрити
          </span>
        </div>
      </div>
    </div>
  );
}
