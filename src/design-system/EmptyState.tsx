import React from 'react';
import { cn } from './cn';

export interface EmptyStateProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
  compact?: boolean;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  compact = false,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center text-center border border-dashed border-[var(--sc-border)] rounded-[8px] bg-[var(--sc-bg)]',
        compact ? 'p-4 gap-2' : 'p-6 gap-3',
        className
      )}
    >
      {icon && (
        <div
          className={cn(
            'flex items-center justify-center rounded-[6px] bg-[var(--sc-elevated)] border border-[var(--sc-border)] text-[var(--sc-text-muted)] [&>svg]:w-5 [&>svg]:h-5',
            compact ? 'w-9 h-9' : 'w-10 h-10'
          )}
          aria-hidden="true"
        >
          {icon}
        </div>
      )}
      <div className="space-y-1 max-w-xs">
        <p className="text-[13px] font-semibold text-[var(--sc-text)]">{title}</p>
        {description && (
          <p className="text-[12px] text-[var(--sc-text-muted)] leading-snug">{description}</p>
        )}
      </div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}
