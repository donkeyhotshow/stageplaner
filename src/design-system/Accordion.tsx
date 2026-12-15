import React, { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from './cn';

export interface AccordionItemProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  defaultOpen?: boolean;
  open?: boolean;
  onToggle?: (open: boolean) => void;
  children: React.ReactNode;
  className?: string;
}

export function AccordionItem({
  title,
  subtitle,
  icon,
  defaultOpen = false,
  open: controlledOpen,
  onToggle,
  children,
  className,
}: AccordionItemProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const contentId = useId();
  const triggerId = useId();

  const toggle = () => {
    const next = !isOpen;
    if (!isControlled) setUncontrolledOpen(next);
    onToggle?.(next);
  };

  return (
    <div className={cn('border-b border-[var(--sc-border-subtle)] last:border-b-0', className)}>
      <button
        id={triggerId}
        type="button"
        aria-expanded={isOpen}
        aria-controls={contentId}
        onClick={toggle}
        className={cn(
          'w-full min-h-[36px] py-2 px-3 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer select-none',
          'hover:bg-[var(--sc-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[var(--sc-focus-ring)]'
        )}
      >
        <span className="flex items-center gap-2 min-w-0">
          {icon && (
            <span className="text-[var(--sc-text-muted)] [&>svg]:w-[18px] [&>svg]:h-[18px] shrink-0">
              {icon}
            </span>
          )}
          <span className="text-[13px] font-semibold text-[var(--sc-text)] truncate">{title}</span>
          {subtitle && (
            <span className="text-[11px] font-mono text-[var(--sc-text-subtle)] shrink-0">
              {subtitle}
            </span>
          )}
        </span>
        <ChevronDown
          className={cn(
            'w-4 h-4 text-[var(--sc-text-muted)] shrink-0 transition-transform duration-150',
            isOpen && 'rotate-180'
          )}
          aria-hidden="true"
        />
      </button>
      {isOpen && (
        <div id={contentId} role="region" aria-labelledby={triggerId} className="px-3 pb-3 pt-1">
          {children}
        </div>
      )}
    </div>
  );
}

export interface AccordionProps {
  children: React.ReactNode;
  className?: string;
}

export function Accordion({ children, className }: AccordionProps) {
  return (
    <div
      className={cn(
        'border border-[var(--sc-border)] rounded-[6px] bg-[var(--sc-surface)] overflow-hidden',
        className
      )}
    >
      {children}
    </div>
  );
}
