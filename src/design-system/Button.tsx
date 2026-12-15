import React, { forwardRef } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from './cn';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'warning';
export type ButtonSize = 'sm' | 'md' | 'lg' | 'touch';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  selected?: boolean;
  loading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  fullWidth?: boolean;
}

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-[13px] gap-1.5 rounded-[5px]',
  md: 'h-10 px-3.5 text-[14px] gap-2 rounded-[6px]',
  lg: 'h-11 px-4 text-[14px] gap-2 rounded-[6px]',
  touch: 'h-12 min-h-[48px] px-4 text-[15px] gap-2 rounded-[8px]',
};

const ICON_SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 w-8 rounded-[5px]',
  md: 'h-10 w-10 rounded-[6px]',
  lg: 'h-11 w-11 rounded-[6px]',
  touch: 'h-12 w-12 min-h-[48px] min-w-[48px] rounded-[8px]',
};

function getVariantClasses(variant: ButtonVariant, selected?: boolean): string {
  if (selected) {
    if (variant === 'danger') {
      return 'bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] border border-[var(--sc-danger-border)] font-semibold';
    }
    if (variant === 'warning') {
      return 'bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] border border-[var(--sc-warning-border)] font-semibold';
    }
    return 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] border border-[var(--sc-accent-border)] font-semibold';
  }

  switch (variant) {
    case 'primary':
      return [
        'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)] border border-transparent font-semibold',
        'hover:bg-[var(--sc-accent-hover)] active:bg-[var(--sc-accent-active)]',
      ].join(' ');
    case 'secondary':
      return [
        'bg-[var(--sc-elevated)] text-[var(--sc-text)] border border-[var(--sc-border)] font-medium',
        'hover:border-[var(--sc-text-subtle)] hover:bg-[var(--sc-surface)] active:bg-[var(--sc-elevated)]',
      ].join(' ');
    case 'outline':
      return [
        'bg-[var(--sc-surface)] text-[var(--sc-text)] border border-[var(--sc-border)] font-medium',
        'hover:bg-[var(--sc-elevated)] active:bg-[var(--sc-border-subtle)]',
      ].join(' ');
    case 'ghost':
      return [
        'bg-transparent text-[var(--sc-text-muted)] border border-transparent font-medium',
        'hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)] active:bg-[var(--sc-border-subtle)]',
      ].join(' ');
    case 'danger':
      return [
        'bg-[var(--sc-danger)] text-[var(--sc-danger-contrast)] border border-transparent font-semibold',
        'hover:bg-[var(--sc-danger-hover)] active:opacity-90',
      ].join(' ');
    case 'warning':
      return [
        'bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] border border-[var(--sc-warning-border)] font-semibold',
        'hover:bg-[var(--sc-warning)] hover:text-[var(--sc-warning-contrast)]',
      ].join(' ');
  }
}

const BASE_INTERACTIVE = [
  'inline-flex items-center justify-center shrink-0 select-none whitespace-nowrap',
  'transition-colors duration-150 cursor-pointer',
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] focus-visible:ring-offset-1 focus-visible:ring-offset-[var(--sc-bg)]',
  'active:translate-y-[0.5px] disabled:opacity-45 disabled:pointer-events-none disabled:cursor-not-allowed',
].join(' ');

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = 'secondary',
    size = 'md',
    selected = false,
    loading = false,
    disabled = false,
    leftIcon,
    rightIcon,
    fullWidth = false,
    className,
    children,
    type = 'button',
    ...rest
  },
  ref
) {
  const isBlocked = disabled || loading;

  return (
    <button
      ref={ref}
      type={type}
      disabled={isBlocked}
      aria-busy={loading || undefined}
      aria-pressed={rest['aria-pressed'] ?? (selected ? true : undefined)}
      data-state={loading ? 'loading' : disabled ? 'disabled' : selected ? 'selected' : 'default'}
      className={cn(
        BASE_INTERACTIVE,
        SIZE_CLASSES[size],
        getVariantClasses(variant, selected),
        fullWidth && 'w-full',
        className
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
      ) : leftIcon ? (
        <span className="inline-flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5">
          {leftIcon}
        </span>
      ) : null}
      {children != null && <span className="truncate">{children}</span>}
      {!loading && rightIcon && (
        <span className="inline-flex items-center justify-center shrink-0 [&>svg]:w-5 [&>svg]:h-5">
          {rightIcon}
        </span>
      )}
    </button>
  );
});

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  shortcut?: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  selected?: boolean;
  loading?: boolean;
  icon: React.ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    shortcut,
    variant = 'ghost',
    size = 'md',
    selected = false,
    loading = false,
    disabled = false,
    icon,
    className,
    title,
    type = 'button',
    ...rest
  },
  ref
) {
  const isBlocked = disabled || loading;
  const computedTitle = title ?? (shortcut ? `${label} (${shortcut})` : label);

  return (
    <button
      ref={ref}
      type={type}
      disabled={isBlocked}
      title={computedTitle}
      aria-label={label}
      aria-busy={loading || undefined}
      aria-pressed={rest['aria-pressed'] ?? (selected ? true : undefined)}
      data-state={loading ? 'loading' : disabled ? 'disabled' : selected ? 'selected' : 'default'}
      className={cn(
        BASE_INTERACTIVE,
        ICON_SIZE_CLASSES[size],
        getVariantClasses(variant, selected),
        '[&>svg]:w-5 [&>svg]:h-5',
        size === 'touch' && '[&>svg]:w-[22px] [&>svg]:h-[22px]',
        className
      )}
      {...rest}
    >
      {loading ? (
        <Loader2 className="w-5 h-5 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        icon
      )}
    </button>
  );
});
