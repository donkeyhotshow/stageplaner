import React, { useId } from 'react';
import { cn } from './cn';

export interface TabItem<T extends string = string> {
  id: T;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
  disabled?: boolean;
}

export interface TabsProps<T extends string = string> {
  items: TabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  variant?: 'underline' | 'segmented';
  size?: 'sm' | 'md' | 'touch';
  fullWidth?: boolean;
  'aria-label'?: string;
  className?: string;
}

export function Tabs<T extends string = string>({
  items,
  value,
  onChange,
  variant = 'underline',
  size = 'md',
  fullWidth = false,
  'aria-label': ariaLabel = 'Вкладки',
  className,
}: TabsProps<T>) {
  const baseId = useId();
  const enabledItems = items.filter((item) => !item.disabled);

  const handleKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    e.preventDefault();
    const currentEnabledIdx = enabledItems.findIndex((i) => i.id === items[idx].id);
    if (currentEnabledIdx === -1) return;
    const nextIdx =
      e.key === 'ArrowRight'
        ? (currentEnabledIdx + 1) % enabledItems.length
        : (currentEnabledIdx - 1 + enabledItems.length) % enabledItems.length;
    onChange(enabledItems[nextIdx].id);
  };

  if (variant === 'segmented') {
    return (
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={cn(
          'inline-flex items-center gap-1 p-1 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)]',
          fullWidth && 'w-full',
          className
        )}
      >
        {items.map((item, idx) => {
          const isSelected = item.id === value;
          return (
            <button
              key={item.id}
              id={`${baseId}-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              disabled={item.disabled}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => !item.disabled && onChange(item.id)}
              onKeyDown={(e) => handleKeyDown(e, idx)}
              className={cn(
                'inline-flex items-center justify-center gap-1.5 font-medium transition-colors rounded-[4px] cursor-pointer select-none',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]',
                'disabled:opacity-45 disabled:cursor-not-allowed',
                fullWidth && 'flex-1',
                size === 'sm' && 'h-6 px-2 text-[11px]',
                size === 'md' && 'h-7 px-2.5 text-[12px]',
                size === 'touch' && 'h-10 min-h-[44px] px-3 text-[13px]',
                isSelected
                  ? 'bg-[var(--sc-surface)] text-[var(--sc-text)] border border-[var(--sc-border)] font-semibold'
                  : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] border border-transparent'
              )}
            >
              {item.icon && <span className="[&>svg]:w-4 [&>svg]:h-4 shrink-0">{item.icon}</span>}
              <span className="truncate">{item.label}</span>
              {item.badge !== undefined && (
                <span className="font-mono text-[10px] px-1 rounded-[4px] bg-[var(--sc-elevated)] text-[var(--sc-text-muted)]">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'flex items-center border-b border-[var(--sc-border)] gap-1',
        fullWidth && 'w-full',
        className
      )}
    >
      {items.map((item, idx) => {
        const isSelected = item.id === value;
        return (
          <button
            key={item.id}
            id={`${baseId}-tab-${item.id}`}
            type="button"
            role="tab"
            aria-selected={isSelected}
            disabled={item.disabled}
            tabIndex={isSelected ? 0 : -1}
            onClick={() => !item.disabled && onChange(item.id)}
            onKeyDown={(e) => handleKeyDown(e, idx)}
            className={cn(
              'relative inline-flex items-center justify-center gap-1.5 font-medium transition-colors cursor-pointer select-none -mb-px border-b-2',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] rounded-t-[4px]',
              'disabled:opacity-45 disabled:cursor-not-allowed',
              fullWidth && 'flex-1',
              size === 'sm' && 'h-8 px-2.5 text-[12px]',
              size === 'md' && 'h-9 px-3 text-[13px]',
              size === 'touch' && 'h-11 min-h-[44px] px-3.5 text-[14px]',
              isSelected
                ? 'border-[var(--sc-accent)] text-[var(--sc-accent-text)] font-semibold'
                : 'border-transparent text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:border-[var(--sc-border)]'
            )}
          >
            {item.icon && <span className="[&>svg]:w-4 [&>svg]:h-4 shrink-0">{item.icon}</span>}
            <span className="truncate">{item.label}</span>
            {item.badge !== undefined && (
              <span className="font-mono text-[10px] px-1 rounded-[4px] bg-[var(--sc-elevated)] text-[var(--sc-text-muted)]">
                {item.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
