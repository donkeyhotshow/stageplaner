import React, { useMemo, useState } from 'react';
import { ProductionProject } from '../types';
import { encodeCsvRow, encodeTsvRow, sanitizeExportFilename } from '../utils/spreadsheetExport';
import { computeSceneDifference } from '../utils/geometry';
import { groupSceneDifference } from '../utils/diffGrouping';
import {
  Printer,
  Copy,
  Check,
  Table,
  ArrowRight,
  FileSpreadsheet,
} from 'lucide-react';
import { Badge, Button, Dialog } from '../design-system';

interface ChangeoverScheduleModalProps {
  project: ProductionProject;
  onClose: () => void;
  onStartShift?: (sceneId: string) => void;
}

export function ChangeoverScheduleModal({
  project,
  onClose,
  onStartShift,
}: ChangeoverScheduleModalProps) {
  const [copied, setCopied] = useState(false);
  const catalogMap = useMemo(
    () => new Map(project.catalog.map((c) => [c.id, c])),
    [project.catalog]
  );

  // Compute all scene-to-scene transitions with grouped summaries
  const scheduleRows = useMemo(() => {
    return project.scenes.map((scene, idx) => {
      const prevScene = idx > 0 ? project.scenes[idx - 1] : null;
      const rawDiff = computeSceneDifference(prevScene, scene);
      const groupedDiff = groupSceneDifference(rawDiff, catalogMap);

      const transLabel =
        scene.transitionType === 'open'
          ? 'Відкрита переміна'
          : scene.transitionType === 'curtain'
          ? 'Під занавісом (Антракт)'
          : scene.transitionType === 'interlude'
          ? 'Музична інтермедія'
          : 'Затемнення (Blackout)';

      const defaultPerformer =
        scene.transitionPerformer === 'actors'
          ? 'Актори'
          : scene.transitionPerformer === 'combined'
          ? 'Монтувальники + Актори'
          : 'Монтувальна служба';

      return {
        sceneId: scene.id,
        stepNumber: idx + 1,
        fromScene: prevScene ? prevScene.number : 'Початок вистави',
        toScene: scene.number,
        sceneTitle: scene.title,
        transitionType: transLabel,
        performer: defaultPerformer,
        notes: scene.crewNotes || scene.directorNotes || '—',
        groupedDiff,
        rawDiff,
        estTimeSec: scene.changeoverDurationSec ?? (scene.durationSec
          ? Math.min(60, Math.max(10, Math.round(sc  const handleCopyTsv = async () => {
    const rows: Array<Array<string | number>> = [
      ['№', 'Звідки', 'Куди', 'Назва картини', 'Тип переміни', 'Що змінюється (декорації)', 'Хто відповідає', 'Орієнт. час (сек)', 'Вказівки'],
      ...scheduleRows.map((r) => [
        r.stepNumber, r.fromScene, r.toScene, r.sceneTitle, r.transitionType,
        r.groupedDiff.summaryText, r.performer, r.estTimeSec, r.notes,
      ]),
    ];
    try {
      await navigator.clipboard.writeText(rows.map(encodeTsvRow).join('\\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadCsv = () => {
    const rows: Array<Array<string | number>> = [
      ['№', 'Звідки', 'Куди', 'Назва картини', 'Тип переміни', 'Що змінюється', 'Хто відповідає', 'Час (с)', 'Вказівки'],
      ...scheduleRows.map((r) => [
        r.stepNumber, r.fromScene, r.toScene, r.sceneTitle, r.transitionType,
        r.groupedDiff.summaryText, r.performer, r.estTimeSec, r.notes,
      ]),
    ];
    const csv = '\\uFEFF' + rows.map(encodeCsvRow).join('\\r\\n') + '\\r\\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${sanitizeExportFilename(project.title)}_changeover_schedule.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 0);
  };er_schedule.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="2xl"
      icon={<Table />}
      title={
        <span className="flex items-center gap-2 flex-wrap">
          <span>Графік перемін декорацій</span>
          <span className="text-[var(--sc-text-muted)] font-normal">«{project.title}»</span>
        </span>
      }
      description="Зведена таблиця «Сцена → Що змінюється → Хто відповідає» для монтувальної служби та сцени"
      overlayClassName="print:p-0 print:bg-white"
      className="max-h-[92vh] print:border-none print:shadow-none print:max-w-none print:w-full print:h-auto print:max-h-none print:bg-white print:text-black"
      headerClassName="print:hidden"
      bodyClassName="p-5 print:p-0 print:overflow-visible"
      headerActions={
        <>
          <Button
            variant="outline"
            size="sm"
            leftIcon={copied ? <Check className="text-[var(--sc-accent-text)]" /> : <Copy />}
            onClick={handleCopyTsv}
            title="Скопіювати для Google Sheets / Excel (Ctrl+V у таблицю)"
          >
            {copied ? 'Скопійовано!' : 'Копіювати для Sheets'}
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<FileSpreadsheet />}
            onClick={handleDownloadCsv}
          >
            CSV
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Printer />}
            onClick={() => window.print()}
          >
            Друк / PDF
          </Button>
        </>
      }
    >
      {/* Print only banner */}
      <div className="hidden print:block mb-4 border-b border-black pb-2">
        <div className="text-[10px] uppercase font-mono font-bold">
          StageCraft Pro • Графік сценічних перемін
        </div>
        <h1 className="text-lg font-bold">
          ВИСТАВА: «{project.title}» • Режисер: {project.director}
        </h1>
        <div className="text-[11px]">
          Дата формування: {new Date().toLocaleDateString('uk-UA')}
        </div>
      </div>

      <div className="overflow-x-auto border border-[var(--sc-border)] print:border-black rounded-[6px]">
        <table className="w-full text-left text-[12px] border-collapse">
          <thead>
            <tr className="bg-[var(--sc-bg)] print:bg-slate-100 border-b border-[var(--sc-border)] print:border-black font-semibold text-[var(--sc-text-muted)] print:text-black">
              <th className="py-2.5 px-3 w-10 text-center">№</th>
              <th className="py-2.5 px-3 whitespace-nowrap">Перехід</th>
              <th className="py-2.5 px-3">Назва сцени</th>
              <th className="py-2.5 px-3">Тип переміни</th>
              <th className="py-2.5 px-3">Що змінюється (декорації)</th>
              <th className="py-2.5 px-3">Хто відповідає</th>
              <th className="py-2.5 px-3 w-16 text-center">Час</th>
              <th className="py-2.5 px-3">Примітки</th>
              {onStartShift && <th className="py-2.5 px-3 print:hidden" aria-label="Монтаж" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--sc-border-subtle)] print:divide-slate-200">
            {scheduleRows.map((row) => (
              <tr
                key={row.stepNumber}
                className="hover:bg-[var(--sc-elevated)] print:hover:bg-transparent transition-colors"
              >
                <td className="py-2.5 px-3 text-center font-bold font-mono text-[var(--sc-accent-text)] print:text-black">
                  {row.stepNumber}
                </td>
                <td className="py-2.5 px-3 whitespace-nowrap">
                  <div className="flex items-center gap-1 font-mono text-[11px]">
                    <span className="text-[var(--sc-text-muted)] print:text-slate-700">
                      {row.fromScene}
                    </span>
                    <ArrowRight className="w-3 h-3 text-[var(--sc-text-subtle)]" />
                    <span className="font-bold text-[var(--sc-text)] print:text-black">
                      {row.toScene}
                    </span>
                  </div>
                </td>
                <td className="py-2.5 px-3 font-medium text-[var(--sc-text)] print:text-black">
                  {row.sceneTitle}
                </td>
                <td className="py-2.5 px-3 text-[var(--sc-text-muted)] print:text-slate-800">
                  <Badge variant="neutral" size="sm" className="print:border-none print:bg-transparent">
                    {row.transitionType}
                  </Badge>
                </td>
                <td className="py-2.5 px-3">
                  <div className="font-medium text-[var(--sc-text)] print:text-black">
                    {row.groupedDiff.summaryText}
                  </div>
                  {(row.groupedDiff.added.length > 0 || row.groupedDiff.removed.length > 0) && (
                    <div className="flex flex-wrap gap-1 mt-1 font-mono text-[10px]">
                      {row.groupedDiff.added.map((a) => (
                        <Badge
                          key={a.name}
                          variant="accent"
                          size="sm"
                          mono
                          className="print:border-none print:bg-transparent print:text-black"
                        >
                          +{a.count} {a.name}
                        </Badge>
                      ))}
                      {row.groupedDiff.removed.map((r) => (
                        <Badge
                          key={r.name}
                          variant="danger"
                          size="sm"
                          mono
                          className="print:border-none print:bg-transparent print:text-black"
                        >
                          –{r.count} {r.name}
                        </Badge>
                      ))}
                    </div>
                  )}
                </td>
                <td className="py-2.5 px-3 font-medium text-[var(--sc-accent-text)] print:text-black">
                  {row.performer}
                </td>
                <td className="py-2.5 px-3 text-center font-mono text-[var(--sc-text-muted)] print:text-black">
                  ~{row.estTimeSec}с
                </td>
                <td className="py-2.5 px-3 text-[var(--sc-text-muted)] print:text-slate-600 text-[11px] max-w-xs truncate">
                  {row.notes}
                </td>
                {onStartShift && (
                  <td className="py-2 px-3 print:hidden">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => onStartShift(row.sceneId)}
                      title="Відкрити покроковий чек-лист цієї переміни"
                    >
                      Монтаж
                    </Button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Dialog>
  );
}
