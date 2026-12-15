import React from 'react';
import { History, RotateCcw } from 'lucide-react';
import { PlacementChangeLogEntry, SceneryItem, StagePlacement } from '../../types';
import { triggerHaptic } from '../../utils/CollisionEngine';

export interface HistoryInspectorPanelProps {
  selectedPlacement: StagePlacement | null;
  catalogItem: SceneryItem | null;
  isLocked: boolean;
  objectChangeLogs?: Record<string, PlacementChangeLogEntry[]>;
  onRevertChangeLog?: (instanceId: string, entryId: string) => void;
}

export function HistoryInspectorPanel({
  selectedPlacement,
  catalogItem,
  isLocked,
  objectChangeLogs,
  onRevertChangeLog,
}: HistoryInspectorPanelProps) {
  return (
    <div id="inspector-history-panel" className="space-y-2.5">
      {!selectedPlacement ? (
        <div className="py-10 px-4 text-center rounded-[6px] border border-dashed border-[var(--sc-border)] bg-[var(--sc-elevated)] space-y-2">
          <History className="w-5 h-5 mx-auto text-[var(--sc-text-muted)]" />
          <div className="font-semibold text-[12px] text-[var(--sc-text)]">
            Оберіть об’єкт на планшеті
          </div>
          <p className="text-[11px] text-[var(--sc-text-muted)]">
            Журнал змін координат, кута повороту, висоти та Z-індексу з можливістю відкату.
          </p>
        </div>
      ) : (
        (() => {
          const entries = [
            ...(objectChangeLogs?.[selectedPlacement.instanceId] ?? []),
          ].reverse();
          return (
            <>
              <div className="flex items-center justify-between pb-2 border-b border-[var(--sc-border)]">
                <div className="min-w-0">
                  <span className="font-semibold text-[12px] block truncate text-[var(--sc-text)]">
                    {selectedPlacement.name || catalogItem?.name || 'Об’єкт'}
                  </span>
                  <span className="text-[10px] text-[var(--sc-text-muted)] tabular-nums">
                    Записів журналу: {entries.length}
                  </span>
                </div>
                <History className="w-4 h-4 text-[var(--sc-text-muted)] shrink-0" />
              </div>

              {entries.length === 0 ? (
                <div className="p-4 rounded-[6px] border border-dashed border-[var(--sc-border)] text-center text-[11px] text-[var(--sc-text-muted)]">
                  У цій картині ще не зафіксовано змін вибраного об’єкта.
                </div>
              ) : (
                <div className="divide-y divide-[var(--sc-border)] border-t border-b border-[var(--sc-border)]">
                  {entries.map((entry) => {
                    const canRevert =
                      !isLocked &&
                      Object.keys(entry.prevState || {}).length > 0 &&
                      Boolean(onRevertChangeLog);
                    return (
                      <div key={entry.id} className="py-2 space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <span className="text-[10px] font-mono uppercase block text-[var(--sc-text-subtle)]">
                              {entry.action}
                            </span>
                            <p className="text-[12px] font-medium leading-snug text-[var(--sc-text)]">
                              {entry.summary}
                            </p>
                          </div>
                          <span className="text-[10px] font-mono tabular-nums shrink-0 text-[var(--sc-text-muted)]">
                            {new Date(entry.timestamp).toLocaleTimeString('uk-UA', {
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit',
                            })}
                          </span>
                        </div>

                        {canRevert && (
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={() => {
                                onRevertChangeLog?.(selectedPlacement.instanceId, entry.id);
                                triggerHaptic(10);
                              }}
                              className="h-7 px-2.5 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3 text-[var(--sc-accent-text)]" />
                              <span>Відкотити</span>
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          );
        })()
      )}
    </div>
  );
}
