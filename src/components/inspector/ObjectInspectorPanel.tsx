import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bookmark,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  Layers,
  Lightbulb,
  Link2,
  Lock,
  RotateCcw,
  RotateCw,
  Shield,
  Sliders,
  Sparkles,
  Trash2,
  Unlink,
  Unlink2,
  Unlock,
} from 'lucide-react';
import { SceneryItem, StageDimensions, StagePlacement, StageScene } from '../../types';
import { StageSafetyReport } from '../../types/safety';
import { getCommandTooltip } from '../../utils/commandRegistry';
import { detectSoftCollisions } from '../../utils/CollisionEngine';
import { findSameZOrderPeers } from '../../utils/geometry';
import { getMasterOverrideStatus } from '../../utils/migration';
import {
  computeLightingIntersections,
  computeLightingRadiusOverlaps,
  getSpotlightRadiusSpec,
  isLightingItem,
} from '../../utils/lightingZones';
import { ScenerySilhouette } from '../../utils/scenerySilhouettes';
import { NumericInput } from '../../design-system';
import { InspectorSectionId } from '../../hooks/useInspectorSections';
import { SectionAccordion } from './SectionAccordion';

const MATERIAL_PRESETS = [
  { id: 'wood-oak', name: 'Дуб світлий', color: '#B68453' },
  { id: 'metal-dark', name: 'Темний метал', color: '#334155' },
  { id: 'velvet-crimson', name: 'Оксамит бордо', color: '#B91C1C' },
  { id: 'marble-white', name: 'Білий мармур', color: '#E2E8F0' },
  { id: 'gold-leaf', name: 'Золоте тиснення', color: '#D97706' },
  { id: 'fabric-linen', name: 'Лляна тканина', color: '#D6C7B2' },
  { id: 'studio-black', name: 'Чорний матовий', color: '#1E293B' },
  { id: 'painted-white', name: 'Білий матовий', color: '#F8FAFC' },
];

const BEAM_COLOR_PRESETS = [
  { label: 'Теплий білий', hex: '#FDE68A' },
  { label: 'Холодний білий', hex: '#E0F2FE' },
  { label: 'Золотий', hex: '#F59E0B' },
  { label: 'Синій нічний', hex: '#3B82F6' },
  { label: 'Пурпурний', hex: '#C084FC' },
  { label: 'Червоний', hex: '#F87171' },
];

const CATEGORY_NAMES_UK: Record<string, string> = {
  furniture: 'Меблі',
  scenery: 'Декорації',
  structure: 'Сценічні конструкції',
  lighting: 'Світло',
  textile: 'Текстиль',
};

const QUICK_TAG_SUGGESTIONS = ['Акт I', 'Акт II', 'Авансцена', 'Арьєр', 'Світло', 'Механізація'];

const COLOR_LABEL_PALETTE = [
  { hex: '', label: 'Без мітки' },
  { hex: '#5BD4B0', label: 'Бірюзова' },
  { hex: '#3B82F6', label: 'Синя' },
  { hex: '#E9C36B', label: 'Золота' },
  { hex: '#E16A70', label: 'Червона' },
  { hex: '#A855F7', label: 'Фіолетова' },
];

export interface ObjectInspectorPanelProps {
  theme: 'light' | 'dark';
  selectedPlacement: StagePlacement;
  catalogMap: Map<string, SceneryItem>;
  dimensions: StageDimensions;
  currentScene?: StageScene;
  masterScenery?: StagePlacement[];
  safetyReport?: StageSafetyReport;
  allPlacements: StagePlacement[];
  openSections: Record<InspectorSectionId, boolean>;
  onToggleSection: (id: InspectorSectionId) => void;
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
  onDuplicatePlacement?: (instanceId: string) => void;
  onDeletePlacement?: (instanceId: string) => void;
}

export function ObjectInspectorPanel({
  theme,
  selectedPlacement,
  catalogMap,
  dimensions,
  currentScene,
  masterScenery,
  safetyReport,
  allPlacements,
  openSections,
  onToggleSection,
  onUpdatePlacement,
  onScopedUpdatePlacement,
  onResetMasterOverride,
  onDetachFromMaster,
  onToggleMasterMembership,
  onStepZOrder,
  onDuplicatePlacement,
  onDeletePlacement,
}: ObjectInspectorPanelProps) {
  const catalogItem = catalogMap.get(selectedPlacement.elementId) || null;
  const isLocked = Boolean(
    selectedPlacement.isLocked || selectedPlacement.lock || selectedPlacement.locked
  );
  const isLighting = isLightingItem(catalogItem);
  const isNonPhysical =
    isLighting || ((catalogItem?.weight ?? 0) === 0 && !catalogItem?.isLoadBearing);

  const overrideStatus = useMemo(
    () => getMasterOverrideStatus(masterScenery, selectedPlacement.instanceId, currentScene?.id || ''),
    [masterScenery, selectedPlacement.instanceId, currentScene?.id]
  );

  const [masterEditScope, setMasterEditScope] = useState<'production' | 'scene'>('production');
  const [isLockRatio, setIsLockRatio] = useState(true);
  const [scaleCollisionWarning, setScaleCollisionWarning] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [tagDraft, setTagDraft] = useState('');
  const [notesDraft, setNotesDraft] = useState('');

  useEffect(() => {
    setNameDraft(selectedPlacement.name || catalogItem?.name || '');
    setTagDraft(selectedPlacement.tag || '');
    setNotesDraft(selectedPlacement.customNotes || '');
  }, [
    selectedPlacement.instanceId,
    selectedPlacement.name,
    selectedPlacement.tag,
    selectedPlacement.customNotes,
    catalogItem?.name,
  ]);

  useEffect(() => {
    setMasterEditScope(overrideStatus.hasSceneOverride ? 'scene' : 'production');
  }, [selectedPlacement.instanceId, overrideStatus.hasSceneOverride]);

  useEffect(() => {
    if (!scaleCollisionWarning) return;
    const t = window.setTimeout(() => setScaleCollisionWarning(null), 2800);
    return () => window.clearTimeout(t);
  }, [scaleCollisionWarning]);

  const applySingleUpdate = (patch: Partial<StagePlacement>) => {
    const isTogglingLock = 'isLocked' in patch || 'lock' in patch || 'locked' in patch;
    if (isLocked && !isTogglingLock) return;

    if (overrideStatus.isMaster && onScopedUpdatePlacement && !isTogglingLock) {
      onScopedUpdatePlacement(selectedPlacement.instanceId, patch, masterEditScope);
    } else {
      onUpdatePlacement(selectedPlacement.instanceId, patch);
    }
  };

  const currentWidthM = Number(((catalogItem?.width || 1) * (selectedPlacement.scaleX || 1)).toFixed(2));
  const currentDepthM = Number(((catalogItem?.depth || 1) * (selectedPlacement.scaleY || 1)).toFixed(2));

  const handleDimensionChange = (axis: 'width' | 'depth', nextMeters: number) => {
    if (!catalogItem || isLocked) return;
    const safeMeters = Math.max(0.2, Math.min(25, nextMeters));
    const baseW = Math.max(0.1, catalogItem.width || 1);
    const baseD = Math.max(0.1, catalogItem.depth || 1);

    let nextScaleX = selectedPlacement.scaleX || 1;
    let nextScaleY = selectedPlacement.scaleY || 1;

    if (axis === 'width') {
      nextScaleX = Number((safeMeters / baseW).toFixed(3));
      if (isLockRatio) {
        const ratio = nextScaleX / (selectedPlacement.scaleX || 1);
        nextScaleY = Number((nextScaleY * ratio).toFixed(3));
      }
    } else {
      nextScaleY = Number((safeMeters / baseD).toFixed(3));
      if (isLockRatio) {
        const ratio = nextScaleY / (selectedPlacement.scaleY || 1);
        nextScaleX = Number((nextScaleX * ratio).toFixed(3));
      }
    }

    const candidate = { ...selectedPlacement, scaleX: nextScaleX, scaleY: nextScaleY };
    const nextList = allPlacements.map((p) =>
      p.instanceId === selectedPlacement.instanceId ? candidate : p
    );
    const col = detectSoftCollisions(nextList, catalogMap, { triggerHapticsOnNew: false });
    if (col.collidingIds.has(selectedPlacement.instanceId)) {
      setScaleCollisionWarning('Зміна габаритів спричиняє перетин із сусіднім об’єктом.');
    }

    applySingleUpdate({ scaleX: nextScaleX, scaleY: nextScaleY });
  };

  const spotlightSpec = useMemo(() => {
    if (!isLighting || !catalogItem) return null;
    return getSpotlightRadiusSpec(selectedPlacement, catalogItem);
  }, [selectedPlacement, catalogItem, isLighting]);

  const illuminatedTargets = useMemo(() => {
    if (!isLighting) return [];
    const analysis = computeLightingIntersections(allPlacements, catalogMap);
    const hits = analysis.illuminatedPropsByLightId.get(selectedPlacement.instanceId) || [];
    const hitIdSet = new Set(hits.map((h) => h.propId));
    return allPlacements.filter((p) => hitIdSet.has(p.instanceId));
  }, [selectedPlacement.instanceId, isLighting, allPlacements, catalogMap]);

  const overlappingSpots = useMemo(() => {
    if (!isLighting) return [];
    const analysis = computeLightingRadiusOverlaps(allPlacements, catalogMap);
    const summaries = analysis.overlapsByLightId.get(selectedPlacement.instanceId) || [];
    return summaries.map((s) => ({
      id: s.otherLightId,
      name: s.otherLightName,
      overlapAreaSqM: s.overlapAreaSqM,
    }));
  }, [selectedPlacement.instanceId, isLighting, allPlacements, catalogMap]);

  const currentZOrder = Number.isFinite(selectedPlacement.zOrder)
    ? Math.round(selectedPlacement.zOrder as number)
    : 0;
  const sameZOrderPeers = useMemo(
    () => findSameZOrderPeers(selectedPlacement, allPlacements),
    [allPlacements, selectedPlacement]
  );

  return (
    <div id="inspector-object-panel" className="space-y-2.5">
      {/* Core Header Card: Name, Category, Lock & Quick Actions */}
      <div className="p-2.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] space-y-2">
        <div className="flex items-start gap-2">
          <div className="w-10 h-10 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-canvas)] flex items-center justify-center shrink-0 overflow-hidden">
            <svg width="32" height="32" viewBox="-22 -22 44 44" className="overflow-visible">
              {catalogItem && (
                <ScenerySilhouette
                  item={catalogItem}
                  placement={selectedPlacement}
                  w={24}
                  d={24}
                  theme={theme}
                />
              )}
            </svg>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <input
              type="text"
              value={nameDraft}
              disabled={isLocked}
              onChange={(e) => setNameDraft(e.target.value)}
              onBlur={() => {
                const trimmed = nameDraft.trim();
                if (trimmed && trimmed !== (selectedPlacement.name || catalogItem?.name)) {
                  applySingleUpdate({ name: trimmed });
                }
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
              }}
              aria-label="Назва об’єкта"
              className="w-full h-11 min-[1024px]:h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[13px] font-semibold text-[var(--sc-text)] focus:outline-none focus:border-[var(--sc-accent)] disabled:opacity-70"
            />

            <div className="flex items-center justify-between gap-1.5 text-[11px]">
              <span className="text-[var(--sc-text-muted)] font-medium truncate">
                {CATEGORY_NAMES_UK[catalogItem?.category || 'scenery'] || 'Декорація'}
              </span>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    applySingleUpdate({
                      isLocked: !isLocked,
                      lock: !isLocked,
                      locked: !isLocked,
                    })
                  }
                  title={getCommandTooltip('edit.toggleLock')}
                  aria-label={isLocked ? 'Зняти фіксацію з об’єкта' : 'Зафіксувати об’єкт'}
                  aria-pressed={isLocked}
                  className={`min-h-8 px-2 rounded-[4px] border flex items-center gap-1 font-semibold cursor-pointer ${
                    isLocked
                      ? 'bg-[var(--sc-warning-tint)] border-[var(--sc-warning)] text-[var(--sc-warning-text)]'
                      : 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
                  }`}
                >
                  {isLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
                  <span>{isLocked ? 'Зафіксовано' : 'Не зафіксовано'}</span>
                </button>

                {onDuplicatePlacement && (
                  <button
                    type="button"
                    onClick={() => onDuplicatePlacement(selectedPlacement.instanceId)}
                    title={getCommandTooltip('edit.duplicate')}
                    aria-label="Дублювати"
                    className="w-11 h-11 min-[1024px]:w-6 min-[1024px]:h-6 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] flex items-center justify-center text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer"
                  >
                    <Copy className="w-3 h-3" />
                  </button>
                )}

                {onDeletePlacement && (
                  <button
                    type="button"
                    disabled={isLocked}
                    onClick={() => onDeletePlacement(selectedPlacement.instanceId)}
                    title={
                      isLocked
                        ? 'Зніміть фіксацію (L), щоб видалити об’єкт'
                        : getCommandTooltip('edit.delete')
                    }
                    aria-label="Видалити"
                    className="w-11 h-11 min-[1024px]:w-6 min-[1024px]:h-6 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-danger-tint)] flex items-center justify-center text-[var(--sc-danger-text)] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Master Layer Origin & Edit Scope Selector */}
        {overrideStatus.isMaster && (
          <div className="pt-2 border-t border-[var(--sc-border)] space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="flex items-center gap-1 font-semibold text-[var(--sc-accent-text)]">
                <Bookmark className="w-3.5 h-3.5" />
                <span>
                  {overrideStatus.hasSceneOverride
                    ? 'Базовий з локальним перевизначенням'
                    : 'Базовий об’єкт (Master Layer)'}
                </span>
              </span>
              {overrideStatus.hasSceneOverride && onResetMasterOverride && (
                <button
                  type="button"
                  onClick={() => onResetMasterOverride(selectedPlacement.instanceId)}
                  className="px-1.5 py-0.5 rounded-[4px] bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)] font-semibold text-[10px] flex items-center gap-1 cursor-pointer hover:opacity-90"
                  title="Скинути локальні зміни в цій картині до базових значень"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Скинути</span>
                </button>
              )}
            </div>

            {onScopedUpdatePlacement && (
              <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)]">
                <button
                  type="button"
                  onClick={() => setMasterEditScope('production')}
                  className={`h-11 min-[1024px]:h-6 px-1.5 rounded-[3px] text-[10px] font-semibold cursor-pointer transition-colors ${
                    masterEditScope === 'production'
                      ? 'bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)]'
                      : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
                  }`}
                >
                  Вся постановка
                </button>
                <button
                  type="button"
                  onClick={() => setMasterEditScope('scene')}
                  className={`h-11 min-[1024px]:h-6 px-1.5 rounded-[3px] text-[10px] font-semibold cursor-pointer transition-colors ${
                    masterEditScope === 'scene'
                      ? 'bg-[var(--sc-warning-tint)] text-[var(--sc-warning-text)]'
                      : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
                  }`}
                >
                  Поточна картина
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* DEFAULT VISIBLE: Coordinates X / Y / Z + Dimensions + Rotation + Material/Color */}
      <div className="p-2.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] space-y-2.5">
        <div className="grid grid-cols-3 gap-1.5">
          <NumericInput
            label="X (CL)"
            unit="м"
            value={Number((selectedPlacement.x || 0).toFixed(2))}
            min={-30}
            max={30}
            step={0.1}
            precision={2}
            disabled={isLocked}
            onChange={(val) => applySingleUpdate({ x: val })}
          />
          <NumericInput
            label="Y (PL)"
            unit="м"
            value={Number((selectedPlacement.y || 0).toFixed(2))}
            min={-15}
            max={40}
            step={0.1}
            precision={2}
            disabled={isLocked}
            onChange={(val) => applySingleUpdate({ y: val })}
          />
          <NumericInput
            label="Z висота"
            unit="м"
            value={Number((selectedPlacement.z || 0).toFixed(2))}
            min={0}
            max={dimensions.maxHeightZ || 12}
            step={0.1}
            precision={2}
            disabled={isLocked}
            onChange={(val) => applySingleUpdate({ z: val })}
          />
        </div>

        {/* Width, Depth, Height + Proportional Lock */}
        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-[var(--sc-text-muted)]">
              Габарити (Ш × Г × В)
            </span>
            <button
              type="button"
              onClick={() => setIsLockRatio((v) => !v)}
              className={`h-11 min-[1024px]:h-6 px-1.5 rounded-[4px] border text-[10px] font-semibold flex items-center gap-1 cursor-pointer ${
                isLockRatio
                  ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                  : 'bg-[var(--sc-elevated)] border-[var(--sc-border)] text-[var(--sc-text-muted)]'
              }`}
              title="Зберігати пропорції при зміні ширини чи глибини"
            >
              {isLockRatio ? <Link2 className="w-3 h-3" /> : <Unlink2 className="w-3 h-3" />}
              <span>Пропорції</span>
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <NumericInput
              label="Ширина"
              unit="м"
              value={currentWidthM}
              min={0.2}
              max={25}
              step={0.1}
              precision={2}
              disabled={isLocked}
              onChange={(val) => handleDimensionChange('width', val)}
            />
            <NumericInput
              label="Глибина"
              unit="м"
              value={currentDepthM}
              min={0.2}
              max={25}
              step={0.1}
              precision={2}
              disabled={isLocked}
              onChange={(val) => handleDimensionChange('depth', val)}
            />
            <NumericInput
              label="Висота"
              unit="м"
              value={Number((catalogItem?.height || 1).toFixed(2))}
              min={0.1}
              max={12}
              step={0.1}
              precision={2}
              disabled
              onChange={() => {}}
            />
          </div>
          {scaleCollisionWarning && (
            <p className="text-[11px] text-[var(--sc-warning-text)] flex items-center gap-1 pt-0.5">
              <AlertTriangle className="w-3 h-3 shrink-0" />
              <span>{scaleCollisionWarning}</span>
            </p>
          )}
        </div>

        {/* Rotation */}
        <div className="flex items-end gap-1.5">
          <div className="flex-1">
            <NumericInput
              label="Поворот"
              unit="°"
              value={Math.round(selectedPlacement.rotation || 0)}
              min={-360}
              max={360}
              step={5}
              precision={0}
              disabled={isLocked}
              onChange={(val) => applySingleUpdate({ rotation: ((val % 360) + 360) % 360 })}
            />
          </div>
          <button
            type="button"
            disabled={isLocked}
            onClick={() =>
              applySingleUpdate({
                rotation: Math.round((selectedPlacement.rotation + 90) % 360),
              })
            }
            className="h-11 min-[1024px]:h-8 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-mono font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40"
            title={getCommandTooltip('edit.rotate90')}
          >
            <RotateCw className="w-3.5 h-3.5" />
            <span>+90°</span>
          </button>
          <button
            type="button"
            disabled={isLocked}
            onClick={() => applySingleUpdate({ rotation: 0 })}
            className="h-11 min-[1024px]:h-8 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-mono cursor-pointer disabled:opacity-40"
            title="Скинути кут повороту на 0°"
          >
            0°
          </button>
        </div>

        {/* Material & Color */}
        <div className="grid grid-cols-[1fr_auto] gap-2 items-end pt-1 border-t border-[var(--sc-border)]">
          <div>
            <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
              Матеріал ({catalogItem?.material || 'стандарт'})
            </label>
            <select
              disabled={isLocked}
              value={
                MATERIAL_PRESETS.find(
                  (m) =>
                    m.color.toLowerCase() ===
                    (selectedPlacement.customColor || catalogItem?.color || '').toLowerCase()
                )?.id || 'custom'
              }
              onChange={(e) => {
                const preset = MATERIAL_PRESETS.find((m) => m.id === e.target.value);
                if (preset) applySingleUpdate({ customColor: preset.color });
              }}
              className="w-full h-11 min-[1024px]:h-8 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] text-[12px] text-[var(--sc-text)] disabled:opacity-40"
            >
              <option value="custom">Поточний колір</option>
              {MATERIAL_PRESETS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
              Колір
            </label>
            <label className="h-11 min-[1024px]:h-8 px-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-elevated)] flex items-center gap-1.5 cursor-pointer">
              <input
                type="color"
                disabled={isLocked}
                value={selectedPlacement.customColor || catalogItem?.color || '#B68453'}
                onChange={(e) => applySingleUpdate({ customColor: e.target.value })}
                className="w-4 h-4 rounded border-0 bg-transparent cursor-pointer"
              />
              <span className="font-mono text-[10px] text-[var(--sc-text-muted)]">
                {(selectedPlacement.customColor || catalogItem?.color || '#B68453').toUpperCase()}
              </span>
            </label>
          </div>
        </div>
      </div>

      {/* SPECIALIZED SECTION FOR LIGHTING */}
      {isLighting && spotlightSpec && (
        <SectionAccordion
          id="lighting"
          title="Світловий промінь і перекриття"
          icon={Lightbulb}
          isOpen={openSections.lighting}
          onToggle={onToggleSection}
          badge={
            <span className="text-[10px] font-mono tabular-nums text-[var(--sc-warning-text)]">
              Ø {(spotlightSpec.radius * 2).toFixed(1)} м
            </span>
          }
        >
          <div className="grid grid-cols-2 gap-1.5">
            <NumericInput
              label="Радіус плями"
              unit="м"
              value={Number(spotlightSpec.radius.toFixed(2))}
              min={0.5}
              max={12}
              step={0.25}
              precision={2}
              disabled={isLocked}
              onChange={(val) => applySingleUpdate({ lightRadius: val })}
            />
            <NumericInput
              label="Винос променя"
              unit="м"
              value={Number(spotlightSpec.beamOffset.toFixed(2))}
              min={-8}
              max={8}
              step={0.25}
              precision={2}
              disabled={isLocked}
              onChange={(val) => applySingleUpdate({ lightBeamOffset: val })}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] text-[var(--sc-text-muted)]">
              <span>Колір фільтра (Gel)</span>
              <button
                type="button"
                disabled={isLocked}
                onClick={() => {
                  const targetY = (dimensions.depth || 8) / 2;
                  const angle = Math.round(
                    ((Math.atan2(0 - selectedPlacement.x, targetY - selectedPlacement.y) * 180) /
                      Math.PI +
                      360) %
                      360
                  );
                  applySingleUpdate({ rotation: angle });
                }}
                className="text-[11px] font-semibold text-[var(--sc-accent-text)] flex items-center gap-1 hover:underline cursor-pointer disabled:opacity-40"
              >
                <Crosshair className="w-3 h-3" />
                <span>На центр сцени</span>
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {BEAM_COLOR_PRESETS.map((c) => {
                const active =
                  (selectedPlacement.customColor || catalogItem?.color || '').toLowerCase() ===
                  c.hex.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    type="button"
                    disabled={isLocked}
                    onClick={() => applySingleUpdate({ customColor: c.hex })}
                    title={c.label}
                    className={`w-6 h-6 rounded-[4px] border cursor-pointer transition-transform ${
                      active ? 'border-[var(--sc-text)] scale-110' : 'border-[var(--sc-border)]'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>
          </div>

          {(overlappingSpots.length > 0 || illuminatedTargets.length > 0) && (
            <div className="pt-1.5 border-t border-[var(--sc-border)] space-y-1 text-[11px] text-[var(--sc-text-muted)]">
              {overlappingSpots.length > 0 && (
                <div>
                  Перекриття променів ({overlappingSpots.length}):{' '}
                  <span className="text-[var(--sc-text)]">
                    {overlappingSpots.map((s) => s.name).join(', ')}
                  </span>
                </div>
              )}
              {illuminatedTargets.length > 0 && (
                <div>
                  У світловій зоні ({illuminatedTargets.length}):{' '}
                  <span className="text-[var(--sc-text)]">
                    {illuminatedTargets
                      .slice(0, 4)
                      .map((p) => p.name || catalogMap.get(p.elementId)?.name || 'Об’єкт')
                      .join(', ')}
                    {illuminatedTargets.length > 4 ? ` +${illuminatedTargets.length - 4}` : ''}
                  </span>
                </div>
              )}
            </div>
          )}
        </SectionAccordion>
      )}

      {/* PHYSICS & LOAD-BEARING SECTION (Filtered out for non-physical/light elements!) */}
      {!isNonPhysical && (
        <SectionAccordion
          id="physics"
          title="Вага, навантаження і фізика"
          icon={Shield}
          isOpen={openSections.physics}
          onToggle={onToggleSection}
          badge={
            <span className="text-[10px] font-mono tabular-nums text-[var(--sc-text-muted)]">
              {catalogItem?.weight || 0} кг
            </span>
          }
        >
          {(() => {
            const platReport = safetyReport?.platformLoadsById?.[selectedPlacement.instanceId];
            const isLoadBearing = Boolean(catalogItem?.isLoadBearing || catalogItem?.isPlatform);
            return (
              <div className="space-y-1.5 text-[11px]">
                <div className="grid grid-cols-2 gap-2">
                  <div className="p-2 rounded-[4px] bg-[var(--sc-surface)] border border-[var(--sc-border)]">
                    <div className="text-[var(--sc-text-muted)]">Власна вага</div>
                    <div className="font-mono tabular-nums font-semibold text-[12px] text-[var(--sc-text)]">
                      {catalogItem?.weight ?? 0} кг
                    </div>
                  </div>
                  <div className="p-2 rounded-[4px] bg-[var(--sc-surface)] border border-[var(--sc-border)]">
                    <div className="text-[var(--sc-text-muted)]">Несуча здатність</div>
                    <div className="font-mono tabular-nums font-semibold text-[12px] text-[var(--sc-text)]">
                      {isLoadBearing ? `${catalogItem?.maxLoadKg ?? 400} кг` : 'Не несуча'}
                    </div>
                  </div>
                </div>

                {platReport && (
                  <div
                    className={`p-2 rounded-[4px] border flex items-center justify-between ${
                      platReport.isOverloaded
                        ? 'bg-[var(--sc-danger-tint)] border-[var(--sc-danger)] text-[var(--sc-danger-text)]'
                        : 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text)]'
                    }`}
                  >
                    <span>Поточне навантаження зверху</span>
                    <span className="font-mono font-semibold tabular-nums">
                      {platReport.currentLoadKg} / {platReport.maxLoadKg} кг
                    </span>
                  </div>
                )}
              </div>
            );
          })()}
        </SectionAccordion>
      )}

      {/* Z-ORDER, MASTER LAYER & TECHNICAL TAGS */}
      <SectionAccordion
        id="layersAndTags"
        title="Z-порядок, Master Layer і теги"
        icon={Layers}
        isOpen={openSections.layersAndTags}
        onToggle={onToggleSection}
        badge={
          <span className="text-[10px] font-mono tabular-nums text-[var(--sc-text-muted)]">
            #{currentZOrder}
          </span>
        }
      >
        <div className="space-y-1">
          <div className="flex items-center justify-between text-[11px] text-[var(--sc-text-muted)]">
            <span>Порядок накладання (Z-Index: #{currentZOrder})</span>
            {sameZOrderPeers.length > 0 && (
              <span className="text-[var(--sc-warning-text)] font-medium">
                спільний ({sameZOrderPeers.length + 1})
              </span>
            )}
          </div>
          {onStepZOrder && (
            <div className="grid grid-cols-4 gap-1">
              {(
                [
                  { dir: 'back', label: 'Назад' },
                  { dir: 'backward', label: 'Нижче' },
                  { dir: 'forward', label: 'Вище' },
                  { dir: 'front', label: 'Наверх' },
                ] as const
              ).map((btn) => (
                <button
                  key={btn.dir}
                  type="button"
                  onClick={() => onStepZOrder(selectedPlacement.instanceId, btn.dir)}
                  className="h-11 min-[1024px]:h-7 px-1 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] text-[10px] font-semibold cursor-pointer"
                >
                  {btn.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {(onToggleMasterMembership || onDetachFromMaster) && (
          <div className="pt-1.5 border-t border-[var(--sc-border)] flex items-center justify-between gap-2">
            <span className="text-[11px] text-[var(--sc-text-muted)]">
              Приналежність до Master Layer
            </span>
            {overrideStatus.isMaster ? (
              <div className="flex items-center gap-1">
                {onDetachFromMaster && (
                  <button
                    type="button"
                    onClick={() => onDetachFromMaster(selectedPlacement.instanceId)}
                    className="h-11 min-[1024px]:h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-surface-hover)] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Unlink className="w-3 h-3" />
                    <span>Від’єднати</span>
                  </button>
                )}
              </div>
            ) : (
              onToggleMasterMembership && (
                <button
                  type="button"
                  onClick={() => onToggleMasterMembership(selectedPlacement.instanceId, true)}
                  className="h-11 min-[1024px]:h-7 px-2 rounded-[4px] border border-[var(--sc-accent-border)] bg-[var(--sc-accent-tint)] text-[var(--sc-accent-text)] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <Bookmark className="w-3 h-3" />
                  <span>У Master</span>
                </button>
              )
            )}
          </div>
        )}

        <div className="pt-1.5 border-t border-[var(--sc-border)] space-y-1.5">
          <label className="block text-[11px] text-[var(--sc-text-muted)]">Технічний тег</label>
          <input
            type="text"
            disabled={isLocked}
            value={tagDraft}
            onChange={(e) => setTagDraft(e.target.value)}
            onBlur={() => applySingleUpdate({ tag: tagDraft.trim() || undefined })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
            }}
            placeholder="Напр., Акт I, Штанкет №3…"
            className="w-full h-11 min-[1024px]:h-7 px-2 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[11px] text-[var(--sc-text)]"
          />
          <div className="flex flex-wrap gap-1">
            {QUICK_TAG_SUGGESTIONS.map((t) => (
              <button
                key={t}
                type="button"
                disabled={isLocked}
                onClick={() => {
                  setTagDraft(t);
                  applySingleUpdate({ tag: t });
                }}
                className={`h-5 px-1.5 rounded-[3px] text-[10px] border cursor-pointer ${
                  tagDraft === t
                    ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)] font-semibold'
                    : 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)]'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 pt-0.5">
            <span className="text-[10px] text-[var(--sc-text-muted)] mr-1">Мітка:</span>
            {COLOR_LABEL_PALETTE.map((c) => (
              <button
                key={c.label}
                type="button"
                disabled={isLocked}
                onClick={() => applySingleUpdate({ colorLabel: c.hex || undefined })}
                title={c.label}
                className={`w-5 h-5 rounded-[4px] border flex items-center justify-center cursor-pointer ${
                  (selectedPlacement.colorLabel || '') === c.hex
                    ? 'border-[var(--sc-text)] ring-1 ring-[var(--sc-accent)]'
                    : 'border-[var(--sc-border)]'
                }`}
                style={{ backgroundColor: c.hex || 'var(--sc-surface)' }}
              >
                {!c.hex && <span className="text-[9px] text-[var(--sc-text-subtle)]">×</span>}
              </button>
            ))}
          </div>
        </div>
      </SectionAccordion>

      {/* OPACITY & SHADOWS */}
      <SectionAccordion
        id="appearance"
        title="Прозорість, тінь і видимість"
        icon={Eye}
        isOpen={openSections.appearance}
        onToggle={onToggleSection}
        badge={
          <span className="text-[10px] font-mono tabular-nums text-[var(--sc-text-muted)]">
            {Math.round((selectedPlacement.opacity ?? 1) * 100)}%
          </span>
        }
      >
        <div className="space-y-2 text-[11px]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--sc-text-muted)]">Непрозорість</span>
            <input
              type="range"
              min={15}
              max={100}
              step={5}
              disabled={isLocked}
              value={Math.round((selectedPlacement.opacity ?? 1) * 100)}
              onChange={(e) => applySingleUpdate({ opacity: Number(e.target.value) / 100 })}
              className="w-32 accent-[var(--sc-accent-solid)] cursor-pointer"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--sc-text-muted)]">Тінь об’єкта (2D)</span>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => applySingleUpdate({ dropShadow: selectedPlacement.dropShadow === false })}
              className={`h-11 min-[1024px]:h-6 px-2 rounded-[4px] border text-[10px] font-semibold cursor-pointer ${
                selectedPlacement.dropShadow !== false
                  ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-accent-text)]'
                  : 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text-muted)]'
              }`}
            >
              {selectedPlacement.dropShadow !== false ? 'Увімкнено' : 'Вимкнено'}
            </button>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-[var(--sc-text-muted)]">Видимість на планшеті</span>
            <button
              type="button"
              disabled={isLocked}
              onClick={() => applySingleUpdate({ visible: !(selectedPlacement.visible ?? true) })}
              className={`min-h-8 px-2 rounded-[4px] border text-[10px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                selectedPlacement.visible !== false
                  ? 'bg-[var(--sc-surface)] border-[var(--sc-border)] text-[var(--sc-text)]'
                  : 'bg-[var(--sc-danger-tint)] border-[var(--sc-danger)] text-[var(--sc-danger-text)]'
              }`}
            >
              {selectedPlacement.visible !== false ? (
                <>
                  <Eye className="w-3 h-3" />
                  <span>Показано</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3 h-3" />
                  <span>Приховано</span>
                </>
              )}
            </button>
          </div>
        </div>
      </SectionAccordion>

      {/* NOTES & EXTENDED PARAMS */}
      <SectionAccordion
        id="advanced"
        title="Примітки та розширені параметри"
        icon={Sliders}
        isOpen={openSections.advanced}
        onToggle={onToggleSection}
      >
        <div className="space-y-2 text-[11px]">
          <div>
            <label className="block text-[var(--sc-text-muted)] mb-1">Технічні примітки</label>
            <textarea
              rows={2}
              disabled={isLocked}
              value={notesDraft}
              onChange={(e) => setNotesDraft(e.target.value)}
              onBlur={() => applySingleUpdate({ customNotes: notesDraft })}
              placeholder="Кріплення, підвіс, особливості монтажу…"
              className="w-full px-2 py-1.5 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[11px] text-[var(--sc-text)] resize-y"
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5 pt-1 border-t border-[var(--sc-border)] font-mono text-[10px] text-[var(--sc-text-subtle)]">
            <div className="truncate" title={selectedPlacement.instanceId}>
              ID: {selectedPlacement.instanceId}
            </div>
            <div className="truncate text-right" title={selectedPlacement.elementId}>
              EL: {selectedPlacement.elementId}
            </div>
          </div>
          {selectedPlacement.sourcePrompt && (
            <div className="flex items-center gap-1 text-[10px] text-[var(--sc-text-muted)]">
              <Sparkles className="w-3 h-3 text-[var(--sc-accent-text)] shrink-0" />
              <span className="truncate">Промпт: {selectedPlacement.sourcePrompt}</span>
            </div>
          )}
        </div>
      </SectionAccordion>
    </div>
  );
}
