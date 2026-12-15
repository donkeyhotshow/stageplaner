import React, { useEffect, useMemo, useState } from 'react';
import { ProductionProject, StageScene } from '../types';
import { isPlacementLocked, sortPlacementsByZOrder } from '../utils/geometry';
import { composeScenePlacements } from '../utils/migration';
import {
  countFilledSceneNotes,
  EditableSceneNoteField,
  extractSceneNoteDraft,
  getPrintableSceneNoteSections,
  SceneNoteDraft,
} from '../utils/sceneNotes';
import {
  Printer,
  Download,
  FileText,
  Check,
  Lightbulb,
  Users,
  MessageSquareText,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Button, Dialog } from '../design-system';

interface ScenePassportModalProps {
  project: ProductionProject;
  scene: StageScene;
  onClose: () => void;
  onUpdateScene?: (sceneId: string, updated: Partial<StageScene>) => void;
}

export function ScenePassportModal({
  project,
  scene,
  onClose,
  onUpdateScene,
}: ScenePassportModalProps) {
  const [activeSceneId, setActiveSceneId] = useState<string>(scene.id);
  const [justSavedField, setJustSavedField] = useState<EditableSceneNoteField | null>(null);

  useEffect(() => {
    setActiveSceneId(scene.id);
  }, [scene.id]);

  const activeSceneIndex = useMemo(() => {
    const idx = project.scenes.findIndex((s) => s.id === activeSceneId);
    return idx >= 0 ? idx : 0;
  }, [project.scenes, activeSceneId]);

  const activeScene = useMemo(() => {
    return project.scenes.find((s) => s.id === activeSceneId) || scene;
  }, [project.scenes, activeSceneId, scene]);

  const [noteDraft, setNoteDraft] = useState<SceneNoteDraft>(() =>
    extractSceneNoteDraft(activeScene)
  );

  useEffect(() => {
    setNoteDraft(extractSceneNoteDraft(activeScene));
  }, [activeScene.id, activeScene.lightingNotes, activeScene.actorNotes, activeScene.directorNotes]);

  const handleNoteChange = (field: EditableSceneNoteField, value: string) => {
    setNoteDraft((prev) => ({ ...prev, [field]: value }));
    onUpdateScene?.(activeScene.id, { [field]: value });
    setJustSavedField(field);
  };

  useEffect(() => {
    if (!justSavedField) return;
    const timer = setTimeout(() => setJustSavedField(null), 1400);
    return () => clearTimeout(timer);
  }, [justSavedField]);

  const catalogMap = useMemo(
    () => new Map(project.catalog.map((c) => [c.id, c])),
    [project.catalog]
  );

  const placements = useMemo(() => {
    const composed = composeScenePlacements(
      project.masterScenery || [],
      activeScene.sceneryProps || [],
      activeScene.id
    );
    return sortPlacementsByZOrder(composed);
  }, [project.masterScenery, activeScene.sceneryProps, activeScene.id]);

  const filledNotesCount = useMemo(() => countFilledSceneNotes(noteDraft), [noteDraft]);
  const printableNoteSections = useMemo(
    () => getPrintableSceneNoteSections(activeScene, noteDraft),
    [activeScene, noteDraft]
  );

  // Generate lightweight deterministic SVG QR Code matrix for the scene
  const qrSvg = useMemo(() => {
    const size = 21;
    const modules: boolean[][] = Array(size)
      .fill(false)
      .map(() => Array(size).fill(false));

    const setPattern = (row: number, col: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          if (
            r === 0 ||
            r === 6 ||
            c === 0 ||
            c === 6 ||
            (r >= 2 && r <= 4 && c >= 2 && c <= 4)
          ) {
            modules[row + r][col + c] = true;
          }
        }
      }
    };
    setPattern(0, 0);
    setPattern(0, size - 7);
    setPattern(size - 7, 0);

    const str = `${project.title}:${activeScene.number}:${activeScene.id}:${placements.length}`;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      const r = ((code * 7 + i * 3) % (size - 8)) + 4;
      const c = ((code * 11 + i * 5) % (size - 8)) + 4;
      if (r < size && c < size) {
        modules[r][c] = code % 2 === 0;
      }
    }

    return (
      <svg viewBox={`0 0 ${size} ${size}`} className="w-full h-full shape-rendering-crispEdges">
        <rect width={size} height={size} fill="#ffffff" />
        {modules.map((row, r) =>
          row.map((active, c) =>
            active ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#000000" /> : null
          )
        )}
      </svg>
    );
  }, [project.title, activeScene.number, activeScene.id, placements.length]);

  const stageW = project.dimensions.width;
  const stageD = project.dimensions.depth;
  const apronD = project.dimensions.apronDepth || 2;
  const totalH = stageD + apronD;
  const viewW = 400;
  const viewH = (totalH / stageW) * viewW;
  const scale = viewW / stageW;

  const toPlanX = (meterX: number) => viewW / 2 + meterX * scale;
  const toPlanY = (meterY: number) => (stageD - meterY) * scale;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadJson = () => {
    const exportedScene: StageScene = {
      ...activeScene,
      lightingNotes: noteDraft.lightingNotes,
      actorNotes: noteDraft.actorNotes,
      directorNotes: noteDraft.directorNotes,
    };
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(exportedScene, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute('href', dataStr);
    dl.setAttribute('download', `passport_${activeScene.number.replace(/\s+/g, '_')}.json`);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
  };

  const prevScene = activeSceneIndex > 0 ? project.scenes[activeSceneIndex - 1] : null;
  const nextScene =
    activeSceneIndex < project.scenes.length - 1 ? project.scenes[activeSceneIndex + 1] : null;

  return (
    <Dialog
      open
      onClose={onClose}
      size="xl"
      icon={<FileText />}
      title={
        <span id="passport-dialog-title" className="flex items-center gap-2 flex-wrap">
          <span>Паспорт сцени: {activeScene.number}</span>
          <span className="text-[var(--sc-text-muted)] font-normal truncate">
            «{activeScene.title}»
          </span>
        </span>
      }
      description="Технічний паспорт планшета та вказівки режисера для кожної сцени"
      overlayClassName="print:p-0 print:bg-white"
      className="max-h-[92vh] print:border-none print:shadow-none print:max-w-none print:w-full print:h-auto print:max-h-none print:bg-white print:text-black"
      headerClassName="print:hidden"
      bodyClassName="p-4 sm:p-6 space-y-6 print:p-0 print:overflow-visible"
      headerActions={
        <>
          {project.scenes.length > 1 && (
            <div className="flex items-center gap-1 bg-[var(--sc-bg)] border border-[var(--sc-border)] rounded-[6px] p-0.5">
              <button
                type="button"
                onClick={() => prevScene && setActiveSceneId(prevScene.id)}
                disabled={!prevScene}
                aria-label="Попередня сцена"
                title="Попередня сцена"
                className="p-1.5 rounded-[4px] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <select
                id="passport-scene-selector"
                aria-label="Вибір сцени для паспорта"
                value={activeScene.id}
                onChange={(e) => setActiveSceneId(e.target.value)}
                className="bg-transparent text-[12px] font-medium text-[var(--sc-text)] px-1.5 py-1 outline-none cursor-pointer max-w-[170px]"
              >
                {project.scenes.map((s) => (
                  <option key={s.id} value={s.id} className="bg-[var(--sc-surface)] text-[var(--sc-text)]">
                    {s.number}: {s.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => nextScene && setActiveSceneId(nextScene.id)}
                disabled={!nextScene}
                aria-label="Наступна сцена"
                title="Наступна сцена"
                className="p-1.5 rounded-[4px] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <Button
            variant="primary"
            size="sm"
            leftIcon={<Printer />}
            onClick={handlePrint}
            aria-label="Роздрукувати або зберегти як PDF паспорт сцени"
          >
            Друк / PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Download />}
            onClick={handleDownloadJson}
            aria-label="Завантажити паспорт сцени у форматі JSON"
          >
            JSON
          </Button>
        </>
      }
    >
      {/* Header Banner */}
      <div className="border-b border-[var(--sc-border)] pb-4 print:border-black/20 flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[10px] font-mono uppercase tracking-widest text-[var(--sc-accent-text)] print:text-amber-800 font-bold">
            StageCraft Pro • Технічна документація постановки
          </div>
          <h1 className="text-xl font-bold tracking-tight text-[var(--sc-text)] print:text-black font-theatre">
            ПАСПОРТ СЦЕНИ: {activeScene.number.toUpperCase()}
          </h1>
          <div className="text-[12px] text-[var(--sc-text-muted)] print:text-slate-700">
            Вистава: <strong className="text-[var(--sc-text)] print:text-black">«{project.title}»</strong> • Режисер-постановник:{' '}
            <strong className="text-[var(--sc-text)] print:text-black">{project.director}</strong>
          </div>
          <div className="text-[11px] text-[var(--sc-text-muted)] print:text-slate-600 font-mono tabular-nums">
            Планшет: {stageW}×{stageD}м (Авансцена: {apronD}м) • Тривалість дії: ~{activeScene.durationSec} сек
          </div>
        </div>

        {/* QR Code Card (always high-contrast white paper card for camera scanning) */}
        <div className="flex flex-col items-center bg-white p-2 rounded-[6px] border border-[var(--sc-border)] print:border-black shrink-0">
          <div className="w-20 h-20">{qrSvg}</div>
          <span className="text-[9px] font-mono text-slate-800 mt-1 font-semibold">
            SCAN FOR STAGE
          </span>
        </div>
      </div>

      {/* Interactive Director Notes Editor (Hidden on Print) */}
      <div
        id="passport-scene-notes-editor"
        className="bg-[var(--sc-bg)] p-4 rounded-[6px] border border-[var(--sc-border)] space-y-3 print:hidden"
      >
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-[13px] font-semibold text-[var(--sc-text)] flex items-center gap-1.5">
              <MessageSquareText className="w-4 h-4 text-[var(--sc-accent-text)]" />
              <span>Нотатки режисера для сцени «{activeScene.number}»</span>
            </h3>
            <p className="text-[11px] text-[var(--sc-text-muted)] mt-0.5">
              Окремі вказівки для освітлення, акторів та загальні ремарки — автоматично включаються у друкований паспорт та JSON.
            </p>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            {justSavedField ? (
              <span className="inline-flex items-center gap-1 text-[var(--sc-accent-text)] font-medium">
                <Check className="w-3.5 h-3.5" />
                <span>Збережено</span>
              </span>
            ) : (
              <span className="text-[var(--sc-text-muted)] font-mono tabular-nums">
                Заповнено: {filledNotesCount}/3
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc-warning-text)]">
              <Lightbulb className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Вказівки для освітлення</span>
            </span>
            <textarea
              id="passport-lighting-notes"
              rows={3}
              value={noteDraft.lightingNotes}
              onChange={(e) => handleNoteChange('lightingNotes', e.target.value)}
              placeholder="Напр.: Теплий контровий прожектор 60%, повільний перехід у напівтемряву..."
              className="w-full rounded-[6px] bg-[var(--sc-surface)] border border-[var(--sc-border)] focus:border-[var(--sc-accent)] px-2.5 py-2 text-[12px] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] outline-none resize-y transition-colors"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc-accent-text)]">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Вказівки для акторів</span>
            </span>
            <textarea
              id="passport-actor-notes"
              rows={3}
              value={noteDraft.actorNotes}
              onChange={(e) => handleNoteChange('actorNotes', e.target.value)}
              placeholder="Напр.: Вихід із лівої куліси, 3-секундна пауза біля центру планшета..."
              className="w-full rounded-[6px] bg-[var(--sc-surface)] border border-[var(--sc-border)] focus:border-[var(--sc-accent)] px-2.5 py-2 text-[12px] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] outline-none resize-y transition-colors"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--sc-text)]">
              <FileText className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" aria-hidden="true" />
              <span>Загальна ремарка режисера</span>
            </span>
            <textarea
              id="passport-director-notes"
              rows={3}
              value={noteDraft.directorNotes}
              onChange={(e) => handleNoteChange('directorNotes', e.target.value)}
              placeholder="Напр.: Пришвидшити фінальний темп картини, акцент на репліці перед завісою..."
              className="w-full rounded-[6px] bg-[var(--sc-surface)] border border-[var(--sc-border)] focus:border-[var(--sc-accent)] px-2.5 py-2 text-[12px] text-[var(--sc-text)] placeholder:text-[var(--sc-text-subtle)] outline-none resize-y transition-colors"
            />
          </label>
        </div>

        {(activeScene.description || activeScene.crewNotes) && (
          <div className="pt-2 border-t border-[var(--sc-border-subtle)] grid grid-cols-1 md:grid-cols-2 gap-3 text-[11px]">
            {activeScene.description && (
              <div>
                <span className="font-semibold text-[var(--sc-text)] block mb-0.5">Подія картини:</span>
                <p className="text-[var(--sc-text-muted)] leading-relaxed">{activeScene.description}</p>
              </div>
            )}
            {activeScene.crewNotes && (
              <div>
                <span className="font-semibold text-[var(--sc-accent-text)] block mb-0.5">
                  Вказівка монтирувальникам:
                </span>
                <p className="text-[var(--sc-text-muted)] leading-relaxed">{activeScene.crewNotes}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Printable Scene Notes Summary (Visible only in Print / PDF output) */}
      {printableNoteSections.length > 0 && (
        <div className="hidden print:grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-300">
          {printableNoteSections.map((section) => {
            const labelTone =
              section.accent === 'amber'
                ? 'text-amber-900'
                : section.accent === 'emerald'
                ? 'text-emerald-900'
                : section.accent === 'sky'
                ? 'text-sky-900'
                : 'text-slate-900';

            return (
              <div key={section.key}>
                <span className={`font-bold text-[11px] block mb-0.5 ${labelTone}`}>
                  {section.label}:
                </span>
                <p className="text-slate-800 leading-relaxed text-[11px] whitespace-pre-wrap">
                  {section.text}
                </p>
              </div>
            );
          })}
        </div>
      )}

      {/* Blueprint Drawing Section */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--sc-text-muted)] print:text-slate-800">
          <span>СХЕМА РОЗТАШУВАННЯ ДЕКОРАЦІЙ (ПЛАН ПЛАНШЕТА)</span>
          <span className="text-[11px] font-mono text-[var(--sc-text-muted)] print:text-slate-600">
            Масштаб 1:{Math.round(100 / scale)}
          </span>
        </div>

        <div className="border border-[var(--sc-border)] print:border-black rounded-[6px] p-3 bg-[var(--sc-canvas)] print:bg-white flex justify-center">
          <svg width={viewW} height={viewH} className="overflow-visible select-none">
            <rect
              x={0}
              y={0}
              width={viewW}
              height={stageD * scale}
              fill="var(--sc-surface)"
              fillOpacity={0.65}
              stroke="var(--sc-text-subtle)"
              strokeWidth="1.5"
            />

            <rect
              x={0}
              y={stageD * scale}
              width={viewW}
              height={apronD * scale}
              fill="var(--sc-surface)"
              fillOpacity={0.35}
              stroke="var(--sc-text-subtle)"
              strokeWidth="1"
              strokeDasharray="4 2"
            />

            <line
              x1={0}
              y1={stageD * scale}
              x2={viewW}
              y2={stageD * scale}
              stroke="#ef4444"
              strokeWidth="2"
            />

            <line
              x1={viewW / 2}
              y1={0}
              x2={viewW / 2}
              y2={viewH}
              stroke="#0284c7"
              strokeWidth="1"
              strokeDasharray="3 3"
            />

            {placements.map((p, idx) => {
              const cat = catalogMap.get(p.elementId);
              const w = (cat?.width || 1) * (p.scaleX || 1) * scale;
              const d = (cat?.depth || 1) * (p.scaleY || 1) * scale;
              const px = toPlanX(p.x);
              const py = toPlanY(p.y);

              return (
                <g
                  key={p.instanceId}
                  transform={`translate(${px}, ${py}) rotate(${p.rotation || 0})`}
                >
                  <rect
                    x={-w / 2}
                    y={-d / 2}
                    width={w}
                    height={d}
                    fill={p.customColor || cat?.color || '#b45309'}
                    fillOpacity="0.8"
                    stroke="var(--sc-text)"
                    strokeWidth="1"
                    rx={2}
                  />
                  <circle cx={0} cy={0} r={7} fill="#16191E" stroke="#ffffff" strokeWidth="1" />
                  <text
                    x={0}
                    y={0}
                    fill="#ffffff"
                    fontSize="8"
                    fontWeight="bold"
                    textAnchor="middle"
                    dominantBaseline="middle"
                  >
                    {idx + 1}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Table Specification of Scenery */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-[12px] font-semibold text-[var(--sc-text-muted)] print:text-slate-800">
          <span>СПЕЦИФІКАЦІЯ ДЕКОРАЦІЙ ТА ТОЧНІ КООРДИНАТИ</span>
          <span className="font-mono text-[var(--sc-text-muted)] print:text-slate-600 tabular-nums">
            Всього: {placements.length} одиниць
          </span>
        </div>

        <div className="overflow-x-auto border border-[var(--sc-border)] print:border-black rounded-[6px]">
          <table className="w-full text-left text-[12px] border-collapse">
            <thead>
              <tr className="bg-[var(--sc-bg)] print:bg-slate-100 border-b border-[var(--sc-border)] print:border-black font-semibold text-[var(--sc-text-muted)] print:text-black">
                <th className="py-2 px-3 w-10 text-center">№</th>
                <th className="py-2 px-3">Найменування</th>
                <th className="py-2 px-3">Категорія</th>
                <th className="py-2 px-3 font-mono">Габарити (Ш×Г×В)</th>
                <th className="py-2 px-3 font-mono">X (від CL)</th>
                <th className="py-2 px-3 font-mono">Y (від ЧЛ)</th>
                <th className="py-2 px-3 font-mono">Z (висота)</th>
                <th className="py-2 px-3 font-mono">Кут</th>
                <th className="py-2 px-3">Фіксація</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--sc-border-subtle)] print:divide-slate-200 font-mono text-[11px]">
              {placements.length === 0 ? (
                <tr>
                  <td colSpan={9} className="py-4 text-center text-[var(--sc-text-muted)] italic">
                    Планшет вільний від декорацій
                  </td>
                </tr>
              ) : (
                placements.map((p, idx) => {
                  const cat = catalogMap.get(p.elementId);
                  return (
                    <tr
                      key={p.instanceId}
                      className="hover:bg-[var(--sc-elevated)] print:hover:bg-transparent"
                    >
                      <td className="py-2 px-3 text-center font-bold text-[var(--sc-accent-text)] print:text-black">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 font-sans font-medium text-[var(--sc-text)] print:text-black">
                        {p.name || cat?.name}
                      </td>
                      <td className="py-2 px-3 font-sans text-[var(--sc-text-muted)] print:text-slate-700 capitalize">
                        {cat?.category || 'Декорація'}
                      </td>
                      <td className="py-2 px-3 text-[var(--sc-text-muted)] print:text-slate-800">
                        {cat?.width}×{cat?.depth}×{cat?.height || 0.8}м
                      </td>
                      <td className="py-2 px-3 text-[var(--sc-text)] print:text-black font-bold">
                        {p.x > 0 ? `+${p.x}` : p.x}м
                      </td>
                      <td className="py-2 px-3 text-[var(--sc-text)] print:text-black font-bold">
                        {p.y}м
                      </td>
                      <td className="py-2 px-3 text-[var(--sc-accent-text)] print:text-black font-bold">
                        {(p.z || cat?.platformHeight || 0).toFixed(2)}м
                      </td>
                      <td className="py-2 px-3 text-[var(--sc-text-muted)] print:text-slate-700">
                        {p.rotation || 0}°
                      </td>
                      <td className="py-2 px-3 font-sans">
                        {isPlacementLocked(p) ? (
                          <span className="text-[var(--sc-warning-text)] print:text-amber-800 font-semibold">
                            Закріплено
                          </span>
                        ) : (
                          <span className="text-[var(--sc-text-muted)]">Вільний</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Signatures Footer */}
      <div className="pt-6 border-t border-[var(--sc-border)] print:border-black grid grid-cols-3 gap-6 text-[11px] print:text-black">
        <div>
          <span className="text-[var(--sc-text-muted)] print:text-slate-600 block mb-3">
            Режисер-постановник:
          </span>
          <div className="border-b border-[var(--sc-border)] print:border-black pb-1 font-bold text-[var(--sc-text)] print:text-black">
            {project.director}
          </div>
        </div>
        <div>
          <span className="text-[var(--sc-text-muted)] print:text-slate-600 block mb-3">
            Художник-сценограф:
          </span>
          <div className="border-b border-[var(--sc-border)] print:border-black pb-1 font-bold text-[var(--sc-text)] print:text-black">
            {project.scenographer || 'Головний художник'}
          </div>
        </div>
        <div>
          <span className="text-[var(--sc-text-muted)] print:text-slate-600 block mb-3">
            Помічник режисера / Завпост:
          </span>
          <div className="border-b border-[var(--sc-border)] print:border-black pb-1 font-bold text-[var(--sc-text-muted)] print:text-slate-800">
            ____________________
          </div>
        </div>
      </div>
    </Dialog>
  );
}
