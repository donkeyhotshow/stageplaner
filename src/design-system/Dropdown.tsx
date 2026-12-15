import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from './cn';

export interface DropdownMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  selected?: boolean;
  disabled?: boolean;
  danger?: boolean;
  dividerBefore?: boolean;
  onSelect: () => void;
}

export interface DropdownProps {
  label: React.ReactNode;
  items: DropdownMenuItem[];
  align?: 'start' | 'end';
  size?: 'sm' | 'md' | 'lg' | 'touch';
  disabled?: boolean;
  className?: string;
  menuClassName?: string;
  triggerVariant?: 'secondary' | 'outline' | 'ghost';
}

const TRIGGER_SIZE_CLASSES: Record<NonNullable<DropdownProps['size']>, string> = {
  sm: 'h-7 px-2.5 text-[12px] rounded-[4px]',
  md: 'h-8 px-3 text-[13px] rounded-[6px]',
  lg: 'h-9 px-3.5 text-[13px] rounded-[6px]',
  touch: 'h-11 min-h-[44px] px-3.5 text-[14px] rounded-[8px]',
};

export function Dropdown({
  label,
  items,
  align = 'start',
  size = 'md',
  disabled = false,
  className,
  menuClassName,
  triggerVariant = 'outline',
}: DropdownProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={cn('relative inline-flex', className)}>
      <button
        type="button"
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => !disabled && setOpen((v) => !v)}
        className={cn(
          'inline-flex items-center justify-between gap-2 font-medium transition-colors cursor-pointer select-none border',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]',
          'disabled:opacity-45 disabled:cursor-not-allowed',
          TRIGGER_SIZE_CLASSES[size],
          triggerVariant === 'secondary' &&
            'bg-[var(--sc-elevated)] text-[var(--sc-text)] border-[var(--sc-border)] hover:border-[var(--sc-text-subtle)]',
          triggerVariant === 'outline' &&
            'bg-[var(--sc-surface)] text-[var(--sc-text)] border-[var(--sc-border)] hover:bg-[var(--sc-elevated)]',
          triggerVariant === 'ghost' &&
            'bg-transparent text-[var(--sc-text)] border-transparent hover:bg-[var(--sc-elevated)]',
          open && 'border-[var(--sc-accent)] bg-[var(--sc-elevated)]'
        )}
      >
        <span className="truncate">{label}</span>
        <ChevronDown
          className={cn('w-4 h-4 text-[var(--sc-text-muted)] transition-transform', open && 'rotate-180')}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          className={cn(
            'absolute top-full mt-1.5 z-50 min-w-[200px] p-1 rounded-[6px] border border-[var(--sc-border)]',
            'bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_6px_20px_rgba(0,0,0,0.18)]',
            align === 'end' ? 'right-0' : 'left-0',
            menuClassName
          )}
        >
          {items.map((item) => (
            <React.Fragment key={item.id}>
              {item.dividerBefore && <div className="h-px my-1 bg-[var(--sc-border-subtle)]" />}
              <button
                type="button"
                role="menuitem"
                disabled={item.disabled}
                onClick={() => {
                  if (item.disabled) return;
                  item.onSelect();
                  setOpen(false);
                }}
                className={cn(
                  'w-full min-h-[32px] px-2.5 py-1.5 rounded-[4px] flex items-center justify-between gap-3 text-[13px] text-left transition-colors cursor-pointer',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--sc-focus-ring)]',
                  'disabled:opacity-45 disabled:cursor-not-allowed',
                  item.danger
                    ? 'text-[var(--sc-danger-text)] hover:bg-[var(--sc-danger-tint)]'
                    : item.selected
                    ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] font-medium'
                    : 'text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
                )}
              >
                <span className="flex items-center gap-2 min-w-0">
                  {item.icon && (
                    <span className="w-[18px] h-[18px] flex items-center justify-center shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px] text-[var(--sc-text-muted)]">
                      {item.icon}
                    </span>
                  )}
                  <span className="truncate">{item.label}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {item.shortcut && (
                    <kbd className="font-mono text-[10px] text-[var(--sc-text-subtle)]">
                      {item.shortcut}
                    </kbd>
                  )}
                  {item.selected && <Check className="w-4 h-4 text-[var(--sc-accent-text)]" />}
                </span>
              </button>
            </React.Fragment>
          ))}
        </div>
      )}
    </div>
  );
}
