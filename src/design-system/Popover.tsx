import React, { useEffect, useRef } from 'react';
import { cn } from './cn';

export interface PopoverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  trigger: React.ReactNode;
  content: React.ReactNode;
  align?: 'start' | 'end' | 'center';
  side?: 'bottom' | 'top' | 'right' | 'left';
  className?: string;
  panelClassName?: string;
  'aria-label'?: string;
}

const SIDE_ALIGN_CLASSES: Record<
  NonNullable<PopoverProps['side']>,
  Record<NonNullable<PopoverProps['align']>, string>
> = {
  bottom: {
    start: 'top-full left-0 mt-1.5',
    end: 'top-full right-0 mt-1.5',
    center: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
  },
  top: {
    start: 'bottom-full left-0 mb-1.5',
    end: 'bottom-full right-0 mb-1.5',
    center: 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
  },
  right: {
    start: 'left-full top-0 ml-1.5',
    end: 'left-full bottom-0 ml-1.5',
    center: 'left-full top-1/2 -translate-y-1/2 ml-1.5',
  },
  left: {
    start: 'right-full top-0 mr-1.5',
    end: 'right-full bottom-0 mr-1.5',
    center: 'right-full top-1/2 -translate-y-1/2 mr-1.5',
  },
};

export function Popover({
  open,
  onOpenChange,
  trigger,
  content,
  align = 'start',
  side = 'bottom',
  className,
  panelClassName,
  'aria-label': ariaLabel = 'Панель параметрів',
}: PopoverProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        onOpenChange(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onOpenChange(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onOpenChange]);

  return (
    <div ref={rootRef} className={cn('relative inline-flex', className)}>
      {trigger}
      {open && (
        <div
          role="dialog"
          aria-label={ariaLabel}
          className={cn(
            'absolute z-50 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)]',
            'shadow-[0_6px_20px_rgba(0,0,0,0.18)] p-2',
            SIDE_ALIGN_CLASSES[side][align],
            panelClassName
          )}
        >
          {content}
        </div>
      )}
    </div>
  );
}
