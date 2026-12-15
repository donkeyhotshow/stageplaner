import React, { useState, useMemo } from 'react';
import { ProductionProject } from '../types';
import { computeSceneDifference } from '../utils/geometry';
import {
  Download,
  Upload,
  Printer,
  Copy,
  Check,
  Table,
  Users,
  Theater,
  Clapperboard,
  MessageSquare,
  AlertTriangle,
} from 'lucide-react';
import { Badge, Button, Dialog, Tabs } from '../design-system';

interface TechnicalRiderModalProps {
  project: ProductionProject;
  onClose: () => void;
  onImportProject: (imported: ProductionProject) => void;
}

type RiderTab = 'movement' | 'inventory' | 'json';

export function TechnicalRiderModal({
  project,
  onClose,
  onImportProject,
}: TechnicalRiderModalProps) {
  const [activeTab, setActiveTab] = useState<RiderTab>('movement');
  const [copied, setCopied] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);

  const catalogMap = useMemo(
    () => new Map(project.catalog.map((c) => [c.id, c])),
    [project.catalog]
  );
  const actorsMap = useMemo(
    () => new Map(project.actorsRoster.map((a) => [a.id, a])),
    [project.actorsRoster]
  );

  const transitions = useMemo(() => {
    return project.scenes.map((scene, idx) => {
      const prevScene = idx > 0 ? project.scenes[idx - 1] : null;
      const diff = computeSceneDifference(prevScene, scene);
      return {
        scene,
        prevScene,
        diff,
      };
    });
  }, [project.scenes]);

  const handleExportJson = () => {
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(project, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `${project.title.replace(/\s+/g, '_')}_director_score.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportError(null);
    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target?.result as string);
        if (parsed && Array.isArray(parsed.scenes) && Array.isArray(parsed.catalog)) {
          onImportProject(parsed);
          onClose();
        } else {
          setImportError(
            'Некоректний формат файлу вистави. Відсутні обов’язкові розділи (scenes, catalog).'
          );
        }
      } catch {
        setImportError(
          'Помилка при зчитуванні JSON-файлу. Переконайтеся, що обрано коректний файл резервної копії вистави.'
        );
      }
    };
    reader.readAsText(file);
  };

  const handleCopyMovementText = () => {
    let text = `РЕЖИСЕРСЬКА ПАРТИТУРА ВИСТАВИ ТА ГРАФІК ПЕРЕСТАНОВОК\n`;
    text += `Вистава: "${project.title}" | Режисер: ${project.director}\n`;
    text += `Планшет сцени: ${project.dimensions.width}x${project.dimensions.depth}м\n`;
    text += `=========================================================\n\n`;

    transitions.forEach(({ scene, prevScene, diff }, idx) => {
      text += `[${idx + 1}] ${scene.number}: "${scene.title}" (${scene.durationSec} сек)\n`;
      if (scene.description) text += `   Подія сцени: ${scene.description}\n`;
      if (scene.directorNotes) text += `   Режисерська ремарка: ${scene.directorNotes}\n`;

      const transLabel =
        scene.transitionType === 'open'
          ? 'Відкрита переміна'
          : scene.transitionType === 'curtain'
          ? 'Під занавісом (Антракт)'
          : scene.transitionType === 'interlude'
          ? 'Музична інтермедія'
          : 'Затемнення (Blackout)';
      const perfLabel =
        scene.transitionPerformer === 'actors'
          ? 'Актори (ігрова переміна)'
          : scene.transitionPerformer === 'combined'
          ? 'Монтувальники + Актори'
          : 'Монтувальна служба';
      text += `   Перехід: ${transLabel} | Виконавці: ${perfLabel}\n`;

      if (scene.crewNotes) text += `   Вказівка монтувальникам: ${scene.crewNotes}\n`;

      if (!prevScene) {
        text += `   ПОЧАТКОВА РОЗСТАНОВКА:\n`;
        scene.sceneryProps.forEach((p) => {
          const item = catalogMap.get(p.elementId);
          text += `   + Встановити: ${p.name || item?.name} у (X: ${p.x}м, Y: ${p.y}м, rot: ${p.rotation}°)\n`;
        });
      } else {
        if (diff.sceneryRemoved.length > 0) {
          text += `   ЗНЯТИ ЗІ СЦЕНИ (STRIKE):\n`;
          diff.sceneryRemoved.forEach((p) => {
            const item = catalogMap.get(p.elementId);
            text += `   - Прибрати: ${p.name || item?.name} (з X:${p.x}м, Y:${p.y}м) у куліси\n`;
          });
        }
        if (diff.sceneryMoved.length > 0) {
          text += `   ПЕРЕМІЩЕННЯ:\n`;
          diff.sceneryMoved.forEach(({ from, to, distance, rotDelta }) => {
            const item = catalogMap.get(from.elementId);
            text += `   ↔ Посунути: ${from.name || item?.name} на ${distance}м (з X:${from.x}, Y:${from.y} у X:${to.x}, Y:${to.y})${rotDelta > 0 ? `, поворот на ${rotDelta}°` : ''}\n`;
          });
        }
        if (diff.sceneryAdded.length > 0) {
          text += `   ВВЕСТИ НА СЦЕНУ:\n`;
          diff.sceneryAdded.forEach((p) => {
            const item = catalogMap.get(p.elementId);
            text += `   + Подати: ${p.name || item?.name} у (X:${p.x}м, Y:${p.y}м)\n`;
          });
        }
      }
      text += `\n`;
    });

    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      size="2xl"
      className="h-[88vh] print:border-none print:shadow-none print:max-w-none print:w-full print:h-auto print:bg-white print:text-black"
      overlayClassName="print:p-0 print:bg-white"
      headerClassName="print:hidden"
      bodyClassName="p-0 flex flex-col print:overflow-visible"
      icon={<Theater />}
      title="Режисерська партитура вистави та план перестановок"
      description={`Вистава: «${project.title}» • Режисер: ${project.director} • Планшет: ${project.dimensions.width}×${project.dimensions.depth}м`}
      headerActions={
        <>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Printer />}
            onClick={() => window.print()}
            aria-label="Роздрукувати режисерську партитуру"
          >
            Друк
          </Button>
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Download />}
            onClick={handleExportJson}
            aria-label="Експорт вистави у форматі JSON"
          >
            Експорт JSON
          </Button>
        </>
      }
    >
      {/* Tab Navigation */}
      <div className="px-4 pt-1 border-b border-[var(--sc-border)] bg-[var(--sc-bg)] shrink-0 print:hidden">
        <Tabs<RiderTab>
          aria-label="Розділи партитури"
          value={activeTab}
          onChange={setActiveTab}
          items={[
            {
              id: 'movement',
              label: 'Партитура вистави (Хід дії та перестановки)',
              icon: <Clapperboard />,
            },
            {
              id: 'inventory',
              label: 'Зведена відомість сценографії',
              icon: <Table />,
            },
            {
              id: 'json',
              label: 'Файл проєкту (Резервна копія)',
              icon: <Download />,
            },
          ]}
        />
      </div>

      {/* Tab Content */}
      <div className="flex-1 overflow-y-auto p-5 text-[12px] print:p-0 print:overflow-visible">
        {/* TAB 1: MOVEMENT SHEET */}
        {activeTab === 'movement' && (
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <span className="text-[var(--sc-text-muted)]">
                Посценарна режисерська партитура: драматургічна подія, організація переходу та монтувальні переміщення
              </span>
              <Button
                variant="outline"
                size="sm"
                leftIcon={copied ? <Check className="text-[var(--sc-accent-text)]" /> : <Copy />}
                onClick={handleCopyMovementText}
                aria-label="Копіювати партитуру як текст"
              >
                {copied ? 'Скопійовано в буфер' : 'Копіювати текстом'}
              </Button>
            </div>

            <div className="space-y-4">
              {transitions.map(({ scene, prevScene, diff }) => (
                <div
                  key={scene.id}
                  className="p-4 bg-[var(--sc-bg)] border border-[var(--sc-border)] rounded-[6px] space-y-3"
                >
                  {/* Scene Title Row */}
                  <div className="flex items-center justify-between border-b border-[var(--sc-border)] pb-2 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <Badge variant="accent" size="sm" mono>
                        {scene.number}
                      </Badge>
                      <h3 className="font-semibold text-[var(--sc-text)] text-[14px] truncate">
                        {scene.title}
                      </h3>
                    </div>
                    <span className="text-[var(--sc-text-muted)] font-mono tabular-nums shrink-0">
                      Тривалість: {scene.durationSec} сек
                    </span>
                  </div>

                  {/* Dramatic Description */}
                  {scene.description && (
                    <div className="p-2.5 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-[6px] text-[var(--sc-text)] flex items-start gap-2">
                      <Clapperboard
                        className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <span className="font-semibold text-[var(--sc-accent-text)]">
                          Подія сцени:{' '}
                        </span>
                        <span>{scene.description}</span>
                      </div>
                    </div>
                  )}

                  {/* Director's Note */}
                  {scene.directorNotes && (
                    <div className="p-2.5 bg-[var(--sc-surface)] border border-[var(--sc-border)] rounded-[6px] text-[var(--sc-text)] flex items-start gap-2">
                      <MessageSquare
                        className="w-3.5 h-3.5 text-[var(--sc-warning-text)] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <span className="font-semibold text-[var(--sc-warning-text)]">
                          Режисерська ремарка:{' '}
                        </span>
                        <span>{scene.directorNotes}</span>
                      </div>
                    </div>
                  )}

                  {/* Transition Mode & Performers */}
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="px-2.5 py-1 rounded-[5px] bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-text-muted)]">
                      Характер переміни:{' '}
                      <span className="font-semibold text-[var(--sc-text)]">
                        {scene.transitionType === 'open' && 'Відкрита переміна (на очах залу)'}
                        {scene.transitionType === 'curtain' && 'Під занавісою (Антракт)'}
                        {scene.transitionType === 'interlude' && 'Музична інтермедія'}
                        {(!scene.transitionType || scene.transitionType === 'blackout') &&
                          'Затемнення (Blackout)'}
                      </span>
                    </div>
                    <div className="px-2.5 py-1 rounded-[5px] bg-[var(--sc-surface)] border border-[var(--sc-border)] text-[var(--sc-text-muted)]">
                      Виконавці:{' '}
                      <span className="font-semibold text-[var(--sc-accent-text)]">
                        {scene.transitionPerformer === 'actors' &&
                          'Ігрова (переставляють самі актори)'}
                        {scene.transitionPerformer === 'combined' && 'Монтувальники + Актори'}
                        {(!scene.transitionPerformer || scene.transitionPerformer === 'crew') &&
                          'Монтувальна служба'}
                      </span>
                    </div>
                  </div>

                  {/* Crew Notes */}
                  {scene.crewNotes && (
                    <div className="p-2.5 bg-[var(--sc-warning-tint)] border border-[var(--sc-warning-border)] rounded-[6px] text-[var(--sc-warning-text)]">
                      <span className="font-semibold">Вказівка монтувальній групі:</span>{' '}
                      {scene.crewNotes}
                    </div>
                  )}

                  {/* Transition details */}
                  {!prevScene ? (
                    <div className="space-y-1.5">
                      <div className="font-semibold text-[var(--sc-accent-text)]">
                        Початкова розстановка сцени:
                      </div>
                      <ul className="list-disc list-inside space-y-1 text-[var(--sc-text-muted)] pl-1 font-mono text-[11px]">
                        {scene.sceneryProps.map((p) => {
                          const item = catalogMap.get(p.elementId);
                          return (
                            <li key={p.instanceId}>
                              <span className="text-[var(--sc-text)] font-semibold">
                                {p.name || item?.name}
                              </span>
                              : позиція X: {p.x}м, Y: {p.y}м, поворот: {p.rotation}°{' '}
                              {item?.isPlatform
                                ? `(Поміст Z=${item.platformHeight || item.height}м)`
                                : ''}
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 font-mono text-[11px]">
                      {/* Strike */}
                      <div className="p-2.5 bg-[var(--sc-danger-tint)] border border-[var(--sc-danger-border)] rounded-[6px] space-y-1">
                        <div className="font-bold text-[var(--sc-danger-text)]">
                          Зняти зі сцени (Strike):
                        </div>
                        {diff.sceneryRemoved.length === 0 ? (
                          <div className="text-[var(--sc-text-muted)] italic">Нічого</div>
                        ) : (
                          diff.sceneryRemoved.map((p) => {
                            const item = catalogMap.get(p.elementId);
                            return (
                              <div key={p.instanceId} className="text-[var(--sc-text)]">
                                • {p.name || item?.name} (прибрати в куліси)
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Shifts */}
                      <div className="p-2.5 bg-[var(--sc-warning-tint)] border border-[var(--sc-warning-border)] rounded-[6px] space-y-1">
                        <div className="font-bold text-[var(--sc-warning-text)]">Переміщення:</div>
                        {diff.sceneryMoved.length === 0 ? (
                          <div className="text-[var(--sc-text-muted)] italic">Без зсувів</div>
                        ) : (
                          diff.sceneryMoved.map(({ from, to, distance, rotDelta }) => {
                            const item = catalogMap.get(from.elementId);
                            return (
                              <div key={from.instanceId} className="text-[var(--sc-text)]">
                                • {from.name || item?.name}: ↔ {distance}м
                                <div className="text-[10px] text-[var(--sc-text-muted)]">
                                  X:{from.x}→{to.x}м, Y:{from.y}→{to.y}м{' '}
                                  {rotDelta > 0 ? `(↻${rotDelta}°)` : ''}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      {/* Additions */}
                      <div className="p-2.5 bg-[var(--sc-accent-tint)] border border-[var(--sc-accent-border)] rounded-[6px] space-y-1">
                        <div className="font-bold text-[var(--sc-accent-text)]">
                          Подати на сцену:
                        </div>
                        {diff.sceneryAdded.length === 0 ? (
                          <div className="text-[var(--sc-text-muted)] italic">Нічого</div>
                        ) : (
                          diff.sceneryAdded.map((p) => {
                            const item = catalogMap.get(p.elementId);
                            return (
                              <div key={p.instanceId} className="text-[var(--sc-text)]">
                                • {p.name || item?.name} (у X:{p.x}м, Y:{p.y}м)
                              </div>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}

                  {/* Actors on stage */}
                  {scene.actors && scene.actors.length > 0 && (
                    <div className="pt-2 border-t border-[var(--sc-border)] flex items-center gap-2 flex-wrap text-[11px]">
                      <span className="text-[var(--sc-text-muted)] flex items-center gap-1 font-semibold">
                        <Users className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" aria-hidden="true" />
                        <span>Персонажі:</span>
                      </span>
                      {scene.actors.map((act) => {
                        const actor = actorsMap.get(act.actorId);
                        return (
                          <Badge key={act.instanceId} variant="neutral" size="sm">
                            {actor?.roleDescription || actor?.name || 'Персонаж'}{' '}
                            {act.actionNote ? `(${act.actionNote})` : ''}
                          </Badge>
                        );
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: INVENTORY PASSPORT */}
        {activeTab === 'inventory' && (
          <div className="overflow-x-auto border border-[var(--sc-border)] rounded-[6px]">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[var(--sc-bg)] text-[var(--sc-text-muted)] font-semibold text-[11px] border-b border-[var(--sc-border)]">
                <tr>
                  <th className="p-2.5">Найменування</th>
                  <th className="p-2.5">Категорія</th>
                  <th className="p-2.5">Габарити (Ш×Г×В)</th>
                  <th className="p-2.5">Властивість помосту / Z-висота</th>
                  <th className="p-2.5">Використання у сценах</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--sc-border-subtle)] font-mono text-[11px]">
                {project.catalog.map((item) => {
                  const scenesUsing = project.scenes
                    .filter((s) => s.sceneryProps.some((p) => p.elementId === item.id))
                    .map((s) => s.number);

                  return (
                    <tr key={item.id} className="hover:bg-[var(--sc-elevated)]">
                      <td className="p-2.5 font-sans font-medium text-[var(--sc-text)] flex items-center gap-2">
                        <span
                          className="w-3 h-3 rounded shrink-0 border border-[var(--sc-border)]"
                          style={{ backgroundColor: item.color }}
                        />
                        <span>{item.name}</span>
                        {item.generatedByAI && (
                          <Badge variant="accent" size="sm" mono>
                            ШІ
                          </Badge>
                        )}
                      </td>
                      <td className="p-2.5 text-[var(--sc-text-muted)] capitalize font-sans">
                        {item.category === 'furniture' && 'Меблі'}
                        {item.category === 'structure' && 'Станок / Поміст'}
                        {item.category === 'textile' && 'Текстиль / Завіса'}
                        {item.category === 'scenery' && 'Декорація'}
                        {item.category === 'lighting' && 'Світло'}
                        {item.material && (
                          <span className="text-[var(--sc-text-subtle)] block text-[10px]">
                            ({item.material})
                          </span>
                        )}
                      </td>
                      <td className="p-2.5 text-[var(--sc-text)]">
                        {item.width} × {item.depth} × {item.height} м
                        <span className="text-[var(--sc-text-muted)] block text-[10px]">
                          {item.weight} кг
                        </span>
                      </td>
                      <td className="p-2.5">
                        {item.isPlatform ? (
                          <span className="text-[var(--sc-accent-text)] font-bold">
                            Поміст (h = {item.platformHeight || item.height}м)
                          </span>
                        ) : (
                          <span className="text-[var(--sc-text-subtle)]">—</span>
                        )}
                      </td>
                      <td className="p-2.5 text-[var(--sc-text)] font-sans">
                        {scenesUsing.length > 0 ? scenesUsing.join(', ') : 'Не задіяно'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* TAB 3: IMPORT / EXPORT */}
        {activeTab === 'json' && (
          <div className="space-y-4 max-w-xl">
            <div className="p-4 bg-[var(--sc-bg)] border border-[var(--sc-border)] rounded-[6px] space-y-3">
              <h3 className="font-semibold text-[14px] text-[var(--sc-text)]">
                Резервна копія вистави
              </h3>
              <p className="text-[var(--sc-text-muted)] text-[12px] leading-relaxed">
                Ви можете зберегти всю партитуру вистави (планшет сцени, посценарні трансформації, перестановки декорацій та мізансцени) у файл JSON і завантажити на будь-якому пристрої.
              </p>

              <div className="flex items-center gap-3 pt-1 flex-wrap">
                <Button
                  variant="primary"
                  size="md"
                  leftIcon={<Download />}
                  onClick={handleExportJson}
                  aria-label="Завантажити файл вистави у форматі JSON"
                >
                  Завантажити файл вистави (.json)
                </Button>

                <label className="inline-flex items-center gap-2 px-3.5 h-9 bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] rounded-[6px] text-[12px] font-medium border border-[var(--sc-border)] cursor-pointer focus-within:ring-2 focus-within:ring-[var(--sc-focus-ring)] transition-colors">
                  <Upload className="w-4 h-4 text-[var(--sc-accent-text)]" aria-hidden="true" />
                  <span>Завантажити виставу</span>
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleImportJsonFile}
                    className="sr-only"
                    aria-label="Обрати JSON файл для імпорту вистави"
                  />
                </label>
              </div>

              {importError && (
                <div
                  className="mt-3 p-3 bg-[var(--sc-danger-tint)] border border-[var(--sc-danger-border)] text-[var(--sc-danger-text)] rounded-[6px] text-[12px] flex items-center gap-2"
                  role="alert"
                >
                  <AlertTriangle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{importError}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Dialog>
  );
}
