import React from 'react';
import { RotateCcw, Trash2, AlertTriangle, Clock } from 'lucide-react';
import { DirtySessionRecord } from '../types/storage';
import { Button, Dialog } from '../design-system';

interface RecoveryPromptModalProps {
  record: DirtySessionRecord | null;
  onRestore: () => void;
  onDiscard: () => void;
}

export function RecoveryPromptModal({
  record,
  onRestore,
  onDiscard,
}: RecoveryPromptModalProps) {
  if (!record) return null;

  const savedAtLabel = new Date(record.lastSavedAt).toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  return (
    <Dialog
      open={Boolean(record)}
      onClose={onDiscard}
      size="md"
      icon={<AlertTriangle className="text-[var(--sc-warning-text)]" />}
      title="Виявлено незавершений сеанс роботи"
      description="Попередня сесія завершилась без остаточного збереження. Ви можете відновити останній автознімок."
      footer={
        <>
          <Button variant="outline" size="md" leftIcon={<Trash2 />} onClick={onDiscard}>
            Почати заново
          </Button>
          <Button variant="primary" size="md" leftIcon={<RotateCcw />} onClick={onRestore}>
            Відновити сесію
          </Button>
        </>
      }
    >
      <div className="p-3 rounded-[6px] bg-[var(--sc-bg)] border border-[var(--sc-border)] space-y-1">
        <div className="text-[13px] font-semibold text-[var(--sc-text)]">
          {record.project.title || 'Без назви'}
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-[var(--sc-text-muted)] font-mono">
          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Знімок від {savedAtLabel} · {record.project.scenes.length} сцен</span>
        </div>
      </div>
    </Dialog>
  );
}
