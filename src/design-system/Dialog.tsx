import React, { useId } from 'react';
import { X } from 'lucide-react';
import { IconButton } from './Button';
import { cn } from './cn';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: React.ReactNode;
  headerActions?: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
  dismissible?: boolean;
  overlayClassName?: string;
  headerClassName?: string;
  bodyClassName?: string;
}

const SIZE_CLASSES: Record<NonNullable<DialogProps['size']>, string> = {
  sm: 'max-w-sm',
  md: 'max-w-md',
  lg: 'max-w-2xl',
  xl: 'max-w-4xl',
  '2xl': 'max-w-5xl',
};

export function Dialog({
  open,
  onClose,
  title,
  description,
  icon,
  headerActions,
  size = 'md',
  children,
  footer,
  className,
  dismissible = true,
  overlayClassName,
  headerClassName,
  bodyClassName,
}: DialogProps) {
  const titleId = useId();
  const descId = useId();

  useEscapeLayer(open && dismissible, ESCAPE_PRIORITY.MODAL, onClose, `dialog-${titleId}`);

  if (!open) return null;

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[var(--sc-overlay-scrim)]',
        overlayClassName
      )}
      onMouseDown={(e) => {
        if (dismissible && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        className={cn(
          'w-full rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)]',
          'shadow-[0_12px_32px_rgba(0,0,0,0.28)] max-h-[90vh] flex flex-col overflow-hidden',
          SIZE_CLASSES[size],
          className
        )}
      >
        <div
          className={cn(
            'flex items-start justify-between gap-3 px-4 py-3 border-b border-[var(--sc-border)] shrink-0',
            headerClassName
          )}
        >
          <div className="flex items-start gap-2.5 min-w-0">
            {icon && (
              <div
                className="w-8 h-8 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] flex items-center justify-center text-[var(--sc-accent-text)] shrink-0 [&>svg]:w-[18px] [&>svg]:h-[18px]"
                aria-hidden="true"
              >
                {icon}
              </div>
            )}
            <div className="min-w-0">
              <h2 id={titleId} className="text-[14px] font-semibold text-[var(--sc-text)] leading-snug">
                {title}
              </h2>
              {description && (
                <p id={descId} className="text-[12px] text-[var(--sc-text-muted)] mt-0.5 leading-snug">
                  {description}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            {headerActions}
            {dismissible && (
              <IconButton
                label="Закрити"
                icon={<X />}
                size="sm"
                variant="ghost"
                onClick={onClose}
              />
            )}
          </div>
        </div>

        <div className={cn('flex-1 overflow-y-auto p-4 text-[13px]', bodyClassName)}>{children}</div>

        {footer && (
          <div className="flex items-center justify-end gap-2 px-4 py-3 border-t border-[var(--sc-border)] bg-[var(--sc-bg)] shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
