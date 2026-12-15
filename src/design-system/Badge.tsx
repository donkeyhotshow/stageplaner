import React from 'react';
import { cn } from './cn';

export type BadgeVariant = 'neutral' | 'accent' | 'warning' | 'danger';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
  mono?: boolean;
  icon?: React.ReactNode;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
  neutral: 'bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] border-[var(--sc-border)]',
  accent: 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] border-[var(--sc-accent-border)]',
  warning: 'bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] border-[var(--sc-warning-border)]',
  danger: 'bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] border-[var(--sc-danger-border)]',
};

const SIZE_CLASSES: Record<BadgeSize, string> = {
  sm: 'h-5 px-1.5 text-[11px] gap-1 rounded-[4px]',
  md: 'h-6 px-2 text-[12px] gap-1.5 rounded-[4px]',
};

export function Badge({
  variant = 'neutral',
  size = 'sm',
  mono = false,
  icon,
  className,
  children,
  ...rest
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center font-medium border whitespace-nowrap shrink-0',
        SIZE_CLASSES[size],
        VARIANT_CLASSES[variant],
        mono && 'font-mono tabular-nums',
        className
      )}
      {...rest}
    >
      {icon && <span className="inline-flex shrink-0 [&>svg]:w-3.5 [&>svg]:h-3.5">{icon}</span>}
      <span>{children}</span>
    </span>
  );
}
