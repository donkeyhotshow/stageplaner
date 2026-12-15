import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ChevronDown,
  Check,
  Plus,
  Upload,
  Pencil,
  Clapperboard,
} from 'lucide-react';
import { ProductionProject } from '../types';
import {
  listAvailableProjects,
  loadProjectById,
  ProjectSummary,
} from '../storage/projectLibrary';
import { triggerHaptic } from '../utils/CollisionEngine';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';

interface ProjectSwitcherProps {
  project: ProductionProject;
  onSwitchProject: (nextProject: ProductionProject) => void;
  onRenameProject: (nextTitle: string) => void;
  onOpenNewProductionWizard: () => void;
  onImportProjectJson: (imported: ProductionProject) => void;
  className?: string;
}

export function ProjectSwitcher({
  project,
  onSwitchProject,
  onRenameProject,
  onOpenNewProductionWizard,
  onImportProjectJson,
  className = '',
}: ProjectSwitcherProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [isRenaming, setIsRenaming] = useState(false);
  const [draftTitle, setDraftTitle] = useState(project.title);
  const [importError, setImportError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTitle(project.title);
  }, [project.title]);

  const refreshProjects = useCallback(async () => {
    setIsLoadingList(true);
    try {
      const list = await listAvailableProjects(project);
      setProjects(list);
    } finally {
      setIsLoadingList(false);
    }
  }, [project]);

  useEscapeLayer(
    isOpen,
    ESCAPE_PRIORITY.POPOVER,
    () => {
      setIsOpen(false);
      setIsRenaming(false);
    },
    'project-switcher-popover'
  );

  useEffect(() => {
    if (!isOpen) return;
    refreshProjects();
  }, [isOpen, refreshProjects]);

  const handleSelectSummary = async (summary: ProjectSummary) => {
    if (summary.id === project.id) {
      setIsOpen(false);
      return;
    }
    const loaded = await loadProjectById(summary.id);
    if (loaded) {
      onSwitchProject(loaded);
      triggerHaptic(12);
    }
    setIsOpen(false);
  };

  const handleCommitRename = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== project.title) {
      onRenameProject(trimmed);
      triggerHaptic(8);
    } else {
      setDraftTitle(project.title);
    }
    setIsRenaming(false);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        if (parsed && Array.isArray(parsed.scenes) && Array.isArray(parsed.catalog)) {
          onImportProjectJson(parsed as ProductionProject);
          setIsOpen(false);
          triggerHaptic(12);
        } else {
          setImportError('Некоректний формат JSON вистави.');
        }
      } catch {
        setImportError('Помилка читання JSON-файлу.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className={`relative min-w-0 ${className}`}>
      <button
        type="button"
        id="header-project-switcher-btn"
        onClick={() => {
          setIsOpen((v) => !v);
          triggerHaptic(8);
        }}
        className={`h-9 sm:h-10 max-w-full px-2 sm:px-3 rounded-[6px] border flex items-center gap-1.5 sm:gap-2 transition-colors cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
          isOpen
            ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-text)]'
            : 'bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] border-[var(--sc-border)] text-[var(--sc-text)]'
        }`}
        title={`Вистава: ${project.title} · Натисніть для перемикання проєкту`}
        aria-haspopup="menu"
        aria-expanded={isOpen}
      >
        <span className="text-[12px] sm:text-[14px] font-semibold truncate max-w-[92px] sm:max-w-[220px] md:max-w-[280px]">
          {project.title || 'Без назви'}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 text-[var(--sc-text-muted)] transition-transform ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => {
              setIsOpen(false);
              setIsRenaming(false);
            }}
            aria-hidden="true"
          />

          <div
            id="header-project-switcher-popover"
            role="menu"
            aria-label="Перемикач проєктів вистав"
            className="absolute left-0 top-full mt-1.5 w-[330px] sm:w-[370px] max-w-[calc(100vw-16px)] rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.2)] p-2.5 z-50 select-none"
          >
            {/* Current Project Title / Inline Rename */}
            <div className="px-1.5 pb-2.5 mb-2 border-b border-[var(--sc-border)]">
              <div className="flex items-center justify-between gap-2 mb-1">
                <span className="text-[12px] font-semibold text-[var(--sc-text-muted)]">
                  Поточний проєкт
                </span>
                {!isRenaming && (
                  <button
                    type="button"
                    onClick={() => setIsRenaming(true)}
                    className="h-7 px-2 rounded-[4px] flex items-center gap-1 text-[12px] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] cursor-pointer"
                    title="Перейменувати виставу"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Назва</span>
                  </button>
                )}
              </div>

              {isRenaming ? (
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCommitRename();
                      if (e.key === 'Escape') {
                        setDraftTitle(project.title);
                        setIsRenaming(false);
                      }
                    }}
                    autoFocus
                    className="flex-1 h-9 px-2.5 rounded-[5px] border border-[var(--sc-accent-border)] bg-[var(--sc-bg)] text-[14px] font-medium text-[var(--sc-text)] outline-none"
                    aria-label="Назва вистави"
                  />
                  <button
                    type="button"
                    onClick={handleCommitRename}
                    className="h-9 px-3 rounded-[5px] bg-[var(--sc-accent-solid)] text-white text-[13px] font-semibold cursor-pointer"
                  >
                    ОК
                  </button>
                </div>
              ) : (
                <div className="text-[14px] font-semibold truncate">{project.title}</div>
              )}
              <div className="text-[12px] font-mono tabular-nums text-[var(--sc-text-subtle)] mt-0.5">
                {project.scenes.length} сцен · {project.dimensions.width}×{project.dimensions.depth} м
              </div>
            </div>

            {/* Saved Projects List */}
            <div className="text-[12px] font-semibold text-[var(--sc-text-muted)] px-1.5 pb-1.5 flex items-center justify-between">
              <span>Вистави проєкту</span>
              {isLoadingList && <span className="text-[11px]">Оновлення…</span>}
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
              {projects.map((item) => {
                const isActive = item.id === project.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="menuitemradio"
                    aria-checked={isActive}
                    onClick={() => handleSelectSummary(item)}
                    className={`w-full px-2.5 py-2 rounded-[6px] flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-text)] border border-[var(--sc-accent-border)]'
                        : 'hover:bg-[var(--sc-elevated)] border border-transparent text-[var(--sc-text)]'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Clapperboard
                        className={`w-4 h-4 shrink-0 ${
                          isActive ? 'text-[var(--sc-accent-text)]' : 'text-[var(--sc-text-subtle)]'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="text-[13px] font-semibold truncate">{item.title}</div>
                        <div className="text-[12px] font-mono tabular-nums text-[var(--sc-text-muted)]">
                          {item.sceneCount} сцен · {item.width}×{item.depth}м
                          {item.source === 'demo' ? ' · Демо' : item.source === 'server' ? ' · Сервер' : ''}
                        </div>
                      </div>
                    </div>
                    {isActive && <Check className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />}
                  </button>
                );
              })}
            </div>

            {importError && (
              <div className="mt-2 px-2.5 py-1.5 rounded-[5px] bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] text-[12px]">
                {importError}
              </div>
            )}

            {/* Actions */}
            <div className="pt-2 mt-2 border-t border-[var(--sc-border)] space-y-1">
              <button
                type="button"
                id="project-switcher-btn-new"
                onClick={() => {
                  setIsOpen(false);
                  onOpenNewProductionWizard();
                  triggerHaptic(10);
                }}
                className="w-full h-10 px-2.5 rounded-[6px] flex items-center gap-2 text-[13px] font-semibold text-[var(--sc-accent-text)] hover:bg-[var(--sc-accent-tint)] transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4 shrink-0" />
                <span>Нова вистава…</span>
              </button>

              <button
                type="button"
                id="project-switcher-btn-import"
                onClick={() => fileInputRef.current?.click()}
                className="w-full h-10 px-2.5 rounded-[6px] flex items-center gap-2 text-[13px] font-medium text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4 shrink-0 text-[var(--sc-text-muted)]" />
                <span>Відкрити проєкт (.json)…</span>
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                onChange={handleImportFile}
                className="hidden"
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
