import { FEATURES } from '../featureFlags';
import React, { useState, useRef } from 'react';
import {
  Theater,
  Undo2,
  Redo2,
  Check,
  Loader2,
  AlertTriangle,
  WifiOff,
  Menu,
  Clapperboard,
  Wrench,
  Ruler,
  FileText,
  Download,
  Eye,
  Route,
  FileUp,
  Sparkles,
  Keyboard,
  Palette,
  RotateCcw,
  Sun,
  Moon,
  PanelRight,
  PanelBottom,
  Command,
} from 'lucide-react';
import { ProductionProject, UserProfile } from '../types';
import { WorkspaceMode } from '../hooks/useWorkspaceLayout';
import { getCommandTooltip } from '../utils/commandRegistry';
import { ProjectSyncStatus, SyncStatusMeta } from '../utils/syncStatus';
import { ProjectSwitcher } from './ProjectSwitcher';
import { triggerHaptic } from '../utils/CollisionEngine';

export interface AppHeaderProps {
  project: ProductionProject;
  guided?: boolean;
  workspaceMode: WorkspaceMode;
  onChangeWorkspaceMode: (mode: WorkspaceMode) => void;
  profile: UserProfile;
  onChangeProfile: (profile: UserProfile) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  isOnline: boolean;
  syncStatus: ProjectSyncStatus;
  syncMeta: SyncStatusMeta;
  onFlushSync: () => void;
  isInspectorOpen: boolean;
  onToggleInspector: () => void;
  isTimelineCollapsed: boolean;
  onToggleTimelineCollapsed: () => void;
  onSwitchProject: (nextProject: ProductionProject) => void;
  onRenameProject: (nextTitle: string) => void;
  onOpenNewProductionWizard: () => void;
  onImportProjectJson: (imported: ProductionProject) => void;
  onOpenResizeModal: () => void;
  onOpenTechnicalRider: () => void;
  onOpenScenePassport: () => void;
  onOpenQuickShift: () => void;
  onOpenActors: () => void;
  onOpenImportPlan: () => void;
  onOpenAiGenerator: () => void;
  onOpenShortcuts: () => void;
  onOpenCommandPalette?: () => void;
  onOpenUiKit: () => void;
  onRequestReset: () => void;
  isFocusMode: boolean;
  isHeaderPeeked: boolean;
  onHeaderMouseEnter: () => void;
  onHeaderMouseLeave: () => void;
}

export function AppHeader({
  project,
  guided = false,
  workspaceMode,
  onChangeWorkspaceMode,
  profile,
  onChangeProfile,
  theme,
  onToggleTheme,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  isOnline,
  syncStatus,
  syncMeta,
  onFlushSync,
  isInspectorOpen,
  onToggleInspector,
  isTimelineCollapsed,
  onToggleTimelineCollapsed,
  onSwitchProject,
  onRenameProject,
  onOpenNewProductionWizard,
  onImportProjectJson,
  onOpenResizeModal,
  onOpenTechnicalRider,
  onOpenScenePassport,
  onOpenQuickShift,
  onOpenActors,
  onOpenImportPlan,
  onOpenAiGenerator,
  onOpenShortcuts,
  onOpenCommandPalette,
  onOpenUiKit,
  onRequestReset,
  isFocusMode,
  isHeaderPeeked,
  onHeaderMouseEnter,
  onHeaderMouseLeave,
}: AppHeaderProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  return (
    <header
      ref={headerRef}
      id="app-shell-header"
      onMouseEnter={onHeaderMouseEnter}
      onMouseLeave={onHeaderMouseLeave}
      className={`px-2 sm:px-3.5 flex items-center justify-between gap-1.5 sm:gap-3 shrink-0 ${isMenuOpen ? 'relative z-[70]' : 'z-30'} select-none safe-top transition-all duration-200 ease-out border-b border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] ${
        isFocusMode && !isHeaderPeeked
          ? 'h-0 py-0 border-b-0 overflow-hidden opacity-0 pointer-events-none'
          : isFocusMode && isHeaderPeeked
          ? 'fixed top-0 left-0 right-0 h-14 opacity-100 pointer-events-auto shadow-[0_4px_12px_rgba(0,0,0,0.18)]'
          : 'h-14 opacity-100 pointer-events-auto relative'
      }`}
    >
      {/* Left Zone: Logo + Project Title & Switcher */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
        <div
          className="hidden sm:flex w-9 h-9 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] items-center justify-center shrink-0"
          title="StageCraft Pro"
        >
          <Theater className="w-5 h-5 text-[var(--sc-accent-text)]" />
        </div>
        <span className="font-bold text-[15px] tracking-tight hidden lg:inline whitespace-nowrap text-[var(--sc-text)]">
          StageCraft Pro
        </span>

        <ProjectSwitcher
          project={project}
          onSwitchProject={onSwitchProject}
          onRenameProject={onRenameProject}
          onOpenNewProductionWizard={onOpenNewProductionWizard}
          onImportProjectJson={onImportProjectJson}
        />
      </div>

      {/* Center Zone: Primary Workspace Mode Switcher (Планшет / Переміни) */}
      {!guided && <div
        role="tablist"
        aria-label="Основний режим роботи"
        className="flex items-center p-0.5 sm:p-1 rounded-[8px] bg-[var(--sc-elevated)] border border-[var(--sc-border)] shrink-0"
      >
        <button
          type="button"
          id="header-mode-stage"
          role="tab"
          aria-selected={workspaceMode === 'stage'}
          onClick={() => {
            onChangeWorkspaceMode('stage');
            triggerHaptic(8);
          }}
          title={getCommandTooltip('mode.stage')}
          className={`h-8 sm:h-9 px-2 sm:px-4 rounded-[6px] text-[12px] sm:text-[14px] font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
            workspaceMode === 'stage'
              ? 'bg-[var(--sc-surface)] text-[var(--sc-text)] border border-[var(--sc-border)]'
              : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] border border-transparent'
          }`}
        >
          Планшет
        </button>
        <button
          type="button"
          id="header-mode-changeover"
          role="tab"
          aria-selected={workspaceMode === 'changeover'}
          onClick={() => {
            onChangeWorkspaceMode('changeover');
            triggerHaptic(8);
          }}
          title={getCommandTooltip('mode.changeover')}
          className={`h-8 sm:h-9 px-2 sm:px-4 rounded-[6px] text-[12px] sm:text-[14px] font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
            workspaceMode === 'changeover'
              ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] border border-[var(--sc-accent-border)]'
              : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] border border-transparent'
          }`}
        >
          Переміни
        </button>
      </div>}

      {/* Phones: undo/redo float over the canvas (top-left) instead of crowding the header */}
      {!isFocusMode && (
        <div
          className="sm:hidden absolute left-3 top-[calc(100%+12px)] z-20 flex items-center rounded-full border border-[var(--sc-border)] bg-[var(--sc-surface)]/95 shadow-md backdrop-blur-xl"
          role="group"
          aria-label="Скасувати і повторити"
        >
          <button
            type="button"
            id="mobile-btn-undo"
            onClick={onUndo}
            disabled={!canUndo}
            className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--sc-text)] disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
            aria-label="Скасувати"
          >
            <Undo2 className="w-5 h-5" />
          </button>
          <span aria-hidden="true" className="w-px h-5 bg-[var(--sc-border)]" />
          <button
            type="button"
            id="mobile-btn-redo"
            onClick={onRedo}
            disabled={!canRedo}
            className="w-11 h-11 rounded-full flex items-center justify-center text-[var(--sc-text)] disabled:opacity-35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
            aria-label="Повторити"
          >
            <Redo2 className="w-5 h-5" />
          </button>
        </div>
      )}

      {/* Right Zone: Undo/Redo + Save Status + Global Menu */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 justify-end">
        {/* Undo / Redo */}
        <button
          type="button"
          id="header-btn-undo"
          onClick={onUndo}
          disabled={!canUndo}
          className="hidden sm:flex w-8 sm:w-10 h-9 sm:h-10 rounded-[6px] flex items-center justify-center transition-colors cursor-pointer shrink-0 text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
          title={getCommandTooltip('edit.undo')}
          aria-label="Скасувати"
        >
          <Undo2 className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>
        <button
          type="button"
          id="header-btn-redo"
          onClick={onRedo}
          disabled={!canRedo}
          className="hidden sm:flex w-8 sm:w-10 h-9 sm:h-10 rounded-[6px] flex items-center justify-center transition-colors cursor-pointer shrink-0 text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] disabled:opacity-35 disabled:cursor-not-allowed disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)]"
          title={getCommandTooltip('edit.redo')}
          aria-label="Повторити"
        >
          <Redo2 className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        {/* Save / Offline Status */}
        {!isOnline && (
          <div
            id="header-offline-badge"
            title="Відсутнє мережеве з'єднання. Зміни зберігаються локально."
            className="hidden sm:flex h-10 px-2.5 rounded-[6px] bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] text-[13px] font-medium items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <WifiOff className="w-4 h-4 shrink-0" />
            <span className="hidden lg:inline">Офлайн</span>
          </div>
        )}

        <button
          type="button"
          id="header-sync-status-badge"
          data-status={syncStatus}
          onClick={() => {
            onFlushSync();
            triggerHaptic(8);
          }}
          title={syncMeta.tooltip}
          aria-label={`Статус збереження: ${syncMeta.label}`}
          className={`hidden sm:flex h-10 px-2.5 rounded-[6px] text-[13px] font-medium items-center gap-1.5 transition-colors cursor-pointer shrink-0 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
            syncStatus === 'saving'
              ? 'text-[var(--sc-accent-text)] hover:bg-[var(--sc-elevated)]'
              : syncStatus === 'unsaved'
              ? 'text-[var(--sc-warning-text)] hover:bg-[var(--sc-warning-tint)]'
              : 'text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)]'
          }`}
        >
          {syncStatus === 'saving' ? (
            <Loader2 className="w-4 h-4 animate-spin shrink-0" />
          ) : syncStatus === 'unsaved' ? (
            <AlertTriangle className="w-4 h-4 shrink-0" />
          ) : (
            <Check className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
          )}
          <span className="hidden lg:inline leading-none">{syncMeta.label}</span>
        </button>

        {/* Global Menu */}
        <div className="relative shrink-0">
          <button
            type="button"
            id="header-btn-more-menu"
            onClick={() => setIsMenuOpen((v) => !v)}
            title="Головне меню інструментів та налаштувань відображення"
            aria-label="Меню"
            aria-expanded={isMenuOpen}
            aria-haspopup="menu"
            className={`relative h-11 min-w-11 sm:h-10 px-2.5 sm:px-3.5 rounded-[6px] border flex items-center justify-center gap-2 text-[13px] sm:text-[14px] font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sc-focus-ring)] ${
              isMenuOpen
                ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                : 'bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] border-[var(--sc-border)] text-[var(--sc-text)]'
            }`}
          >
            <Menu className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
            {syncStatus !== 'synced' && !isMenuOpen && (
              <span
                aria-hidden="true"
                data-testid="menu-sync-dot"
                className={`sm:hidden absolute top-1 right-1 h-2.5 w-2.5 rounded-full border-2 border-[var(--sc-surface)] ${
                  syncStatus === 'saving' ? 'bg-[var(--sc-accent-solid)] animate-pulse' : 'bg-[var(--sc-warning-text)]'
                }`}
              />
            )}
            <span className="hidden min-[1024px]:inline">Меню</span>
          </button>

          {isMenuOpen && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsMenuOpen(false)}
                aria-hidden="true"
              />
              <div
                id="header-more-menu-popover"
                role="menu"
                className="absolute right-0 top-full mt-1.5 w-[min(20rem,calc(100vw-16px))] max-h-[calc(100dvh-env(safe-area-inset-top,0px)-72px)] overflow-y-auto overscroll-contain rounded-[8px] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-2 z-50 border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] select-none"
              >
                {/* Save status: the header badge is hidden on phones, so surface it here */}
                <button
                  type="button"
                  role="menuitem"
                  id="menu-sync-status"
                  data-status={syncStatus}
                  onClick={() => {
                    onFlushSync();
                    triggerHaptic(8);
                  }}
                  title={syncMeta.tooltip}
                  className="sm:hidden w-full min-h-11 px-2.5 mb-1.5 rounded-[6px] flex items-center justify-between gap-2 text-left cursor-pointer bg-[var(--sc-elevated)] border border-[var(--sc-border)]"
                >
                  <span className="flex items-center gap-2 text-[13px] font-medium">
                    {syncStatus === 'saving' ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[var(--sc-accent-text)]" />
                    ) : syncStatus === 'unsaved' ? (
                      <AlertTriangle className="w-4 h-4 text-[var(--sc-warning-text)]" />
                    ) : (
                      <Check className="w-4 h-4 text-[var(--sc-accent-text)]" />
                    )}
                    {syncMeta.label}
                    {!isOnline && <span className="text-[var(--sc-warning-text)]">· офлайн</span>}
                  </span>
                  <span className="text-[12px] text-[var(--sc-text-muted)]">Зберегти зараз</span>
                </button>

                {/* Display Profile Setting (NOT a workspace mode or top-level section) */}
                <div className="p-1 pb-2 mb-1.5 border-b border-[var(--sc-border)] space-y-1.5">
                  <span className="px-1 text-[12px] font-semibold block text-[var(--sc-text-muted)]">
                    Налаштування відображення
                  </span>
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-[6px] bg-[var(--sc-elevated)] border border-[var(--sc-border)]">
                    <button
                      type="button"
                      id="menu-profile-director"
                      onClick={() => {
                        onChangeProfile('director');
                        triggerHaptic(8);
                      }}
                      title={getCommandTooltip('view.profileDirector')}
                      className={`h-11 min-[1024px]:h-9 rounded-[4px] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        profile === 'director'
                          ? 'bg-[var(--sc-surface)] text-[var(--sc-text)] border border-[var(--sc-border)]'
                          : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] border border-transparent'
                      }`}
                    >
                      <Clapperboard className="w-4 h-4" />
                      <span>Режисер</span>
                    </button>
                    <button
                      type="button"
                      id="menu-profile-technician"
                      onClick={() => {
                        onChangeProfile('technician');
                        triggerHaptic(8);
                      }}
                      title={getCommandTooltip('view.profileTechnician')}
                      className={`h-11 min-[1024px]:h-9 rounded-[4px] text-[13px] font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        profile === 'technician'
                          ? 'bg-[var(--sc-surface)] text-[var(--sc-text)] border border-[var(--sc-border)]'
                          : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] border border-transparent'
                      }`}
                    >
                      <Wrench className="w-4 h-4" />
                      <span>Технік</span>
                    </button>
                  </div>
                </div>

                <span className="px-2 pt-1.5 pb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--sc-text-muted)]">Вигляд</span>
                {/* Workspace Panels & Theme */}
                <div className="space-y-0.5 pb-1.5 mb-1.5 border-b border-[var(--sc-border)]">
                  {onOpenCommandPalette && (
                    <button
                      type="button"
                      role="menuitem"
                      id="header-menu-command-palette"
                      onClick={() => {
                        setIsMenuOpen(false);
                        onOpenCommandPalette();
                        triggerHaptic(8);
                      }}
                      className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] hidden min-[1024px]:flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                    >
                      <span className="flex items-center gap-2.5 text-[13px] font-medium">
                        <Command className="w-4 h-4 text-[var(--sc-accent-text)]" />
                        <span>Палітра команд…</span>
                      </span>
                      <kbd className="hidden min-[1024px]:inline text-[11px] font-mono text-[var(--sc-text-subtle)]">Ctrl+K</kbd>
                    </button>
                  )}

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onToggleInspector();
                      triggerHaptic(8);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] hidden min-[1024px]:flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <span className="flex items-center gap-2.5 text-[13px] font-medium">
                      <PanelRight className="w-4 h-4 text-[var(--sc-text-muted)]" />
                      <span>{isInspectorOpen ? 'Згорнути інспектор' : 'Відкрити інспектор'}</span>
                    </span>
                    <kbd className="hidden min-[1024px]:inline text-[11px] font-mono text-[var(--sc-text-subtle)]">I</kbd>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onToggleTimelineCollapsed();
                      triggerHaptic(8);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] hidden min-[1024px]:flex items-center justify-between gap-2 text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <span className="flex items-center gap-2.5 text-[13px] font-medium">
                      <PanelBottom className="w-4 h-4 text-[var(--sc-text-muted)]" />
                      <span>{isTimelineCollapsed ? 'Показати стрічку сцен' : 'Згорнути стрічку сцен'}</span>
                    </span>
                    <kbd className="hidden min-[1024px]:inline text-[11px] font-mono text-[var(--sc-text-subtle)]">T</kbd>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onToggleTheme();
                      triggerHaptic(8);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center gap-2.5 text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    {theme === 'light' ? (
                      <Moon className="w-4 h-4 text-[var(--sc-text-muted)]" />
                    ) : (
                      <Sun className="w-4 h-4 text-[var(--sc-warning-text)]" />
                    )}
                    <span className="text-[13px] font-medium">
                      {theme === 'light' ? 'Темна тема оформлення' : 'Світла тема оформлення'}
                    </span>
                  </button>
                </div>

                <span className="px-2 pt-1.5 pb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--sc-text-muted)]">Вистава та інструменти</span>
                {/* On-demand Studio Modules (No permanent tabs!) */}
                <div className="space-y-0.5">
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenResizeModal();
                      triggerHaptic(10);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center justify-between transition-colors text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <div className="flex items-center gap-2.5">
                      <Ruler className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
                      <span className="font-medium text-[13px]">Планшет і безпека…</span>
                    </div>
                    <span className="text-[12px] font-mono tabular-nums text-[var(--sc-text-muted)]">
                      {project.dimensions.width}×{project.dimensions.depth} м
                    </span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenScenePassport();
                      triggerHaptic(10);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center gap-2.5 transition-colors text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <Download className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
                    <span className="font-medium text-[13px]">Паспорт сцени та експорт…</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenTechnicalRider();
                      triggerHaptic(10);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center gap-2.5 transition-colors text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <FileText className="w-4 h-4 text-[var(--sc-warning-text)] shrink-0" />
                    <span className="font-medium text-[13px]">Партитура та райдер…</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    id="header-menu-actors"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenActors();
                      triggerHaptic(10);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center gap-2.5 transition-colors text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <Route className="w-4 h-4 shrink-0 text-[var(--sc-accent-text)]" />
                    <span className="font-medium text-[13px]">Актори та шляхи…</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenQuickShift();
                      triggerHaptic(10);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center gap-2.5 transition-colors text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <Eye className="w-4 h-4 shrink-0 text-[var(--sc-text-muted)]" />
                    <span className="font-medium text-[13px]">Перестановки сцен…</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    id="header-menu-import-plan"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenImportPlan();
                      triggerHaptic(10);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center gap-2.5 transition-colors text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <FileUp className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
                    <span className="font-medium text-[13px] truncate">Імпорт плану (SVG / PDF / DXF)…</span>
                  </button>

                  {FEATURES.aiGenerator && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenAiGenerator();
                      triggerHaptic(10);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center gap-2.5 transition-colors text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <Sparkles className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
                    <span className="font-medium text-[13px]">ШІ Генератор реквізиту…</span>
                  </button>
                  )}

                  <span className="px-2 pt-1.5 pb-1 hidden min-[1024px]:block text-[11px] font-semibold uppercase tracking-wide text-[var(--sc-text-muted)]">Довідка</span>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenShortcuts();
                      triggerHaptic(8);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] hidden min-[1024px]:flex items-center justify-between gap-2 transition-colors text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <span className="flex items-center gap-2.5">
                      <Keyboard className="w-4 h-4 shrink-0 text-[var(--sc-text-muted)]" />
                      <span className="font-medium text-[13px]">Гарячі клавіші</span>
                    </span>
                    <kbd className="hidden min-[1024px]:inline text-[11px] font-mono text-[var(--sc-text-subtle)]">?</kbd>
                  </button>

                  {FEATURES.uiKit && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onOpenUiKit();
                      triggerHaptic(8);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center gap-2.5 transition-colors text-left cursor-pointer hover:bg-[var(--sc-elevated)]"
                  >
                    <Palette className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
                    <span className="font-medium text-[13px]">Дизайн-система (UI Kit)</span>
                  </button>
                  )}

                  <span className="px-2 pt-1.5 pb-1 block text-[11px] font-semibold uppercase tracking-wide text-[var(--sc-text-muted)]">Дані</span>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setIsMenuOpen(false);
                      onRequestReset();
                      triggerHaptic(10);
                    }}
                    className="w-full min-h-11 min-[1024px]:min-h-10 px-2.5 rounded-[5px] flex items-center gap-2.5 transition-colors text-left cursor-pointer hover:bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)]"
                  >
                    <RotateCcw className="w-4 h-4 shrink-0" />
                    <span className="font-medium text-[13px]">Скинути виставу</span>
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
