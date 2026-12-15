import React, { useState, useEffect } from 'react';
import { StageDimensions, StagePreset } from '../types';
import { DEFAULT_STAGECRAFT_SETTINGS, PhysicsSafetySettings } from '../types/settings';
import { STAGE_SIZE_PRESETS } from '../data/defaultCatalog';
import { Check, Ruler, Grid, ShieldAlert, RotateCcw } from 'lucide-react';
import { triggerHaptic } from '../utils/CollisionEngine';
import { Badge, Button, Checkbox, Dialog } from '../design-system';

interface StageResizeModalProps {
  isOpen: boolean;
  onClose: () => void;
  dimensions: StageDimensions;
  onApplyDimensions: (newDimensions: StageDimensions) => void;
  safetySettings?: PhysicsSafetySettings;
  onApplySafetySettings?: (next: PhysicsSafetySettings) => void;
  theme?: 'light' | 'dark';
}

export function StageResizeModal({
  isOpen,
  onClose,
  dimensions,
  onApplyDimensions,
  safetySettings,
  onApplySafetySettings,
}: StageResizeModalProps) {
  const [selectedPresetId, setSelectedPresetId] = useState<string>(() => {
    return (
      dimensions.presetId ||
      (dimensions.width === 8 && dimensions.depth === 6
        ? 'small'
        : dimensions.width === 12 && dimensions.depth === 8
        ? 'medium'
        : dimensions.width === 16 && dimensions.depth === 12
        ? 'large'
        : dimensions.width === 20 && dimensions.depth === 16
        ? 'opera'
        : 'custom')
    );
  });

  const [width, setWidth] = useState<number>(dimensions.width);
  const [depth, setDepth] = useState<number>(dimensions.depth);
  const [apronDepth, setApronDepth] = useState<number>(dimensions.apronDepth || 2.0);
  const [wingsWidth, setWingsWidth] = useState<number>(dimensions.wingsWidth || 3.0);
  const [snapToGrid, setSnapToGrid] = useState<boolean>(dimensions.snapToGrid ?? true);
  const [maxTotalWeightKg, setMaxTotalWeightKg] = useState<string>(
    dimensions.maxTotalWeightKg ? String(dimensions.maxTotalWeightKg) : ''
  );
  const [maxHeightZ, setMaxHeightZ] = useState<string>(
    dimensions.maxHeightZ ? String(dimensions.maxHeightZ) : ''
  );
  const [localSafety, setLocalSafety] = useState<PhysicsSafetySettings>(
    safetySettings ?? { ...DEFAULT_STAGECRAFT_SETTINGS.physicsSafety }
  );

  useEffect(() => {
    if (isOpen) {
      setWidth(dimensions.width);
      setDepth(dimensions.depth);
      setApronDepth(dimensions.apronDepth || 2.0);
      setWingsWidth(dimensions.wingsWidth || 3.0);
      setSnapToGrid(dimensions.snapToGrid ?? true);
      setMaxTotalWeightKg(
        dimensions.maxTotalWeightKg ? String(dimensions.maxTotalWeightKg) : ''
      );
      setMaxHeightZ(dimensions.maxHeightZ ? String(dimensions.maxHeightZ) : '');
      setLocalSafety(safetySettings ?? { ...DEFAULT_STAGECRAFT_SETTINGS.physicsSafety });
      const matched = STAGE_SIZE_PRESETS.find(
        (p) => p.width === dimensions.width && p.depth === dimensions.depth
      );
      setSelectedPresetId(matched ? matched.id : 'custom');
    }
  }, [isOpen, dimensions, safetySettings]);

  const handleSelectPreset = (preset: StagePreset) => {
    setSelectedPresetId(preset.id);
    setWidth(preset.width);
    setDepth(preset.depth);
    setApronDepth(preset.apronDepth);
    setWingsWidth(preset.wingsWidth);
    triggerHaptic(10);
  };

  const handleCustomWidthChange = (val: number) => {
    const clamped = Math.max(4, Math.min(32, Number(val.toFixed(1))));
    setWidth(clamped);
    setSelectedPresetId('custom');
  };

  const handleCustomDepthChange = (val: number) => {
    const clamped = Math.max(3, Math.min(26, Number(val.toFixed(1))));
    setDepth(clamped);
    setSelectedPresetId('custom');
  };

  const handleApply = () => {
    const matchedPreset = STAGE_SIZE_PRESETS.find((p) => p.id === selectedPresetId);
    const newProscenium = matchedPreset
      ? matchedPreset.prosceniumWidth
      : Number((width * 0.85).toFixed(1));

    const parsedWeight = Number(maxTotalWeightKg);
    const parsedHeightZ = Number(maxHeightZ);

    const updated: StageDimensions = {
      ...dimensions,
      width: Number(width.toFixed(1)),
      depth: Number(depth.toFixed(1)),
      apronDepth: Number(apronDepth.toFixed(1)),
      wingsWidth: Number(wingsWidth.toFixed(1)),
      prosceniumWidth: newProscenium,
      snapToGrid,
      presetId: selectedPresetId,
      maxTotalWeightKg:
        Number.isFinite(parsedWeight) && parsedWeight > 0 ? Math.round(parsedWeight) : undefined,
      maxHeightZ:
        Number.isFinite(parsedHeightZ) && parsedHeightZ > 0
          ? Number(parsedHeightZ.toFixed(2))
          : undefined,
    };
    onApplyDimensions(updated);
    onApplySafetySettings?.(localSafety);
    triggerHaptic(15);
    onClose();
  };

  const totalArea = Math.round(width * depth);
  const halfW = width / 2;

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      size="md"
      className="max-w-lg"
      icon={<Ruler />}
      title={
        <span className="flex items-center gap-2 flex-wrap">
          <span>Розмір холсту сцени</span>
          <Badge variant="accent" size="sm" mono>
            {width} × {depth} м ({totalArea} м²)
          </Badge>
        </span>
      }
      description="Автоматичний перерахунок сітки, червоної лінії (PL) та осей CL"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <Button variant="ghost" size="md" onClick={onClose}>
            Скасувати
          </Button>
          <Button variant="primary" size="md" leftIcon={<Check />} onClick={handleApply}>
            Застосувати розміри сцени
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-[12px]">
        {/* 1. Standard Size Presets */}
        <div>
          <label className="block font-semibold mb-2 text-[var(--sc-text)]">
            Стандартні типові формати планшета:
          </label>
          <div className="grid grid-cols-2 gap-2">
            {STAGE_SIZE_PRESETS.map((preset) => {
              const isSelected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`p-2.5 rounded-[6px] border text-left transition-colors cursor-pointer relative ${
                    isSelected
                      ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-text)]'
                      : 'bg-[var(--sc-bg)] border-[var(--sc-border)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text-muted)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-[12px] text-[var(--sc-text)]">
                      {preset.name}
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 text-[var(--sc-accent-text)] shrink-0" />
                    )}
                  </div>
                  <div className="font-mono text-[11px] text-[var(--sc-accent-text)] font-medium tabular-nums">
                    {preset.width} × {preset.depth} м
                  </div>
                  <div className="text-[10px] mt-0.5 truncate text-[var(--sc-text-muted)]">
                    {preset.categoryName}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Custom Dimensions Adjustment */}
        <div className="p-3 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-[var(--sc-text)]">
              Точне налаштування розмірів (під свій майданчик):
            </span>
            {selectedPresetId === 'custom' && (
              <Badge variant="accent" size="sm" mono>
                Користувацький
              </Badge>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] mb-1 font-medium text-[var(--sc-text-muted)]">
                Ширина сцени (X: від {-halfW} до +{halfW}м):
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.5"
                  min="4"
                  max="32"
                  value={width}
                  onChange={(e) => handleCustomWidthChange(parseFloat(e.target.value) || 12)}
                  className="w-full h-8 px-2.5 rounded-[5px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-[12px] text-center font-semibold"
                />
                <span className="text-[12px] font-mono font-semibold text-[var(--sc-text-muted)]">
                  м
                </span>
              </div>
              <div className="flex justify-between mt-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => handleCustomWidthChange(width - 1)}
                  className="px-2 py-0.5 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer border border-[var(--sc-border)]"
                >
                  -1м
                </button>
                <button
                  type="button"
                  onClick={() => handleCustomWidthChange(width + 1)}
                  className="px-2 py-0.5 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer border border-[var(--sc-border)]"
                >
                  +1м
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] mb-1 font-medium text-[var(--sc-text-muted)]">
                Глибина сцени (Y: від PL до задника):
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.5"
                  min="3"
                  max="26"
                  value={depth}
                  onChange={(e) => handleCustomDepthChange(parseFloat(e.target.value) || 8)}
                  className="w-full h-8 px-2.5 rounded-[5px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-[12px] text-center font-semibold"
                />
                <span className="text-[12px] font-mono font-semibold text-[var(--sc-text-muted)]">
                  м
                </span>
              </div>
              <div className="flex justify-between mt-1.5 text-[10px]">
                <button
                  type="button"
                  onClick={() => handleCustomDepthChange(depth - 1)}
                  className="px-2 py-0.5 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer border border-[var(--sc-border)]"
                >
                  -1м
                </button>
                <button
                  type="button"
                  onClick={() => handleCustomDepthChange(depth + 1)}
                  className="px-2 py-0.5 rounded-[4px] bg-[var(--sc-elevated)] hover:bg-[var(--sc-surface-hover)] text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] cursor-pointer border border-[var(--sc-border)]"
                >
                  +1м
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2.5 border-t border-dashed border-[var(--sc-border)] text-[11px]">
            <div>
              <label className="block mb-1 text-[var(--sc-text-muted)]">
                Авансцена (перед PL):
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.5"
                  min="0"
                  max="6"
                  value={apronDepth}
                  onChange={(e) => setApronDepth(parseFloat(e.target.value) || 2.0)}
                  className="w-full h-7 px-2 rounded-[5px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-[12px] text-center"
                />
                <span className="font-mono text-[var(--sc-text-muted)]">м</span>
              </div>
            </div>
            <div>
              <label className="block mb-1 text-[var(--sc-text-muted)]">
                Кишені сцени (крила):
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="8"
                  value={wingsWidth}
                  onChange={(e) => setWingsWidth(parseFloat(e.target.value) || 3.0)}
                  className="w-full h-7 px-2 rounded-[5px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-[12px] text-center"
                />
                <span className="font-mono text-[var(--sc-text-muted)]">м</span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. Live Geometry Diagram & Metric Breakdown */}
        <div className="p-3 rounded-[6px] border border-[var(--sc-accent-border)] bg-[var(--sc-accent-tint)] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Grid className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
            <div className="min-w-0">
              <div className="font-semibold text-[12px] text-[var(--sc-text)]">
                Сітка 0.5м та прив’язка
              </div>
              <div className="text-[11px] text-[var(--sc-text-muted)] font-mono tabular-nums">
                {Math.round(width * 2)} × {Math.round(depth * 2)} вузлів сітки (
                {Math.round(width * 2) * Math.round(depth * 2)} точок)
              </div>
            </div>
          </div>
          <Checkbox
            checked={snapToGrid}
            onChange={(checked) => setSnapToGrid(checked)}
            label="Прив'язка 0.5м"
          />
        </div>

        {/* 4. Stage Physics & Safety Limits */}
        <div className="p-3 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-1.5 font-semibold text-[12px] text-[var(--sc-text)]">
              <ShieldAlert className="w-4 h-4 text-[var(--sc-danger-text)] shrink-0" />
              <span>Фізика, ліміти та безпека сцени</span>
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<RotateCcw />}
              onClick={() => {
                setLocalSafety({ ...DEFAULT_STAGECRAFT_SETTINGS.physicsSafety });
                setMaxTotalWeightKg('');
                setMaxHeightZ('');
              }}
              title="Скинути налаштування безпеки"
            >
              Скинути
            </Button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-[11px]">
            <div>
              <label className="block mb-1 text-[var(--sc-text-muted)]">
                Макс. вага на планшет (кг):
              </label>
              <input
                type="number"
                min="0"
                step="50"
                placeholder="Без ліміту"
                value={maxTotalWeightKg}
                onChange={(e) => setMaxTotalWeightKg(e.target.value)}
                className="w-full h-8 px-2.5 rounded-[5px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-[12px] text-center"
              />
            </div>
            <div>
              <label className="block mb-1 text-[var(--sc-text-muted)]">
                Макс. висота габариту Z (м):
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                placeholder="Без ліміту"
                value={maxHeightZ}
                onChange={(e) => setMaxHeightZ(e.target.value)}
                className="w-full h-8 px-2.5 rounded-[5px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-[12px] text-center"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 text-[11px]">
            <Checkbox
              checked={localSafety.masterEnabled}
              onChange={(checked) => setLocalSafety((s) => ({ ...s, masterEnabled: checked }))}
              label="Увімкнути перевірки безпеки"
            />
            <Checkbox
              checked={localSafety.loadCalculationEnabled}
              disabled={!localSafety.masterEnabled}
              onChange={(checked) =>
                setLocalSafety((s) => ({ ...s, loadCalculationEnabled: checked }))
              }
              label="Навантаження на станки"
            />
            <Checkbox
              checked={localSafety.boundaryWarningsEnabled}
              disabled={!localSafety.masterEnabled}
              onChange={(checked) =>
                setLocalSafety((s) => ({ ...s, boundaryWarningsEnabled: checked }))
              }
              label="Попередження меж сцени"
            />
            <Checkbox
              checked={localSafety.clearanceCheckEnabled}
              disabled={!localSafety.masterEnabled}
              onChange={(checked) =>
                setLocalSafety((s) => ({ ...s, clearanceCheckEnabled: checked }))
              }
              label="Перевірка прохідності"
            />
          </div>

          {localSafety.masterEnabled && (
            <div className="flex items-center justify-between pt-2 border-t border-dashed border-[var(--sc-border)] text-[11px]">
              <span className="text-[var(--sc-text-muted)]">Мінімальна ширина проходу:</span>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min="0.5"
                  max="2.5"
                  step="0.1"
                  value={localSafety.minClearanceMeters}
                  onChange={(e) =>
                    setLocalSafety((s) => ({
                      ...s,
                      minClearanceMeters: Math.max(
                        0.5,
                        Math.min(2.5, parseFloat(e.target.value) || 0.9)
                      ),
                    }))
                  }
                  className="w-16 h-7 px-2 rounded-[5px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-[12px] text-center"
                />
                <span className="font-mono text-[var(--sc-text-muted)]">м</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </Dialog>
  );
}
