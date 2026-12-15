import React, { useEffect, useId, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Loader2, MoveHorizontal } from 'lucide-react';
import { cn } from './cn';

export interface NumericInputProps {
  value: number;
  onChange: (value: number) => void;
  label?: string;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  precision?: number;
  size?: 'sm' | 'md' | 'lg' | 'touch';
  disabled?: boolean;
  loading?: boolean;
  mixed?: boolean;
  error?: string;
  showSteppers?: boolean;
  enableScrub?: boolean;
  className?: string;
  id?: string;
  'aria-label'?: string;
}

const HEIGHT_CLASSES: Record<NonNullable<NumericInputProps['size']>, string> = {
  sm: 'h-8 text-[13px] rounded-[5px]',
  md: 'h-9 text-[14px] rounded-[6px]',
  lg: 'h-10 text-[14px] rounded-[6px]',
  touch: 'h-12 min-h-[48px] text-[15px] rounded-[8px]',
};

export function NumericInput({
  value,
  onChange,
  label,
  unit,
  min = -Infinity,
  max = Infinity,
  step = 0.1,
  precision = 2,
  size = 'md',
  disabled = false,
  loading = false,
  mixed = false,
  error,
  showSteppers = true,
  enableScrub = true,
  className,
  id: providedId,
  'aria-label': ariaLabel,
}: NumericInputProps) {
  const autoId = useId();
  const inputId = providedId || autoId;

  const formatVal = (n: number) => {
    if (!Number.isFinite(n)) return '0';
    return Number(n.toFixed(precision)).toString();
  };

  const [draft, setDraft] = useState<string>(() => (mixed ? '' : formatVal(value)));
  const [isFocused, setIsFocused] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const scrubStartXRef = useRef<number>(0);
  const scrubStartValRef = useRef<number>(0);

  useEffect(() => {
    if (!isFocused && !isScrubbing) {
      setDraft(mixed ? '' : formatVal(value));
      setValidationError(null);
    }
  }, [value, isFocused, isScrubbing, mixed, precision]);

  const clampAndRound = (raw: number) => {
    const clamped = Math.min(max, Math.max(min, raw));
    const factor = Math.pow(10, precision);
    return Math.round(clamped * factor) / factor;
  };

  const commitDraft = () => {
    const clean = draft.trim().replace(',', '.');
    if (mixed && clean === '') {
      setValidationError(null);
      return;
    }
    const parsed = parseFloat(clean);
    if (Number.isFinite(parsed)) {
      if (parsed < min || parsed > max) {
        const rangeText =
          Number.isFinite(min) && Number.isFinite(max)
            ? `Допустимо ${min}…${max}`
            : Number.isFinite(min)
            ? `Мінімум ${min}`
            : `Максимум ${max}`;
        setValidationError(rangeText);
      } else {
        setValidationError(null);
      }
      const next = clampAndRound(parsed);
      onChange(next);
      setDraft(formatVal(next));
    } else {
      setValidationError('Некоректне число');
      setDraft(mixed ? '' : formatVal(value));
    }
  };

  const stepBy = (delta: number) => {
    if (disabled || loading) return;
    const base = mixed && !Number.isFinite(value) ? 0 : value;
    const next = clampAndRound(base + delta);
    setValidationError(null);
    onChange(next);
    setDraft(formatVal(next));
  };

  const handleLabelPointerDown = (e: React.MouseEvent) => {
    if (!enableScrub || disabled || loading || e.button !== 0) return;
    e.preventDefault();
    scrubStartXRef.current = e.clientX;
    scrubStartValRef.current = Number.isFinite(value) ? value : 0;
    setIsScrubbing(true);

    const handleMove = (moveEvent: MouseEvent) => {
      const dx = moveEvent.clientX - scrubStartXRef.current;
      const sensitivity = moveEvent.shiftKey ? 12 : 4; // px per step
      const steps = Math.round(dx / sensitivity);
      const next = clampAndRound(scrubStartValRef.current + steps * step);
      setDraft(formatVal(next));
      onChange(next);
    };

    const handleUp = () => {
      setIsScrubbing(false);
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };

    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
  };

  const isBlocked = disabled || loading;
  const activeError = error || validationError || undefined;

  return (
    <div className={cn('flex flex-col gap-1 min-w-0', className)}>
      {label && (
        <label
          htmlFor={inputId}
          onMouseDown={handleLabelPointerDown}
          title={
            enableScrub && !isBlocked
              ? `${label} — потягніть вліво/вправо для плавної зміни`
              : label
          }
          className={cn(
            'text-[12px] font-medium text-[var(--sc-text-muted)] leading-tight inline-flex items-center gap-1 select-none',
            enableScrub && !isBlocked && 'cursor-ew-resize hover:text-[var(--sc-text)]',
            isScrubbing && 'text-[var(--sc-accent-text)]'
          )}
        >
          <span className="truncate">{label}</span>
          {enableScrub && !isBlocked && (
            <MoveHorizontal className="w-3 h-3 opacity-50 shrink-0" aria-hidden="true" />
          )}
        </label>
      )}
      <div
        className={cn(
          'flex items-stretch border transition-colors bg-[var(--sc-surface)] overflow-hidden',
          HEIGHT_CLASSES[size],
          activeError
            ? 'border-[var(--sc-danger)] focus-within:ring-2 focus-within:ring-[var(--sc-danger)]'
            : isScrubbing
            ? 'border-[var(--sc-accent)] ring-2 ring-[var(--sc-focus-ring)]'
            : 'border-[var(--sc-border)] hover:border-[var(--sc-text-subtle)] focus-within:border-[var(--sc-accent)] focus-within:ring-2 focus-within:ring-[var(--sc-focus-ring)]',
          isBlocked && 'opacity-50 pointer-events-none bg-[var(--sc-elevated)]'
        )}
      >
        <input
          id={inputId}
          type="text"
          inputMode="decimal"
          aria-label={ariaLabel || label}
          aria-invalid={Boolean(activeError) || undefined}
          aria-busy={loading || undefined}
          disabled={isBlocked}
          value={draft}
          placeholder={mixed ? 'Змішано' : undefined}
          onFocus={() => {
            setIsFocused(true);
            setValidationError(null);
          }}
          onBlur={() => {
            setIsFocused(false);
            commitDraft();
          }}
          onChange={(e) => {
            setDraft(e.target.value);
            if (validationError) setValidationError(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              commitDraft();
              (e.target as HTMLInputElement).blur();
            } else if (e.key === 'Escape') {
              setValidationError(null);
              setDraft(mixed ? '' : formatVal(value));
              (e.target as HTMLInputElement).blur();
            } else if (e.key === 'ArrowUp') {
              e.preventDefault();
              stepBy(e.shiftKey ? step * 5 : step);
            } else if (e.key === 'ArrowDown') {
              e.preventDefault();
              stepBy(e.shiftKey ? -step * 5 : -step);
            }
          }}
          className="flex-1 min-w-0 px-2 bg-transparent font-mono tabular-nums text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] placeholder:font-sans outline-none"
        />

        {loading && (
          <span className="flex items-center px-1.5 text-[var(--sc-text-muted)]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
          </span>
        )}

        {unit && !loading && (
          <span className="flex items-center pr-2 text-[12px] font-mono text-[var(--sc-text-subtle)] select-none shrink-0">
            {unit}
          </span>
        )}

        {showSteppers && (
          <div className="flex flex-col border-l border-[var(--sc-border)] w-6 shrink-0 bg-[var(--sc-elevated)]">
            <button
              type="button"
              tabIndex={-1}
              disabled={isBlocked || (!mixed && value >= max)}
              onClick={() => stepBy(step)}
              aria-label={`Збільшити ${label || 'значення'}`}
              className="flex-1 flex items-center justify-center text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-surface)] active:bg-[var(--sc-border-subtle)] disabled:opacity-35 cursor-pointer"
            >
              <ChevronUp className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              tabIndex={-1}
              disabled={isBlocked || (!mixed && value <= min)}
              onClick={() => stepBy(-step)}
              aria-label={`Зменшити ${label || 'значення'}`}
              className="flex-1 flex items-center justify-center border-t border-[var(--sc-border)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-surface)] active:bg-[var(--sc-border-subtle)] disabled:opacity-35 cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
      {activeError && (
        <span className="text-[12px] text-[var(--sc-danger-text)] leading-tight" role="alert">
          {activeError}
        </span>
      )}
    </div>
  );
}
