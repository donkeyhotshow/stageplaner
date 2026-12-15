import React, { useEffect, useId } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './Button';
import { cn } from './cn';

export interface DrawerProps {
  open: boolean;
  onClose: () => void;
  side?: 'left' | 'right';
  widthPx?: number;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export function Drawer({
  open,
  onClose,
  side = 'right',
  widthPx = 340,
  title,
  subtitle,
  children,
  footer,
  className,
}: DrawerProps) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex bg-[var(--sc-overlay-scrim)]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ width: `min(100vw, ${widthPx}px)` }}
        className={cn(
          'h-full bg-[var(--sc-surface)] text-[var(--sc-text)] flex flex-col border-[var(--sc-border)] shadow-[0_12px_32px_rgba(0,0,0,0.24)]',
          side === 'right' ? 'ml-auto border-l' : 'mr-auto border-r',
          className
        )}
      >
        <div className="h-12 px-4 border-b border-[var(--sc-border)] flex items-center justify-between gap-2 shrink-0">
          <div className="min-w-0">
            <h2 id={titleId} className="text-[14px] font-semibold text-[var(--sc-text)] truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="text-[11px] text-[var(--sc-text-muted)] truncate">{subtitle}</p>
            )}
          </div>
          <IconButton label="Закрити панель" icon={<X />} size="sm" variant="ghost" onClick={onClose} />
        </div>

        <div className="flex-1 overflow-y-auto p-4 text-[13px]">{children}</div>

        {footer && (
          <div className="px-4 py-3 border-t border-[var(--sc-border)] bg-[var(--sc-bg)] shrink-0">
            {footer}
          </div>
        )}
      </aside>
    </div>
  );
}
