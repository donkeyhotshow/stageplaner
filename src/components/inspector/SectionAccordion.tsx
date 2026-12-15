import React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { InspectorSectionId } from '../../hooks/useInspectorSections';

export interface SectionAccordionProps {
  id: InspectorSectionId;
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  isOpen: boolean;
  onToggle: (id: InspectorSectionId) => void;
  badge?: React.ReactNode;
  children: React.ReactNode;
}

export function SectionAccordion({
  id,
  title,
  icon: Icon,
  isOpen,
  onToggle,
  badge,
  children,
}: SectionAccordionProps) {
  return (
    <section className="rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)]/40 overflow-hidden">
      <button
        type="button"
        onClick={() => onToggle(id)}
        aria-expanded={isOpen}
        className="w-full h-8 px-2.5 flex items-center justify-between gap-2 bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-left cursor-pointer transition-colors"
      >
        <span className="flex items-center gap-1.5 min-w-0">
          {isOpen ? (
            <ChevronDown className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
          ) : (
            <ChevronRight className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
          )}
          <Icon className="w-3.5 h-3.5 text-[var(--sc-text-muted)] shrink-0" />
          <span className="text-[11px] font-semibold text-[var(--sc-text)] truncate">
            {title}
          </span>
        </span>
        {badge && <span className="shrink-0 tabular-nums">{badge}</span>}
      </button>
      {isOpen && (
        <div className="p-2.5 space-y-2.5 border-t border-[var(--sc-border)]">{children}</div>
      )}
    </section>
  );
}
