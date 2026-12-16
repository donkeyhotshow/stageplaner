import React, { useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  X,
} from 'lucide-react';

export type SafetyLevel = 'ok' | 'warning' | 'critical';

export interface SafetyAlertItem {
  id: string;
  level: Exclude<SafetyLevel, 'ok'>;
  title: string;
  detail?: string;
}

interface MobileSafetyIndicatorProps {
  alerts: SafetyAlertItem[];
  level: SafetyLevel;
}

export function MobileSafetyIndicator({ alerts, level }: MobileSafetyIndicatorProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const statusLabel =
    level === 'critical' ? 'Критичне зауваження' : level === 'warning' ? 'Є зауваження' : 'Безпека в нормі';
  const OrbIcon =
    level === 'critical' ? AlertCircle : level === 'warning' ? AlertTriangle : CheckCircle2;

  return (
    <div className="fixed right-3 top-[calc(env(safe-area-inset-top,0px)+56px)] z-40 min-[1024px]:hidden">
      <button
        type="button"
        id="canvas-mobile-safety-alert"
        className={`flex h-12 min-w-12 items-center justify-center gap-1 rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface)]/95 px-2 text-[var(--sc-text)] shadow-lg backdrop-blur-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
          level === 'critical' ? 'animate-pulse border-[var(--sc-danger-border)] text-[var(--sc-danger-text)]' : ''
        }`}
        onClick={() => setIsExpanded((expanded) => !expanded)}
        aria-label={`${statusLabel}, ${alerts.length} повідомлень`}
        aria-expanded={isExpanded}
      >
        <OrbIcon className="h-5 w-5" />
        {alerts.length > 0 && (
          <span className="min-w-5 rounded-full bg-[var(--sc-accent-solid)] px-1 text-center text-[10px] font-bold text-[var(--sc-accent-contrast)]">
            {alerts.length}
          </span>
        )}
        <ChevronDown className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
      </button>

      {isExpanded && (
        <section
          id="canvas-mobile-safety-popover"
          className="absolute right-0 top-14 w-[min(88vw,340px)] overflow-hidden rounded-2xl border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-xl"
          aria-label="Стан безпеки сцени"
        >
          <header className="flex items-center justify-between gap-3 border-b border-[var(--sc-border)] px-3 py-2.5">
            <div className="flex items-center gap-2 text-sm font-semibold">
              <OrbIcon className="h-4 w-4" />
              <span>{statusLabel}</span>
            </div>
            <button
              type="button"
              className="flex h-11 w-11 items-center justify-center rounded-xl text-[var(--sc-text-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
              onClick={() => setIsExpanded(false)}
              aria-label="Закрити повідомлення безпеки"
            >
              <X className="h-4 w-4" />
            </button>
          </header>
          {alerts.length === 0 ? (
            <p className="px-3 py-4 text-sm text-[var(--sc-text-muted)]">Зауважень до сцени немає.</p>
          ) : (
            <ul className="max-h-[min(50dvh,360px)] space-y-1 overflow-y-auto p-2">
              {alerts.map((alert) => {
                const AlertIcon = alert.level === 'critical' ? AlertCircle : AlertTriangle;
                return (
                  <li
                    key={alert.id}
                    className="flex gap-2 rounded-xl bg-[var(--sc-elevated)] p-2.5 text-sm"
                  >
                    <AlertIcon
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        alert.level === 'critical'
                          ? 'text-[var(--sc-danger-text)]'
                          : 'text-[var(--sc-warning-text)]'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="font-medium">{alert.title}</p>
                      {alert.detail && (
                        <p className="mt-0.5 text-xs text-[var(--sc-text-muted)]">{alert.detail}</p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
