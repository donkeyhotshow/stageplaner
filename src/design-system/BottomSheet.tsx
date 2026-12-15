import React, { useEffect, useId } from 'react';
import { ChevronDown, ChevronUp, X } from 'lucide-react';
import { IconButton } from './Button';
import { cn } from './cn';

export type BottomSheetSnap = 'mini' | 'medium' | 'full';

export interface BottomSheetProps {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  snapPoint?: BottomSheetSnap;
  onSnapPointChange?: (snap: BottomSheetSnap) => void;
  children: React.ReactNode;
  className?: string;
}

const SNAP_HEIGHTS: Record<BottomSheetSnap, string> = {
  mini: 'h-[160px]',
  medium: 'h-[52vh]',
  full: 'h-[86vh]',
};

export function BottomSheet({
  open,
  onClose,
  title,
  snapPoint = 'medium',
  onSnapPointChange,
  children,
  className,
}: BottomSheetProps) {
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

  const cycleUp = () => {
    if (!onSnapPointChange) return;
    if (snapPoint === 'mini') onSnapPointChange('medium');
    else if (snapPoint === 'medium') onSnapPointChange('full');
  };

  const cycleDown = () => {
    if (!onSnapPointChange) return;
    if (snapPoint === 'full') onSnapPointChange('medium');
    else if (snapPoint === 'medium') onSnapPointChange('mini');
    else onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[var(--sc-overlay-scrim)]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          'w-full max-w-2xl rounded-t-[8px] border-t border-x border-[var(--sc-border)]',
          'bg-[var(--sc-surface)] text-[var(--sc-text)] flex flex-col safe-bottom',
          'shadow-[0_-8px_24px_rgba(0,0,0,0.24)] transition-[height] duration-150',
          SNAP_HEIGHTS[snapPoint],
          className
        )}
      >
        <div className="flex flex-col border-b border-[var(--sc-border)] shrink-0">
          <div className="flex justify-center pt-2 pb-1">
            <div className="w-10 h-1 rounded-[4px] bg-[var(--sc-border)]" aria-hidden="true" />
          </div>
          <div className="px-3 pb-2 flex items-center justify-between gap-2">
            <h2 id={titleId} className="text-[14px] font-semibold text-[var(--sc-text)] truncate">
              {title}
            </h2>
            <div className="flex items-center gap-1">
              {onSnapPointChange && (
                <>
                  <IconButton
                    label="Розгорнути лист"
                    icon={<ChevronUp />}
                    size="touch"
                    variant="ghost"
                    disabled={snapPoint === 'full'}
                    onClick={cycleUp}
                  />
                  <IconButton
                    label="Згорнути лист"
                    icon={<ChevronDown />}
                    size="touch"
                    variant="ghost"
                    onClick={cycleDown}
                  />
                </>
              )}
              <IconButton
                label="Закрити лист"
                icon={<X />}
                size="touch"
                variant="ghost"
                onClick={onClose}
              />
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-3 text-[13px]">{children}</div>
      </div>
    </div>
  );
}
