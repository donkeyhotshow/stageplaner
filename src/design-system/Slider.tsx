import React, { useId } from 'react';
import { cn } from './cn';

export interface SliderProps {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  label?: string;
  unit?: string;
  showValue?: boolean;
  disabled?: boolean;
  size?: 'md' | 'touch';
  className?: string;
}

export function Slider({
  value,
  onChange,
  min = 0,
  max = 100,
  step = 1,
  label,
  unit = '',
  showValue = true,
  disabled = false,
  size = 'md',
  className,
}: SliderProps) {
  const id = useId();
  const range = Math.max(1e-6, max - min);
  const pct = Math.min(100, Math.max(0, ((value - min) / range) * 100));

  return (
    <div className={cn('flex flex-col gap-1.5', disabled && 'opacity-45', className)}>
      {(label || showValue) && (
        <div className="flex items-center justify-between gap-2">
          {label && (
            <label htmlFor={id} className="text-[11px] font-medium text-[var(--sc-text-muted)]">
              {label}
            </label>
          )}
          {showValue && (
            <span className="font-mono text-[11px] font-medium tabular-nums text-[var(--sc-text)]">
              {value}
              {unit}
            </span>
          )}
        </div>
      )}
      <div className={cn('relative flex items-center', size === 'touch' ? 'h-11' : 'h-6')}>
        <div className="w-full h-1.5 rounded-[4px] bg-[var(--sc-elevated)] border border-[var(--sc-border-subtle)] overflow-hidden pointer-events-none">
          <div
            className="h-full bg-[var(--sc-accent)]"
            style={{ width: `${pct}%` }}
          />
        </div>
        <input
          id={id}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={label}
          className={cn(
            'absolute inset-0 w-full h-full opacity-0 cursor-pointer disabled:cursor-not-allowed'
          )}
        />
        <span
          aria-hidden="true"
          style={{ left: `calc(${pct}% - 7px)` }}
          className={cn(
            'pointer-events-none absolute w-3.5 h-3.5 rounded-[4px] border border-[var(--sc-accent)] bg-[var(--sc-surface)] transition-transform',
            size === 'touch' && 'w-4.5 h-4.5'
          )}
        />
      </div>
    </div>
  );
}
