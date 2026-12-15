import React, { useId } from 'react';
import { Check, Minus } from 'lucide-react';
import { cn } from './cn';

export interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  indeterminate?: boolean;
  label?: string;
  description?: string;
  disabled?: boolean;
  size?: 'md' | 'touch';
  id?: string;
  className?: string;
}

export function Checkbox({
  checked,
  onChange,
  indeterminate = false,
  label,
  description,
  disabled = false,
  size = 'md',
  id: providedId,
  className,
}: CheckboxProps) {
  const autoId = useId();
  const checkboxId = providedId || autoId;

  return (
    <label
      htmlFor={checkboxId}
      className={cn(
        'inline-flex items-start gap-2.5 select-none',
        size === 'touch' && 'min-h-[44px] py-2',
        disabled ? 'opacity-45 cursor-not-allowed' : 'cursor-pointer',
        className
      )}
    >
      <span className="relative inline-flex items-center justify-center shrink-0 mt-0.5">
        <input
          id={checkboxId}
          type="checkbox"
          checked={checked}
          disabled={disabled}
          ref={(el) => {
            if (el) el.indeterminate = indeterminate && !checked;
          }}
          onChange={(e) => onChange(e.target.checked)}
          className="peer sr-only"
        />
        <span
          aria-hidden="true"
          className={cn(
            'w-[18px] h-[18px] rounded-[4px] border flex items-center justify-center transition-colors',
            'peer-focus-visible:ring-2 peer-focus-visible:ring-[var(--sc-focus-ring)] peer-focus-visible:ring-offset-1 peer-focus-visible:ring-offset-[var(--sc-bg)]',
            checked || indeterminate
              ? 'bg-[var(--sc-accent-solid)] border-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)]'
              : 'bg-[var(--sc-surface)] border-[var(--sc-border)] peer-hover:border-[var(--sc-text-subtle)]'
          )}
        >
          {checked ? (
            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
          ) : indeterminate ? (
            <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
          ) : null}
        </span>
      </span>

      {(label || description) && (
        <span className="flex flex-col leading-tight">
          {label && <span className="text-[13px] font-medium text-[var(--sc-text)]">{label}</span>}
          {description && (
            <span className="text-[11px] text-[var(--sc-text-muted)] mt-0.5">{description}</span>
          )}
        </span>
      )}
    </label>
  );
}
