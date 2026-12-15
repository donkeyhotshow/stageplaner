import React, { useEffect, useRef } from 'react';
import { cn } from './cn';

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
  shortcut?: string;
  disabled?: boolean;
  danger?: boolean;
  selected?: boolean;
  dividerBefore?: boolean;
  onSelect: () => void;
}

export interface ContextMenuProps {
  open: boolean;
  position: { x: number; y: number } | null;
  onClose: () => void;
  items: ContextMenuItem[];
  header?: React.ReactNode;
  className?: string;
}

export function ContextMenu({
  open,
  position,
  onClose,
  items,
  header,
  className,
}: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!open || !position) return null;

  return (
    <div
      ref={menuRef}
      role="menu"
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
      className={cn(
        'fixed z-50 min-w-[216px] max-w-[260px] p-1 rounded-[6px] border border-[var(--sc-border)]',
        'bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)]',
        className
      )}
    >
      {header && (
        <div className="px-2.5 py-1.5 border-b border-[var(--sc-border-subtle)] mb-1 text-[11px] font-semibold text-[var(--sc-text-muted)]">
          {header}
        </div>
      )}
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
              onClose();
            }}
            className={cn(
              'w-full min-h-[32px] px-2.5 py-1.5 rounded-[4px] flex items-center justify-between gap-2 text-[13px] text-left transition-colors cursor-pointer',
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
                <span className="w-[18px] h-[18px] flex items-center justify-center shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px]">
                  {item.icon}
                </span>
              )}
              <span className="truncate">{item.label}</span>
            </span>
            {item.shortcut && (
              <kbd className="font-mono text-[10px] text-[var(--sc-text-subtle)] shrink-0">
                {item.shortcut}
              </kbd>
            )}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
}
