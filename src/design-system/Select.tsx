import React, { useId } from 'react';
import { ChevronDown, Loader2 } from 'lucide-react';
import { cn } from './cn';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<React.SelectHTMLAttributes<HTMLSelectElement>, 'size' | 'onChange'> {
  label?: string;
  helperText?: string;
  error?: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  size?: 'sm' | 'md' | 'lg' | 'touch';
  loading?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<SelectProps['size']>, string> = {
  sm: 'h-7 pl-2.5 pr-7 text-[12px] rounded-[4px]',
  md: 'h-8 pl-2.5 pr-8 text-[13px] rounded-[6px]',
  lg: 'h-9 pl-3 pr-8 text-[13px] rounded-[6px]',
  touch: 'h-11 min-h-[44px] pl-3.5 pr-9 text-[14px] rounded-[8px]',
};

export function Select({
  label,
  helperText,
  error,
  options,
  value,
  onChange,
  size = 'md',
  disabled = false,
  loading = false,
  className,
  id: providedId,
  ...rest
}: SelectProps) {
  const autoId = useId();
  const selectId = providedId || autoId;
  const isBlocked = disabled || loading;

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      {label && (
        <label
          htmlFor={selectId}
          className="text-[11px] font-medium text-[var(--sc-text-muted)] leading-tight"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        <select
          id={selectId}
          value={value}
          disabled={isBlocked}
          aria-invalid={Boolean(error) || undefined}
          aria-busy={loading || undefined}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            'w-full appearance-none border transition-colors cursor-pointer outline-none',
            'bg-[var(--sc-surface)] text-[var(--sc-text)]',
            SIZE_CLASSES[size],
            error
              ? 'border-[var(--sc-danger)] focus-visible:ring-2 focus-visible:ring-[var(--sc-danger)]'
              : 'border-[var(--sc-border)] hover:border-[var(--sc-text-subtle)] focus-visible:border-[var(--sc-accent)] focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]',
            isBlocked && 'opacity-50 cursor-not-allowed bg-[var(--sc-elevated)]'
          )}
          {...rest}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute right-2 flex items-center text-[var(--sc-text-muted)]">
          {loading ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <ChevronDown className="w-4 h-4" aria-hidden="true" />
          )}
        </span>
      </div>
      {error ? (
        <span className="text-[11px] text-[var(--sc-danger-text)]" role="alert">
          {error}
        </span>
      ) : helperText ? (
        <span className="text-[11px] text-[var(--sc-text-subtle)]">{helperText}</span>
      ) : null}
    </div>
  );
}
