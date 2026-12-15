import React from 'react';
import { cn } from './cn';

export interface SeparatorProps {
  orientation?: 'horizontal' | 'vertical';
  label?: string;
  subtle?: boolean;
  className?: string;
}

export function Separator({
  orientation = 'horizontal',
  label,
  subtle = false,
  className,
}: SeparatorProps) {
  const lineColor = subtle ? 'bg-[var(--sc-border-subtle)]' : 'bg-[var(--sc-border)]';

  if (orientation === 'vertical') {
    return (
      <div
        role="separator"
        aria-orientation="vertical"
        className={cn('w-px self-stretch shrink-0', lineColor, className)}
      />
    );
  }

  if (label) {
    return (
      <div
        role="separator"
        aria-orientation="horizontal"
        className={cn('flex items-center gap-2 w-full', className)}
      >
        <div className={cn('h-px flex-1', lineColor)} />
        <span className="text-[11px] font-medium text-[var(--sc-text-subtle)] shrink-0">
          {label}
        </span>
        <div className={cn('h-px flex-1', lineColor)} />
      </div>
    );
  }

  return (
    <div
      role="separator"
      aria-orientation="horizontal"
      className={cn('h-px w-full shrink-0', lineColor, className)}
    />
  );
}
