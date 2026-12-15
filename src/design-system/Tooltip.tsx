import React, { useId, useState } from 'react';
import { cn } from './cn';

export interface TooltipProps {
  content: React.ReactNode;
  shortcut?: string;
  side?: 'top' | 'bottom' | 'left' | 'right';
  children: React.ReactElement;
  className?: string;
}

const POSITION_CLASSES: Record<NonNullable<TooltipProps['side']>, string> = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-1.5',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-1.5',
  left: 'right-full top-1/2 -translate-y-1/2 mr-1.5',
  right: 'left-full top-1/2 -translate-y-1/2 ml-1.5',
};

export function Tooltip({
  content,
  shortcut,
  side = 'top',
  children,
  className,
}: TooltipProps) {
  const [visible, setVisible] = useState(false);
  const id = useId();

  return (
    <span
      className={cn('relative inline-flex items-center', className)}
      onMouseEnter={() => setVisible(true)}
      onMouseLeave={() => setVisible(false)}
      onFocus={() => setVisible(true)}
      onBlur={() => setVisible(false)}
    >
      {React.cloneElement(children as React.ReactElement<Record<string, unknown>>, {
        'aria-describedby': visible ? id : undefined,
      })}
      {visible && (
        <span
          id={id}
          role="tooltip"
          className={cn(
            'pointer-events-none fixed-tooltip absolute z-50 px-2 py-1 rounded-[4px] border border-[var(--sc-border)]',
            'bg-[var(--sc-surface)] text-[var(--sc-text)] text-[11px] font-medium whitespace-nowrap',
            'flex items-center gap-1.5 shadow-[0_4px_12px_rgba(0,0,0,0.16)]',
            POSITION_CLASSES[side]
          )}
        >
          <span>{content}</span>
          {shortcut && (
            <kbd className="font-mono text-[10px] px-1 py-0.5 rounded-[4px] bg-[var(--sc-elevated)] border border-[var(--sc-border)] text-[var(--sc-text-muted)]">
              {shortcut}
            </kbd>
          )}
        </span>
      )}
    </span>
  );
}
