import React, { useState } from 'react';
import { ProductionProject, StageDimensions, StageScene, PictureGroup, StagePreset } from '../types';
import {
  STANDARD_CATALOG,
  DEFAULT_ACTORS,
  DEFAULT_DIMENSIONS,
  STAGE_SIZE_PRESETS,
  createStartingSetup,
} from '../data/defaultCatalog';
import {
  Theater,
  Check,
  ArrowRight,
  ArrowLeft,
  Shield,
  Landmark,
  Square,
  Lightbulb,
} from 'lucide-react';
import { triggerHaptic } from '../utils/CollisionEngine';
import { Button, Dialog } from '../design-system';

interface ProductionWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreateProduction: (newProject: ProductionProject) => void;
  theme?: 'light' | 'dark';
}

export function ProductionWizardModal({
  isOpen,
  onClose,
  onCreateProduction,
}: ProductionWizardModalProps) {
  // 3-step setup workflow
  const [step, setStep] = useState<1 | 2 | 3>(1);

  // Step 1: Stage Canvas Setup
  const [selectedPresetId, setSelectedPresetId] = useState<string>('medium');
  const [stageWidth, setStageWidth] = useState<number>(12.0);
  const [stageDepth, setStageDepth] = useState<number>(8.0);
  const [apronDepth, setApronDepth] = useState<number>(2.0);
  const [wingsWidth, setWingsWidth] = useState<number>(3.0);

  // Step 2: Master Layer (Stationary Architectural Baseline)
  const [masterPreset, setMasterPreset] = useState<
    'platform_furniture' | 'two_tier_platform' | 'empty'
  >('platform_furniture');

  // Step 3: Scenes & Production Metadata
  const [title, setTitle] = useState('Тронний зал');
  const [author, setAuthor] = useState('І. Карпенко-Карий');
  const [director, setDirector] = useState('Головний режисер');
  const [picturesCount, setPicturesCount] = useState(2);
  const [scenesPerPicture, setScenesPerPicture] = useState(3);

  if (!isOpen) return null;

  const handleSelectStagePreset = (preset: StagePreset) => {
    setSelectedPresetId(preset.id);
    setStageWidth(preset.width);
    setStageDepth(preset.depth);
    setApronDepth(preset.apronDepth);
    setWingsWidth(preset.wingsWidth);
    triggerHaptic(10);
  };

  const handleCustomWidth = (val: number) => {
    setStageWidth(Math.max(4, Math.min(32, Number(val.toFixed(1)))));
    setSelectedPresetId('custom');
  };

  const handleCustomDepth = (val: number) => {
    setStageDepth(Math.max(3, Math.min(26, Number(val.toFixed(1)))));
    setSelectedPresetId('custom');
  };

  const handleCreate = () => {
    const dims: StageDimensions = {
      ...DEFAULT_DIMENSIONS,
      width: stageWidth,
      depth: stageDepth,
      apronDepth,
      wingsWidth,
      presetId: selectedPresetId,
    };

    const initialSetup = createStartingSetup(masterPreset);

    // Extract master items to save in project masterScenery
    const masterScenery = initialSetup.sceneryProps.filter((p) => p.isMaster);

    const pictures: PictureGroup[] = [];
    const scenes: StageScene[] = [];
    let globalSceneNum = 1;

    for (let p = 1; p <= picturesCount; p++) {
      const picId = `pic-${p}`;
      const sceneIds: string[] = [];

      for (let s = 1; s <= scenesPerPicture; s++) {
        const scId = `scene-${globalSceneNum}`;
        sceneIds.push(scId);

        // Dynamic furniture is placed on Scene 1, while Master Layer props reside globally in masterScenery
        const sceneProps =
          s === 1
            ? JSON.parse(
                JSON.stringify(initialSetup.sceneryProps.filter((item) => !item.isMaster))
              )
            : [];

        scenes.push({
          id: scId,
          pictureId: picId,
          number: `Сцена ${globalSceneNum}`,
          title: `Картина ${p}, сцена ${s}`,
          description: `Дія ${p}, картина ${s}. Базовий планшет сцени.`,
          durationSec: 10,
          sceneryProps: sceneProps,
          actors: globalSceneNum === 1 ? initialSetup.actors : [],
        });

        globalSceneNum++;
      }

      pictures.push({
        id: picId,
        number: `Картина ${p}`,
        title: `Картина ${p}`,
        sceneIds,
      });
    }

    const newProject: ProductionProject = {
      version: '2.0.0',
      id: `prod-${Date.now()}`,
      title: title.trim() || 'Без назви',
      author: author.trim() || 'Автор',
      director: director.trim() || 'Режисер',
      scenographer: 'Художник-сценограф',
      dimensions: dims,
      catalog: STANDARD_CATALOG,
      actorsRoster: DEFAULT_ACTORS,
      pictures,
      scenes,
      masterScenery,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    onCreateProduction(newProject);
    triggerHaptic(20);
    onClose();
  };

  const totalScenes = picturesCount * scenesPerPicture;
  const area = Math.round(stageWidth * stageDepth);

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      size="lg"
      icon={<Theater />}
      title={<span id="wizard-modal-title">Покроковий сетап нової вистави</span>}
      description="Планшет сцени · Стаціонарні декорації (Master) · Картини та реквізит"
      bodyClassName="space-y-4 text-[12px]"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <div>
            {step > 1 ? (
              <Button
                variant="outline"
                size="md"
                leftIcon={<ArrowLeft />}
                onClick={() => setStep((s) => (s - 1) as 1 | 2)}
              >
                Назад
              </Button>
            ) : (
              <Button variant="ghost" size="md" onClick={onClose}>
                Скасувати
              </Button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {step < 3 ? (
              <Button
                variant="primary"
                size="md"
                rightIcon={<ArrowRight />}
                onClick={() => setStep((s) => (s + 1) as 2 | 3)}
              >
                Далі
              </Button>
            ) : (
              <Button variant="primary" size="md" leftIcon={<Check />} onClick={handleCreate}>
                Створити виставу
              </Button>
            )}
          </div>
        </div>
      }
    >
      {/* Stepper Indicator */}
      <div className="flex items-center gap-1.5 text-[12px] p-1 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-bg)]">
        <button
          type="button"
          onClick={() => setStep(1)}
          className={`flex-1 py-1.5 px-2 rounded-[6px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            step === 1
              ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)] font-semibold'
              : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
          }`}
        >
          <span className="font-mono text-[11px]">1.</span>
          <span className="truncate">Планшет сцени</span>
        </button>

        <span className="text-[var(--sc-text-subtle)]">→</span>

        <button
          type="button"
          onClick={() => setStep(2)}
          className={`flex-1 py-1.5 px-2 rounded-[6px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            step === 2
              ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)] font-semibold'
              : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
          }`}
        >
          <span className="font-mono text-[11px]">2.</span>
          <span className="truncate">Базові (Master)</span>
        </button>

        <span className="text-[var(--sc-text-subtle)]">→</span>

        <button
          type="button"
          onClick={() => setStep(3)}
          className={`flex-1 py-1.5 px-2 rounded-[6px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            step === 3
              ? 'bg-[var(--sc-accent-solid)] text-[var(--sc-accent-contrast)] font-semibold'
              : 'text-[var(--sc-text-muted)] hover:text-[var(--sc-text)] hover:bg-[var(--sc-elevated)]'
          }`}
        >
          <span className="font-mono text-[11px]">3.</span>
          <span className="truncate">Картини і Реквізит</span>
        </button>
      </div>

      {/* STEP 1: STAGE CANVAS SETUP */}
      {step === 1 && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-semibold text-[13px] text-[var(--sc-text)]">
                Крок 1: Вибір та налаштування розміру планшета
              </h3>
              <p className="text-[11px] text-[var(--sc-text-muted)]">
                Оберіть типовий розмір сцени або задайте індивідуальні метричні габарити
              </p>
            </div>
            <div className="text-right shrink-0">
              <span className="font-mono tabular-nums text-[12px] font-bold text-[var(--sc-accent-text)]">
                {stageWidth} × {stageDepth} м
              </span>
              <div className="text-[10px] text-[var(--sc-text-muted)] font-mono tabular-nums">
                Площа: {area} м²
              </div>
            </div>
          </div>

          {/* Preset Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {STAGE_SIZE_PRESETS.map((preset) => {
              const isSelected = selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectStagePreset(preset)}
                  className={`p-3 rounded-[8px] border text-left transition-colors cursor-pointer relative ${
                    isSelected
                      ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)] text-[var(--sc-text)]'
                      : 'bg-[var(--sc-bg)] border-[var(--sc-border)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-semibold text-[12px]">{preset.name}</span>
                    {isSelected && (
                      <Check className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0" />
                    )}
                  </div>
                  <div className="font-mono tabular-nums text-[12px] font-bold text-[var(--sc-accent-text)]">
                    {preset.width} × {preset.depth} м
                  </div>
                  <div className="text-[11px] text-[var(--sc-text-muted)] mt-1">
                    {preset.categoryName}
                  </div>
                  <div className="text-[10px] text-[var(--sc-text-subtle)] mt-0.5 truncate">
                    {preset.suitableFor}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Custom Fine-Tuning */}
          <div className="p-3.5 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-bg)]">
            <div className="flex items-center justify-between mb-2 font-semibold text-[var(--sc-text)]">
              <span>Індивідуальні габарити сцени:</span>
              <span className="text-[11px] font-mono text-[var(--sc-text-muted)]">
                Крок сітки: 0.5 м
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] mb-1 text-[var(--sc-text-muted)]">
                  Ширина (X: від {-stageWidth / 2} до +{stageWidth / 2} м):
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.5"
                    min="4"
                    max="32"
                    value={stageWidth}
                    onChange={(e) => handleCustomWidth(parseFloat(e.target.value) || 12)}
                    className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-[12px] text-center font-bold"
                  />
                  <span className="font-mono font-semibold text-[var(--sc-text-muted)]">м</span>
                </div>
              </div>
              <div>
                <label className="block text-[11px] mb-1 text-[var(--sc-text-muted)]">
                  Глибина (Y: від червоної лінії PL):
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.5"
                    min="3"
                    max="26"
                    value={stageDepth}
                    onChange={(e) => handleCustomDepth(parseFloat(e.target.value) || 8)}
                    className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-[12px] text-center font-bold"
                  />
                  <span className="font-mono font-semibold text-[var(--sc-text-muted)]">м</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* STEP 2: MASTER LAYER (STATIONARY BASELINE) */}
      {step === 2 && (
        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-[13px] text-[var(--sc-text)] flex items-center gap-1.5">
              <Shield className="w-4 h-4 text-[var(--sc-accent-text)]" />
              <span>Крок 2: Стаціонарні (базові) декорації — Master Layer</span>
            </h3>
            <p className="text-[11px] text-[var(--sc-text-muted)] mt-0.5">
              Капітальні станки, помости та задник залишаються незмінними впродовж вистави і
              автоматично дублюються на всі картини
            </p>
          </div>

          {/* Architectural Presets */}
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => setMasterPreset('platform_furniture')}
              className={`w-full p-3 rounded-[8px] border text-left transition-colors cursor-pointer ${
                masterPreset === 'platform_furniture'
                  ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)]'
                  : 'bg-[var(--sc-bg)] border-[var(--sc-border)] hover:bg-[var(--sc-elevated)]'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-[12px] text-[var(--sc-text)] flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
                  <span>Класичний поміст (Z = 0.4 м) + Задник</span>
                </span>
                {masterPreset === 'platform_furniture' && (
                  <Check className="w-4 h-4 text-[var(--sc-accent-text)]" />
                )}
              </div>
              <p className="text-[11px] text-[var(--sc-text-muted)]">
                Стаціонарний поміст 3×2 м по центру + задній планшетний завіс. На цей поміст
                автоматично ставляться меблі та дійові особи.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMasterPreset('two_tier_platform')}
              className={`w-full p-3 rounded-[8px] border text-left transition-colors cursor-pointer ${
                masterPreset === 'two_tier_platform'
                  ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)]'
                  : 'bg-[var(--sc-bg)] border-[var(--sc-border)] hover:bg-[var(--sc-elevated)]'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-[12px] text-[var(--sc-text)] flex items-center gap-1.5">
                  <Landmark className="w-3.5 h-3.5 text-[var(--sc-accent-text)]" />
                  <span>Дворівневий архітектурний станок (Z = 0.4 м / 0.8 м)</span>
                </span>
                {masterPreset === 'two_tier_platform' && (
                  <Check className="w-4 h-4 text-[var(--sc-accent-text)]" />
                )}
              </div>
              <p className="text-[11px] text-[var(--sc-text-muted)]">
                Два сполучені станки різної висоти для вертикальних мізансцен та багаторівневої
                режисури.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMasterPreset('empty')}
              className={`w-full p-3 rounded-[8px] border text-left transition-colors cursor-pointer ${
                masterPreset === 'empty'
                  ? 'bg-[var(--sc-accent-tint)] border-[var(--sc-accent-border)]'
                  : 'bg-[var(--sc-bg)] border-[var(--sc-border)] hover:bg-[var(--sc-elevated)]'
              }`}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-[12px] text-[var(--sc-text)] flex items-center gap-1.5">
                  <Square className="w-3.5 h-3.5 text-[var(--sc-text-muted)]" />
                  <span>Чистий планшет (Без початкових стаціонарних станків)</span>
                </span>
                {masterPreset === 'empty' && (
                  <Check className="w-4 h-4 text-[var(--sc-accent-text)]" />
                )}
              </div>
              <p className="text-[11px] text-[var(--sc-text-muted)]">
                Порожній сценічний простір. Ви зможете додати будь-які конструкції пізніше і
                позначити їх як Master.
              </p>
            </button>
          </div>

          {/* Informational callout */}
          <div className="p-3 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[11px] text-[var(--sc-text-muted)] flex items-start gap-2">
            <Lightbulb className="w-4 h-4 text-[var(--sc-accent-text)] shrink-0 mt-0.5" />
            <span>
              У будь-який момент на полотні можна виділити декорацію та перемкнути її стан між{' '}
              <strong className="text-[var(--sc-text)]">Базовою (Master)</strong> та{' '}
              <strong className="text-[var(--sc-text)]">Локальним об’єктом</strong> картини.
            </span>
          </div>
        </div>
      )}

      {/* STEP 3: SCENES & PRODUCTION METADATA */}
      {step === 3 && (
        <div className="space-y-4">
          <div>
            <h3 className="font-semibold text-[13px] text-[var(--sc-text)]">
              Крок 3: Картини та динамічний реквізит
            </h3>
            <p className="text-[11px] text-[var(--sc-text-muted)]">
              Структура дій (картин) вистави, в яких буде розставлятися та пересуватися мобільний
              реквізит
            </p>
          </div>

          {/* Titles */}
          <div className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold text-[var(--sc-text)] mb-1">
                Назва вистави:
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Наприклад: Король Лір / Тронний зал"
                className="w-full px-3 py-2 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[var(--sc-text)] text-[12px] font-semibold"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                  Автор / Драматург:
                </label>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[var(--sc-text)] text-[12px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[var(--sc-text-muted)] mb-1">
                  Режисер-постановник:
                </label>
                <input
                  type="text"
                  value={director}
                  onChange={(e) => setDirector(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[var(--sc-text)] text-[12px]"
                />
              </div>
            </div>

            {/* Structure: Pictures & Scenes */}
            <div className="p-3 rounded-[8px] border border-[var(--sc-border)] bg-[var(--sc-bg)] space-y-3">
              <div className="flex items-center justify-between font-semibold text-[var(--sc-text)]">
                <span>Кількість картин та сцен:</span>
                <span className="font-mono tabular-nums text-[var(--sc-accent-text)] text-[12px] font-bold">
                  Всього {totalScenes} сцен
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-[var(--sc-text-muted)] mb-1">
                    Картин (дій / актів):
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="8"
                    value={picturesCount}
                    onChange={(e) => setPicturesCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-full px-2 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-center text-[12px] font-bold"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--sc-text-muted)] mb-1">
                    Сцен у кожній картині:
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="12"
                    value={scenesPerPicture}
                    onChange={(e) =>
                      setScenesPerPicture(Math.max(1, parseInt(e.target.value, 10) || 1))
                    }
                    className="w-full px-2 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] font-mono text-center text-[12px] font-bold"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
