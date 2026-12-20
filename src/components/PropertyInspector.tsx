import React, { memo, useMemo, useState } from 'react';
import { PanelRightClose } from 'lucide-react';
import {
  ActorProfile,
  LayerVisibility,
  PlacementChangeLogEntry,
  SceneryItem,
  SceneDifference,
  StageDimensions,
  StagePlacement,
  StageScene,
} from '../types';
import { StageSafetyReport } from '../types/safety';
import { getCommandTooltip } from '../utils/commandRegistry';
import { triggerHaptic } from '../utils/CollisionEngine';
import { AlignmentType, DistributionType } from '../utils/geometry';
import { ScenerySymbolsDefs } from '../utils/scenerySilhouettes';
import { useInspectorSections } from '../hooks/useInspectorSections';
import { SceneryCatalogBrowser } from './SceneryCatalogBrowser';
import { SceneInspectorPanel } from './inspector/SceneInspectorPanel';
import { ObjectInspectorPanel } from './inspector/ObjectInspectorPanel';
import { GroupInspectorPanel } from './inspector/GroupInspectorPanel';
import { LayersInspectorPanel } from './inspector/LayersInspectorPanel';
import { HistoryInspectorPanel } from './inspector/HistoryInspectorPanel';

export interface PropertyInspectorProps {
  theme?: 'light' | 'dark';
  selectedPlacement: StagePlacement | null;
  selectedIds?: string[];
  selectedCount?: number;
  catalog: SceneryItem[];
  dimensions: StageDimensions;
  layers: LayerVisibility;
  currentScene?: StageScene;
  sceneDiff?: SceneDifference;
  actors?: ActorProfile[];
  masterScenery?: StagePlacement[];
  safetyReport?: StageSafetyReport;
  onUpdatePlacement: (instanceId: string, updated: Partial<StagePlacement>) => void;
  onScopedUpdatePlacement?: (
    instanceId: string,
    updated: Partial<StagePlacement>,
    scope: 'scene' | 'production'
  ) => void;
  onResetMasterOverride?: (instanceId: string) => void;
  onDetachFromMaster?: (instanceId: string) => void;
  onToggleMasterMembership?: (instanceId: string, makeMaster: boolean) => void;
  onStepZOrder?: (
    instanceId: string,
    direction: 'forward' | 'backward' | 'front' | 'back'
  ) => void;
  onUpdateScene?: (sceneId: string, updated: Partial<StageScene>) => void;
  onDeletePlacement?: (instanceId: string) => void;
  onDeleteSelected?: () => void;
  onDuplicatePlacement?: (instanceId: string) => void;
  onDuplicateSelected?: () => void;
  onToggleLockSelected?: () => void;
  onChangeLayers?: (updated: Partial<LayerVisibility>) => void;
  onHighlightDiffItem?: (instanceId: string, type: 'added' | 'removed' | 'moved') => void;
  onRotateGroup?: (deltaAngle: number) => void;
  onAlignSelected?: (alignment: AlignmentType) => void;
  onDistributeSelected?: (distribution: DistributionType) => void;
  onOpenResizeModal?: () => void;
  isNarrow?: boolean;
  isMobile?: boolean;
  onClose?: () => void;
  activeTab?: 'object' | 'layers' | 'library' | 'history';
  onTabChange?: (tab: 'object' | 'layers' | 'library' | 'history') => void;
  allPlacements?: StagePlacement[];
  onSelectPlacement?: (instanceId: string) => void;
  onSelectIds?: (ids: string[]) => void;
  onUpdatePlacementBatch?: (
    updates: Record<string, Partial<StagePlacement>>,
    commitToHistory?: boolean
  ) => void;
  onReorderLayers?: (zOrderUpdates: Record<string, number>) => void;
  onAddScenery?: (item: SceneryItem) => void;
  onCreateCustomScenery?: (item: SceneryItem) => void;
  onOpenImportPlan?: () => void;
  onOpenAiGenerator?: () => void;
  onOpenQuickAdd?: () => void;
  onOpenScenePassport?: () => void;
  objectChangeLogs?: Record<string, PlacementChangeLogEntry[]>;
  onRevertChangeLog?: (instanceId: string, entryId: string) => void;
}

export const PropertyInspector = memo(function PropertyInspector({
  theme = 'light',
  selectedPlacement,
  selectedIds = [],
  selectedCount = 0,
  catalog,
  dimensions,
  layers,
  currentScene,
  masterScenery,
  safetyReport,
  onUpdatePlacement,
  onScopedUpdatePlacement,
  onResetMasterOverride,
  onDetachFromMaster,
  onToggleMasterMembership,
  onStepZOrder,
  onUpdateScene,
  onDeletePlacement,
  onDeleteSelected,
  onDuplicatePlacement,
  onDuplicateSelected,
  onToggleLockSelected,
  onChangeLayers,
  onRotateGroup,
  onAlignSelected,
  onDistributeSelected,
  onOpenResizeModal,
  onClose,
  activeTab: controlledActiveTab,
  onTabChange,
  allPlacements = [],
  onSelectPlacement,
  onSelectIds,
  onUpdatePlacementBatch,
  onReorderLayers,
  onAddScenery,
  onCreateCustomScenery,
  onOpenImportPlan,
  onOpenAiGenerator,
  onOpenScenePassport,
  objectChangeLogs,
  onRevertChangeLog,
  isMobile = false,
}: PropertyInspectorProps) {
  const { openSections, toggleSection } = useInspectorSections();

  const effectiveSelectedIds = useMemo(() => {
    if (selectedIds && selectedIds.length > 0) return selectedIds;
    return selectedPlacement ? [selectedPlacement.instanceId] : [];
  }, [selectedIds, selectedPlacement]);

  const effectiveCount = Math.max(selectedCount, effectiveSelectedIds.length);
  const isMulti = effectiveCount > 1;
  const hasSelection = effectiveCount > 0;

  const [internalTab, setInternalTab] = useState<'object' | 'layers' | 'library' | 'history'>(
    'object'
  );
  const activeTab = controlledActiveTab || internalTab;

  const handleTabChange = (next: 'object' | 'layers' | 'library' | 'history') => {
    setInternalTab(next);
    onTabChange?.(next);
    triggerHaptic(6);
  };

  const catalogMap = useMemo(() => new Map(catalog.map((c) => [c.id, c])), [catalog]);
  const catalogItem = selectedPlacement
    ? catalogMap.get(selectedPlacement.elementId) || null
    : null;
  const isLocked = Boolean(
    selectedPlacement &&
      (selectedPlacement.isLocked || selectedPlacement.lock || selectedPlacement.locked)
  );

  const multiSelectionPlacements = useMemo(
    () => allPlacements.filter((p) => effectiveSelectedIds.includes(p.instanceId)),
    [allPlacements, effectiveSelectedIds]
  );

  const sceneTotalWeight = useMemo(() => {
    return Math.round(
      allPlacements.reduce((acc, p) => acc + (catalogMap.get(p.elementId)?.weight || 0), 0)
    );
  }, [allPlacements, catalogMap]);

  const dynamicTabLabel = isMulti
    ? `Група (${effectiveCount})`
    : selectedPlacement
    ? 'Об’єкт'
    : 'Сцена';

  return (
    <aside
      id="property-inspector-aside"
      className="w-full h-full flex flex-col overflow-hidden select-none bg-[var(--sc-surface)] text-[var(--sc-text)]"
      aria-label="Інспектор властивостей"
    >
      <svg className="w-0 h-0 absolute pointer-events-none" aria-hidden="true">
        <ScenerySymbolsDefs />
      </svg>

      {/* Top 4-Tab Header Bar */}
      <div className="px-2 pt-2 pb-1.5 border-b border-[var(--sc-border)] flex items-center gap-1 shrink-0 bg-[var(--sc-surface)]">
        <div
          role="tablist"
          aria-label="Вкладки інспектора"
          className="flex-1 grid grid-cols-4 gap-0.5 p-0.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] min-w-0"
        >
          {(
            [
              { id: 'object', label: dynamicTabLabel },
              { id: 'layers', label: 'Шари' },
              { id: 'library', label: 'Бібліотека' },
              { id: 'history', label: 'Історія' },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                id={`inspector-tab-${t.id}`}
                role="tab"
                aria-selected={active}
                onClick={() => handleTabChange(t.id)}
                className={`h-11 min-[1024px]:h-7 px-1 rounded-[4px] text-[11px] font-semibold truncate transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[var(--sc-surface)] text-[var(--sc-text)] border border-[var(--sc-border)]'
                    : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] border border-transparent'
                }`}
                title={t.label}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {onClose && !isMobile && (
          <button
            type="button"
            id="inspector-btn-collapse"
            onClick={onClose}
            className="w-11 h-11 min-[1024px]:w-8 min-[1024px]:h-8 rounded-[6px] flex items-center justify-center text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)] shrink-0 cursor-pointer"
            title={getCommandTooltip('workspace.toggleInspector', 'Згорнути інспектор')}
            aria-label="Згорнути інспектор"
          >
            <PanelRightClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scrollable Inspector Body */}
      <div
        className={`flex-1 min-h-0 ${
          activeTab === 'library'
            ? 'p-2.5 flex flex-col overflow-hidden'
            : 'p-2.5 overflow-y-auto space-y-2.5'
        }`}
      >
        {activeTab === 'object' && !hasSelection && (
          <SceneInspectorPanel
            theme={theme}
            currentScene={currentScene}
            dimensions={dimensions}
            allPlacements={allPlacements}
            catalog={catalog}
            selectedIds={effectiveSelectedIds}
            sceneTotalWeight={sceneTotalWeight}
            openSections={openSections}
            onToggleSection={toggleSection}
            onUpdateScene={onUpdateScene}
            onUpdatePlacement={onUpdatePlacement}
            onUpdatePlacementBatch={onUpdatePlacementBatch}
            onSelectIds={onSelectIds}
            onOpenResizeModal={onOpenResizeModal}
            onOpenScenePassport={onOpenScenePassport}
          />
        )}

        {activeTab === 'object' && selectedPlacement && !isMulti && (
          <ObjectInspectorPanel
            theme={theme}
            selectedPlacement={selectedPlacement}
            catalogMap={catalogMap}
            dimensions={dimensions}
            currentScene={currentScene}
            masterScenery={masterScenery}
            safetyReport={safetyReport}
            allPlacements={allPlacements}
            openSections={openSections}
            onToggleSection={toggleSection}
            onUpdatePlacement={onUpdatePlacement}
            onScopedUpdatePlacement={onScopedUpdatePlacement}
            onResetMasterOverride={onResetMasterOverride}
            onDetachFromMaster={onDetachFromMaster}
            onToggleMasterMembership={onToggleMasterMembership}
            onStepZOrder={onStepZOrder}
            onDuplicatePlacement={onDuplicatePlacement}
            onDeletePlacement={onDeletePlacement}
          />
        )}

        {activeTab === 'object' && isMulti && (
          <GroupInspectorPanel
            theme={theme}
            selectedPlacements={multiSelectionPlacements}
            effectiveCount={effectiveCount}
            catalogMap={catalogMap}
            dimensions={dimensions}
            openSections={openSections}
            onToggleSection={toggleSection}
            onUpdatePlacement={onUpdatePlacement}
            onUpdatePlacementBatch={onUpdatePlacementBatch}
            onToggleLockSelected={onToggleLockSelected}
            onDuplicateSelected={onDuplicateSelected}
            onDeleteSelected={onDeleteSelected}
            onRotateGroup={onRotateGroup}
            onAlignSelected={onAlignSelected}
            onDistributeSelected={onDistributeSelected}
          />
        )}

        {activeTab === 'layers' && (
          <LayersInspectorPanel
            theme={theme}
            placements={allPlacements}
            catalog={catalog}
            layers={layers}
            masterScenery={masterScenery}
            currentSceneId={currentScene?.id}
            selectedInstanceId={selectedPlacement?.instanceId}
            selectedIds={effectiveSelectedIds}
            onSelectPlacement={onSelectPlacement}
            onSelectIds={onSelectIds}
            onUpdatePlacement={onUpdatePlacement}
            onReorderLayers={onReorderLayers}
            onChangeLayers={onChangeLayers}
            onDuplicatePlacement={onDuplicatePlacement}
            onDeletePlacement={onDeletePlacement}
            onResetMasterOverride={onResetMasterOverride}
            onDetachFromMaster={onDetachFromMaster}
            onToggleMasterMembership={onToggleMasterMembership}
            onStepZOrder={onStepZOrder}
          />
        )}

        {activeTab === 'library' && (
          <SceneryCatalogBrowser
            catalog={catalog}
            layers={layers}
            theme={theme}
            onAddScenery={(item) => onAddScenery?.(item)}
            onCreateCustomScenery={onCreateCustomScenery}
            onOpenImportPlan={onOpenImportPlan}
            onOpenAiGenerator={onOpenAiGenerator}
          />
        )}

        {activeTab === 'history' && (
          <HistoryInspectorPanel
            selectedPlacement={selectedPlacement}
            catalogItem={catalogItem}
            isLocked={isLocked}
            objectChangeLogs={objectChangeLogs}
            onRevertChangeLog={onRevertChangeLog}
          />
        )}
      </div>
    </aside>
  );
});
