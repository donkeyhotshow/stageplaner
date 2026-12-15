import React, { useState, memo } from 'react';
import {
  ShieldAlert,
  AlertTriangle,
  CheckCircle2,
  EyeOff,
  PanelBottomClose,
  PanelBottomOpen,
  PanelRightClose,
  PanelRightOpen,
  ZoomIn,
  ZoomOut,
  Scan,
  Route,
  X,
} from 'lucide-react';
import { StageDimensions, StagePlacement, StageScene, UserProfile } from '../types';
import { StageSafetyReport } from '../types/safety';
import { PhysicsSafetySettings } from '../types/settings';
import { WorkspaceMode } from '../hooks/useWorkspaceLayout';
import { getCommandTooltip } from '../utils/commandRegistry';
import { triggerHaptic } from '../utils/CollisionEngine';
import { ESCAPE_PRIORITY, useEscapeLayer } from '../utils/editorShortcutRouter';

export interface StatusBarProps {
  workspaceMode: WorkspaceMode;
  onToggleWorkspaceMode: () => void;
  profile: UserProfile;
  onToggleProfile: () => void;
  dimensions: StageDimensions;
  onOpenResizeModal: () => void;
  currentScene?: StageScene;
  selectedPlacement: StagePlacement | null;
  selectedCount: number;
  objectCount: number;
  safetyReport: StageSafetyReport;
  safetySettings: PhysicsSafetySettings;
  isClearanceManualActive: boolean;
  onToggleClearanceCheck: () => void;
  onIgnorePlatformOverload: (platformInstanceId: string) => void;
  onSelectPlacement: (instanceId: string) => void;
  zoomPercent: number;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onZoomReset: () => void;
  onFitScreen: () => void;
  isTimelineCollapsed: boolean;
  onToggleTimelineCollapsed: () => void;
  isInspectorOpen: boolean;
  onToggleInspector: () => void;
}

export const StatusBar = memo(function StatusBar({
  workspaceMode,
  onToggleWorkspaceMode,
  profile,
  onToggleProfile,
  dimensions,
  onOpenResizeModal,
  currentScene,
  selectedPlacement,
  selectedCount,
  objectCount,
  safetyReport,
  safetySettings,
  isClearanceManualActive,
  onToggleClearanceCheck,
  onIgnorePlatformOverload,
  onSelectPlacement,
  zoomPercent,
  onZoomIn,
  onZoomOut,
  onZoomReset,
  onFitScreen,
  isTimelineCollapsed,
  onToggleTimelineCollapsed,
  isInspectorOpen,
  onToggleInspector,
}: StatusBarProps) {
  const [isSafetyPopoverOpen, setIsSafetyPopoverOpen] = useState(false);

  const activeOverloads = safetyReport.overloadedPlatforms.filter((p) => !p.isIgnored);
  const blockedCorridors = safetyReport.clearanceCorridors.filter((c) => c.isBlocked);
  const alertCount =
    activeOverloads.length +
    (safetyReport.weightLimitExceeded ? 1 : 0) +
    (safetyReport.heightLimitExceeded ? 1 : 0) +
    safetyReport.boundaryViolations.length +
    blockedCorridors.length;
  const hasBlocking = activeOverloads.length > 0 || safetyReport.hasBlockingViolation;

  useEscapeLayer(
    isSafetyPopoverOpen,
    ESCAPE_PRIORITY.POPOVER,
    () => setIsSafetyPopoverOpen(false),
    'statusbar-safety-popover'
  );

  return (
    <div
      id="app-status-bar"
      role="status"
      aria-label="Рядок стану сцени"
      className="hidden md:flex h-9 px-3 items-center justify-between gap-2.5 shrink-0 border-t border-[var(--sc-border)] bg-[var(--sc-surface)] text-[13px] text-[var(--sc-text-muted)] select-none z-25 relative"
    >
      {/* Left Zone: Mode, Display Profile, Dimensions, Scene & Selection Readout */}
      <div className="flex items-center gap-2 min-w-0 overflow-hidden">
        <button
          type="button"
          onClick={() => {
            onToggleWorkspaceMode();
            triggerHaptic(6);
          }}
          title="Перемкнути робочий режим (Планшет / Переміни)"
          className={`h-7 px-2.5 rounded-[5px] font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0 ${
            workspaceMode === 'changeover'
              ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)]'
              : 'hover:bg-[var(--sc-elevated)] text-[var(--sc-text)]'
          }`}
        >
          <span>{workspaceMode === 'changeover' ? 'Переміни' : 'Планшет'}</span>
        </button>

        <span className="text-[var(--sc-border)] shrink-0" aria-hidden="true">|</span>

        <button
          type="button"
          onClick={() => {
            onToggleProfile();
            triggerHaptic(6);
          }}
          title="Профіль відображення: Режисер (1) / Технік (2)"
          className="h-7 px-2.5 rounded-[5px] hover:bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] transition-colors cursor-pointer shrink-0"
        >
          {profile === 'technician' ? 'Технік' : 'Режисер'}
        </button>

        <span className="text-[var(--sc-border)] shrink-0" aria-hidden="true">|</span>

        <button
          type="button"
          onClick={onOpenResizeModal}
          title="Налаштувати розміри планшета сцени та фізичні обмеження"
          className="h-7 px-2.5 rounded-[5px] font-mono tabular-nums hover:bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] transition-colors cursor-pointer shrink-0"
        >
          {dimensions.width}×{dimensions.depth} м
        </button>

        <span className="text-[var(--sc-border)] hidden lg:inline shrink-0" aria-hidden="true">|</span>

        <span className="hidden lg:inline font-mono tabular-nums truncate text-[12px]">
          {selectedCount > 1
            ? `Вибрано: ${selectedCount} обʼєктів`
            : selectedPlacement
            ? `${selectedPlacement.name || 'Обʼєкт'} · X ${selectedPlacement.x.toFixed(2)}м · Y ${selectedPlacement.y.toFixed(2)}м · ${selectedPlacement.rotation || 0}°`
            : `${currentScene?.number || 'Сцена'} · ${objectCount} обʼєктів`}
        </span>
      </div>

      {/* Right Zone: On-demand Safety Indicator + Zoom + Panel Toggles */}
      <div className="flex items-center gap-1.5 shrink-0">
        {safetySettings.masterEnabled && (
          <div className="relative">
            <button
              type="button"
              id="statusbar-btn-safety"
              onClick={() => {
                setIsSafetyPopoverOpen((v) => !v);
                triggerHaptic(8);
              }}
              title="Навантаження та безпека сцени (відкривається на вимогу)"
              aria-expanded={isSafetyPopoverOpen}
              className={`h-7 px-2.5 rounded-[5px] flex items-center gap-1.5 font-medium transition-colors cursor-pointer ${
                alertCount > 0
                  ? hasBlocking
                    ? 'bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)]'
                    : 'bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)]'
                  : 'hover:bg-[var(--sc-elevated)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
              }`}
            >
              {alertCount > 0 ? (
                hasBlocking ? (
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                )
              ) : (
                <CheckCircle2 className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
              )}
              <span>
                {alertCount > 0 ? `Безпека (${alertCount})` : 'Безпека: ОК'}
              </span>
            </button>

            {isSafetyPopoverOpen && (
              <>
                <div
                  className="fixed inset-0 z-40"
                  onClick={() => setIsSafetyPopoverOpen(false)}
                  aria-hidden="true"
                />
                <div
                  id="statusbar-safety-popover"
                  role="dialog"
                  aria-label="Стан безпеки та навантаження сцени"
                  className="absolute right-0 bottom-full mb-2 w-88 max-w-[calc(100vw-24px)] rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] shadow-[0_8px_24px_rgba(0,0,0,0.22)] p-3.5 z-50 space-y-2.5 text-[13px]"
                >
                  <div className="flex items-center justify-between pb-1.5 border-b border-[var(--sc-border)]">
                    <span className="font-semibold">Фізика, навантаження та безпека</span>
                    <button
                      type="button"
                      onClick={() => setIsSafetyPopoverOpen(false)}
                      className="w-6 h-6 rounded-[4px] flex items-center justify-center text-[var(--sc-text-muted)] hover:bg-[var(--sc-elevated)] cursor-pointer"
                      aria-label="Закрити"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Clearance Check Toggle */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      id="btn-check-clearance"
                      onClick={() => {
                        onToggleClearanceCheck();
                        triggerHaptic(8);
                      }}
                      className={`flex-1 h-8 px-2.5 rounded-[6px] border flex items-center justify-center gap-1.5 font-medium transition-colors cursor-pointer ${
                        isClearanceManualActive || safetySettings.clearanceCheckEnabled
                          ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                          : 'bg-[var(--sc-elevated)] border-[var(--sc-border)] text-[var(--sc-text)]'
                      }`}
                    >
                      <Route className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {isClearanceManualActive || safetySettings.clearanceCheckEnabled
                          ? `Прохідність активна (≥${safetySettings.minClearanceMeters}м)`
                          : 'Перевірити проходи'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSafetyPopoverOpen(false);
                        onOpenResizeModal();
                      }}
                      className="h-8 px-2.5 rounded-[6px] border border-[var(--sc-border)] hover:bg-[var(--sc-elevated)] text-[11px] font-medium cursor-pointer"
                    >
                      Ліміти…
                    </button>
                  </div>

                  {/* Details */}
                  {alertCount === 0 ? (
                    <div className="p-2 rounded-[6px] bg-[var(--sc-accent-tint)] border border-[var(--sc-accent-border)] text-[var(--sc-accent-text)] flex items-center gap-2 text-[11px]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Перевантажень, порушень меж та вузьких проходів не виявлено.</span>
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-56 overflow-y-auto">
                      {(safetyReport.weightLimitExceeded || safetyReport.heightLimitExceeded) && (
                        <div className="p-2 rounded-[6px] bg-[var(--sc-danger-tint)] text-[var(--sc-danger-text)] text-[11px] space-y-0.5">
                          {safetyReport.weightLimitExceeded && safetyReport.maxTotalWeightKg !== null && (
                            <div className="font-semibold">
                              Перевищено вагу сцени: {safetyReport.totalStageWeightKg} / {safetyReport.maxTotalWeightKg} кг
                            </div>
                          )}
                          {safetyReport.heightLimitExceeded && safetyReport.maxHeightZ !== null && (
                            <div className="font-semibold">
                              Перевищено висоту Z: {safetyReport.maxStageElevationZ} / {safetyReport.maxHeightZ} м
                            </div>
                          )}
                        </div>
                      )}

                      {activeOverloads.map((plat) => (
                        <div
                          key={plat.platformInstanceId}
                          className="p-2 rounded-[6px] bg-[var(--sc-danger-tint)] flex items-center justify-between gap-2 text-[11px]"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              onSelectPlacement(plat.platformInstanceId);
                              setIsSafetyPopoverOpen(false);
                            }}
                            className="text-left flex-1 min-w-0 cursor-pointer hover:underline"
                          >
                            <div className="font-semibold text-[var(--sc-danger-text)] truncate">
                              Перегруз: {plat.platformName}
                            </div>
                            <div className="font-mono tabular-nums text-[var(--sc-text-muted)]">
                              {plat.currentLoadKg} / {plat.maxLoadKg} кг
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => onIgnorePlatformOverload(plat.platformInstanceId)}
                            className="h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[10px] font-medium flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <EyeOff className="w-3 h-3" />
                            <span>Ігнор</span>
                          </button>
                        </div>
                      ))}

                      {blockedCorridors.map((corridor) => (
                        <div
                          key={corridor.id}
                          className="p-2 rounded-[6px] bg-[var(--sc-warning-tint)] text-[11px]"
                        >
                          <div className="font-semibold text-[var(--sc-warning-text)]">
                            Вузький прохід: {corridor.label}
                          </div>
                          <div className="font-mono tabular-nums text-[var(--sc-text-muted)]">
                            {corridor.actualMinWidthMeters.toFixed(2)}м (мін. {corridor.requiredWidthMeters.toFixed(2)}м)
                          </div>
                        </div>
                      ))}

                      {safetyReport.boundaryViolations.slice(0, 4).map((bv) => (
                        <button
                          key={bv.instanceId}
                          type="button"
                          onClick={() => {
                            onSelectPlacement(bv.instanceId);
                            setIsSafetyPopoverOpen(false);
                          }}
                          className="w-full text-left p-2 rounded-[6px] bg-[var(--sc-warning-tint)] text-[11px] cursor-pointer hover:underline"
                        >
                          <span className="font-semibold text-[var(--sc-warning-text)]">
                            За межами: {bv.itemName} (+{bv.overflowMeters}м)
                          </span>
                        </button>
                      ))}
                    </div>
                  )}

                  <div className="pt-1.5 border-t border-[var(--sc-border)] flex items-center justify-between text-[11px] font-mono tabular-nums text-[var(--sc-text-muted)]">
                    <span>Сумарна вага: {safetyReport.totalStageWeightKg} кг</span>
                    <span>Макс. Z: {safetyReport.maxStageElevationZ} м</span>
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        <span className="text-[var(--sc-border)]" aria-hidden="true">|</span>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            id="statusbar-btn-zoom-out"
            onClick={() => {
              onZoomOut();
              triggerHaptic(6);
            }}
            title={getCommandTooltip('view.zoomOut')}
            aria-label="Зменшити масштаб"
            className="w-8 h-7 rounded-[5px] flex items-center justify-center hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)] cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            id="statusbar-btn-zoom-reset"
            onClick={() => {
              onZoomReset();
              triggerHaptic(6);
            }}
            title={getCommandTooltip('view.zoomReset')}
            className="h-7 px-2 rounded-[5px] font-mono tabular-nums font-semibold hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] cursor-pointer"
          >
            {zoomPercent}%
          </button>
          <button
            type="button"
            id="statusbar-btn-zoom-in"
            onClick={() => {
              onZoomIn();
              triggerHaptic(6);
            }}
            title={getCommandTooltip('view.zoomIn')}
            aria-label="Збільшити масштаб"
            className="w-8 h-7 rounded-[5px] flex items-center justify-center hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)] cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            id="statusbar-btn-fit-screen"
            onClick={() => {
              onFitScreen();
              triggerHaptic(8);
            }}
            title={getCommandTooltip('view.fitScreen')}
            aria-label="Вписати у вікно"
            className="w-8 h-7 rounded-[5px] flex items-center justify-center hover:bg-[var(--sc-elevated)] hover:text-[var(--sc-text)] cursor-pointer"
          >
            <Scan className="w-4 h-4" />
          </button>
        </div>

        <span className="text-[var(--sc-border)]" aria-hidden="true">|</span>

        {/* Panel Collapse Toggles */}
        <button
          type="button"
          id="statusbar-btn-toggle-timeline"
          onClick={() => {
            onToggleTimelineCollapsed();
            triggerHaptic(6);
          }}
          title={getCommandTooltip('workspace.toggleTimeline')}
          aria-pressed={!isTimelineCollapsed}
          className={`h-7 px-2.5 rounded-[5px] flex items-center gap-1.5 transition-colors cursor-pointer ${
            !isTimelineCollapsed
              ? 'text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
              : 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)]'
          }`}
        >
          {isTimelineCollapsed ? (
            <PanelBottomOpen className="w-4 h-4 shrink-0" />
          ) : (
            <PanelBottomClose className="w-4 h-4 shrink-0" />
          )}
          <span className="hidden lg:inline">Сцени</span>
        </button>

        <button
          type="button"
          id="statusbar-btn-toggle-inspector"
          onClick={() => {
            onToggleInspector();
            triggerHaptic(6);
          }}
          title={getCommandTooltip('workspace.toggleInspector')}
          aria-pressed={isInspectorOpen}
          className={`hidden lg:flex h-7 px-2.5 rounded-[5px] items-center gap-1.5 transition-colors cursor-pointer ${
            isInspectorOpen
              ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)]'
              : 'text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
          }`}
        >
          {isInspectorOpen ? (
            <PanelRightClose className="w-4 h-4 shrink-0" />
          ) : (
            <PanelRightOpen className="w-4 h-4 shrink-0" />
          )}
          <span>Інспектор</span>
        </button>
      </div>
    </div>
  );
});
