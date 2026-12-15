import React, { useState, useEffect, useRef } from 'react';
import { StageDimensions } from '../types';
import { ImportedVectorEntity, ParsedPlanResult, PlanUnderlayConfig } from '../types/importPlan';
import { parseSvgPlan } from '../import/svgPlanParser';
import {
  FileUp,
  Check,
  AlertTriangle,
  Eye,
  EyeOff,
  Trash2,
  Layers,
  Ruler,
  Loader2,
} from 'lucide-react';
import { triggerHaptic } from '../utils/CollisionEngine';
import { Button, Dialog } from '../design-system';

interface ImportPlanWizardModalProps {
  isOpen: boolean;
  onClose: () => void;
  dimensions: StageDimensions;
  currentUnderlay?: PlanUnderlayConfig;
  onApplyUnderlay: (underlay: PlanUnderlayConfig | undefined) => void;
  onImportEntities?: (entities: ImportedVectorEntity[], underlay: PlanUnderlayConfig) => void;
  theme?: 'light' | 'dark';
}

export function ImportPlanWizardModal({
  isOpen,
  onClose,
  dimensions,
  currentUnderlay,
  onApplyUnderlay,
  onImportEntities,
}: ImportPlanWizardModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [parsed, setParsed] = useState<ParsedPlanResult | null>(null);
  const [selectedFileBuffer, setSelectedFileBuffer] = useState<ArrayBuffer | null>(null);
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [pdfPage, setPdfPage] = useState<number>(1);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Calibration controls
  const [widthMeters, setWidthMeters] = useState<number>(dimensions.width);
  const [depthMeters, setDepthMeters] = useState<number>(dimensions.depth);
  const [offsetX, setOffsetX] = useState<number>(0);
  const [offsetY, setOffsetY] = useState<number>(0);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [opacity, setOpacity] = useState<number>(currentUnderlay?.opacity ?? 0.55);
  const [importEntitiesToo, setImportEntitiesToo] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen && currentUnderlay && !parsed) {
      setWidthMeters(currentUnderlay.widthMeters);
      setDepthMeters(currentUnderlay.depthMeters);
      setOffsetX(currentUnderlay.offsetX);
      setOffsetY(currentUnderlay.offsetY);
      setRotationDeg(currentUnderlay.rotationDeg ?? 0);
      setOpacity(currentUnderlay.opacity);
    }
  }, [isOpen, currentUnderlay, parsed]);

  if (!isOpen) return null;

  const applyParsedMetrics = (res: ParsedPlanResult) => {
    setParsed(res);
    const aspect =
      res.rawDepth > 0 && res.rawWidth > 0
        ? res.rawDepth / res.rawWidth
        : dimensions.depth / dimensions.width;
    const initialWidth = Number(
      Math.max(
        2,
        Math.min(40, res.rawWidth * res.detectedUnitMetersPerUnit || dimensions.width)
      ).toFixed(2)
    );
    const clampedWidth = initialWidth >= 2 && initialWidth <= 35 ? initialWidth : dimensions.width;
    setWidthMeters(clampedWidth);
    setDepthMeters(Number((clampedWidth * aspect).toFixed(2)));
    setOffsetX(0);
    setOffsetY(0);
    setRotationDeg(0);
    setImportEntitiesToo(false);
  };

  const handleFileSelected = async (file: File) => {
    setErrorMsg(null);
    setIsLoading(true);
    setSelectedFileName(file.name);
    setPdfPage(1);

    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || '';

      if (ext === 'svg') {
        const text = await file.text();
        const res = parseSvgPlan(text, file.name, dimensions.width);
        setSelectedFileBuffer(null);
        applyParsedMetrics(res);
      } else if (ext === 'pdf') {
        const buf = await file.arrayBuffer();
        setSelectedFileBuffer(buf);
        const { renderPdfPlanUnderlay } = await import('../import/pdfPlanRenderer');
        const res = await renderPdfPlanUnderlay(buf, file.name, 1, dimensions.width);
        applyParsedMetrics(res);
      } else if (ext === 'dxf') {
        const text = await file.text();
        setSelectedFileBuffer(null);
        const { parseDxfPlan } = await import('../import/dxfPlanParser');
        const res = parseDxfPlan(text, file.name, dimensions.width);
        applyParsedMetrics(res);
      } else if (['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result || ''));
          reader.onerror = () => reject(new Error('Не вдалося прочитати зображення.'));
          reader.readAsDataURL(file);
        });
        const imgDims = await new Promise<{ w: number; h: number }>((resolve) => {
          const img = new Image();
          img.onload = () => resolve({ w: img.naturalWidth || 1000, h: img.naturalHeight || 800 });
          img.onerror = () => resolve({ w: 1000, h: 800 });
          img.src = dataUrl;
        });
        setSelectedFileBuffer(null);
        applyParsedMetrics({
          format: 'image',
          name: file.name,
          rawWidth: imgDims.w,
          rawDepth: imgDims.h,
          detectedUnitMetersPerUnit: dimensions.width / Math.max(1, imgDims.w),
          unitLabel: 'зображення',
          dataUrl,
          entities: [],
          warnings: [],
        });
      } else {
        throw new Error('Підтримуються формати: .svg, .pdf, .dxf (опційно), .png, .jpg.');
      }
      triggerHaptic(12);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Помилка імпорту плану.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangePdfPage = async (nextPage: number) => {
    if (!selectedFileBuffer || !parsed || parsed.format !== 'pdf') return;
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const { renderPdfPlanUnderlay } = await import('../import/pdfPlanRenderer');
      const res = await renderPdfPlanUnderlay(
        selectedFileBuffer,
        selectedFileName,
        nextPage,
        dimensions.width
      );
      setPdfPage(nextPage);
      setParsed(res);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Не вдалося відкрити сторінку PDF.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFitToStage = () => {
    if (parsed && parsed.rawWidth > 0 && parsed.rawDepth > 0) {
      const aspect = parsed.rawDepth / parsed.rawWidth;
      setWidthMeters(dimensions.width);
      setDepthMeters(Number((dimensions.width * aspect).toFixed(2)));
    } else {
      setWidthMeters(dimensions.width);
      setDepthMeters(dimensions.depth);
    }
    setOffsetX(0);
    setOffsetY(0);
    triggerHaptic(10);
  };

  const handleApply = () => {
    if (parsed) {
      const underlay: PlanUnderlayConfig = {
        id: `underlay-${Date.now()}`,
        name: parsed.name,
        format: parsed.format,
        dataUrl: parsed.dataUrl,
        widthMeters: Math.max(1, Number(widthMeters.toFixed(2))),
        depthMeters: Math.max(1, Number(depthMeters.toFixed(2))),
        offsetX: Number(offsetX.toFixed(2)),
        offsetY: Number(offsetY.toFixed(2)),
        opacity: Math.max(0.1, Math.min(1, opacity)),
        visible: true,
        rotationDeg,
        createdAt: new Date().toISOString(),
      };

      if (importEntitiesToo && parsed.entities.length > 0 && onImportEntities) {
        const scaleFactor =
          parsed.rawWidth > 0 && parsed.detectedUnitMetersPerUnit > 0
            ? underlay.widthMeters / (parsed.rawWidth * parsed.detectedUnitMetersPerUnit)
            : 1;
        const calibratedEntities = parsed.entities.map((e) => ({
          ...e,
          x: Number((e.x * scaleFactor + offsetX).toFixed(2)),
          y: Number((e.y * scaleFactor + dimensions.depth / 2 + offsetY).toFixed(2)),
          width: Math.max(0.2, Number((e.width * scaleFactor).toFixed(2))),
          depth: Math.max(0.15, Number((e.depth * scaleFactor).toFixed(2))),
        }));
        onImportEntities(calibratedEntities, underlay);
      } else {
        onApplyUnderlay(underlay);
      }
      triggerHaptic(15);
      onClose();
      return;
    }

    if (currentUnderlay) {
      onApplyUnderlay({
        ...currentUnderlay,
        widthMeters: Math.max(1, Number(widthMeters.toFixed(2))),
        depthMeters: Math.max(1, Number(depthMeters.toFixed(2))),
        offsetX: Number(offsetX.toFixed(2)),
        offsetY: Number(offsetY.toFixed(2)),
        rotationDeg,
        opacity: Math.max(0.1, Math.min(1, opacity)),
      });
      triggerHaptic(12);
      onClose();
    }
  };

  const previewDataUrl = parsed?.dataUrl || currentUnderlay?.dataUrl;

  return (
    <Dialog
      open={isOpen}
      onClose={onClose}
      size="lg"
      icon={<FileUp />}
      title={<span id="import-plan-title">Імпорт плану сцени (SVG / PDF / DXF)</span>}
      description="Підкладка планшета з калібруванням масштабу та опційним вилученням геометрії"
      bodyClassName="space-y-4 text-[12px]"
      footer={
        <div className="w-full flex items-center justify-between gap-2">
          <Button variant="ghost" size="md" onClick={onClose}>
            Скасувати
          </Button>
          <Button
            id="import-plan-apply-btn"
            variant="primary"
            size="md"
            disabled={!parsed && !currentUnderlay}
            leftIcon={<Check />}
            onClick={handleApply}
          >
            {parsed ? 'Застосувати план' : 'Оновити параметри'}
          </Button>
        </div>
      }
    >
      {/* Active underlay quick management */}
      {currentUnderlay && !parsed && (
        <div className="p-3 rounded-[6px] border border-[var(--sc-accent-border)] bg-[var(--sc-accent-tint)] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="font-semibold text-[12px] text-[var(--sc-text)] truncate">
              Активна підкладка: {currentUnderlay.name}
            </div>
            <div className="text-[11px] text-[var(--sc-text-muted)] font-mono tabular-nums">
              {currentUnderlay.format.toUpperCase()} · {currentUnderlay.widthMeters} ×{' '}
              {currentUnderlay.depthMeters} м
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() =>
                onApplyUnderlay({ ...currentUnderlay, visible: !currentUnderlay.visible })
              }
              className="px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
            >
              {currentUnderlay.visible ? (
                <Eye className="w-3.5 h-3.5" />
              ) : (
                <EyeOff className="w-3.5 h-3.5" />
              )}
              <span>{currentUnderlay.visible ? 'Видима' : 'Схована'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onApplyUnderlay(undefined);
                onClose();
              }}
              className="px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-danger-border)] bg-[var(--sc-danger-tint)] hover:opacity-90 text-[var(--sc-danger-text)] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
              title="Видалити підкладку зі сцени"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Прибрати</span>
            </button>
          </div>
        </div>
      )}

      {/* File Drop / Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".svg,.pdf,.dxf,.png,.jpg,.jpeg,.webp"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFileSelected(file);
        }}
      />

      <button
        type="button"
        id="import-plan-choose-file"
        onClick={() => fileInputRef.current?.click()}
        disabled={isLoading}
        className="w-full py-5 px-4 rounded-[8px] border-2 border-dashed border-[var(--sc-border)] bg-[var(--sc-bg)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] flex flex-col items-center justify-center gap-2 transition-colors cursor-pointer"
      >
        {isLoading ? (
          <>
            <Loader2 className="w-6 h-6 animate-spin text-[var(--sc-accent-text)]" />
            <span className="font-semibold">Обробка файлу плану…</span>
          </>
        ) : (
          <>
            <FileUp className="w-6 h-6 text-[var(--sc-accent-text)]" />
            <span className="font-semibold text-[12px]">
              {parsed
                ? `Завантажено: ${parsed.name} (натисніть, щоб замінити)`
                : 'Обрати кресленик (.svg, .pdf, .png, .dxf)'}
            </span>
            <span className="text-[11px] text-[var(--sc-text-muted)]">
              Пріоритет: SVG та PDF-підкладка · DXF завантажується окремим модулем
            </span>
          </>
        )}
      </button>

      {errorMsg && (
        <div className="p-3 rounded-[6px] bg-[var(--sc-danger-tint)] border border-[var(--sc-danger-border)] text-[var(--sc-danger-text)] flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {parsed?.warnings.map((w, idx) => (
        <div
          key={idx}
          className="p-2.5 rounded-[6px] bg-[var(--sc-warning-tint)] border border-[var(--sc-warning-border)] text-[var(--sc-warning-text)] flex items-start gap-2 text-[11px]"
        >
          <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{w}</span>
        </div>
      ))}

      {/* Preview + Calibration */}
      {previewDataUrl && (
        <div className="space-y-3">
          {/* Preview box */}
          <div className="rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] p-2.5 flex items-center justify-between gap-3">
            <img
              src={previewDataUrl}
              alt="Попередній перегляд плану"
              className="w-24 h-20 object-contain rounded-[6px] bg-white border border-[var(--sc-border)] shrink-0"
              style={{ opacity }}
            />
            <div className="flex-1 min-w-0 space-y-1">
              <div className="font-semibold text-[var(--sc-text)] truncate">
                {parsed?.name || currentUnderlay?.name}
              </div>
              {parsed && (
                <div className="text-[11px] text-[var(--sc-text-muted)]">
                  Формат: <span className="font-mono uppercase">{parsed.format}</span> · Одиниці:{' '}
                  {parsed.unitLabel}
                  {parsed.entities.length > 0 && ` · Об’єктів: ${parsed.entities.length}`}
                </div>
              )}
              <div className="flex items-center gap-2 flex-wrap pt-1">
                <button
                  type="button"
                  onClick={handleFitToStage}
                  className="px-2.5 py-1 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-surface)] hover:bg-[var(--sc-elevated)] text-[var(--sc-text)] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
                >
                  <Ruler className="w-3 h-3 text-[var(--sc-accent-text)]" />
                  <span>Підігнати під ширину ({dimensions.width} м)</span>
                </button>

                {parsed?.format === 'pdf' && (parsed.pageCount ?? 1) > 1 && (
                  <div className="flex items-center gap-1 text-[11px] text-[var(--sc-text-muted)]">
                    <span>Стор.:</span>
                    <input
                      type="number"
                      min={1}
                      max={parsed.pageCount}
                      value={pdfPage}
                      onChange={(e) =>
                        handleChangePdfPage(Math.max(1, parseInt(e.target.value, 10) || 1))
                      }
                      className="w-12 px-1.5 py-0.5 rounded-[4px] border border-[var(--sc-border)] bg-[var(--sc-surface)] text-[var(--sc-text)] text-center font-mono"
                    />
                    <span>/ {parsed.pageCount}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Calibration Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-[11px] text-[var(--sc-text-muted)] mb-1">
                Ширина плану (м)
              </label>
              <input
                type="number"
                step="0.2"
                min="1"
                value={widthMeters}
                onChange={(e) =>
                  setWidthMeters(Math.max(1, parseFloat(e.target.value) || dimensions.width))
                }
                className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[var(--sc-text)] font-mono text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--sc-text-muted)] mb-1">
                Глибина плану (м)
              </label>
              <input
                type="number"
                step="0.2"
                min="1"
                value={depthMeters}
                onChange={(e) =>
                  setDepthMeters(Math.max(1, parseFloat(e.target.value) || dimensions.depth))
                }
                className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[var(--sc-text)] font-mono text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--sc-text-muted)] mb-1">
                Поворот (°)
              </label>
              <select
                value={rotationDeg}
                onChange={(e) => setRotationDeg(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[var(--sc-text)] font-mono text-[12px]"
              >
                <option value={0}>0°</option>
                <option value={90}>90°</option>
                <option value={180}>180°</option>
                <option value={270}>270°</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] text-[var(--sc-text-muted)] mb-1">
                Зсув X (CL, м)
              </label>
              <input
                type="number"
                step="0.1"
                value={offsetX}
                onChange={(e) => setOffsetX(parseFloat(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[var(--sc-text)] font-mono text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--sc-text-muted)] mb-1">
                Зсув Y (PL, м)
              </label>
              <input
                type="number"
                step="0.1"
                value={offsetY}
                onChange={(e) => setOffsetY(parseFloat(e.target.value) || 0)}
                className="w-full px-2.5 py-1.5 rounded-[6px] border border-[var(--sc-border)] bg-[var(--sc-bg)] text-[var(--sc-text)] font-mono text-[12px]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[var(--sc-text-muted)] mb-1">
                Прозорість ({Math.round(opacity * 100)}%)
              </label>
              <input
                type="range"
                min="0.1"
                max="1"
                step="0.05"
                value={opacity}
                onChange={(e) => setOpacity(parseFloat(e.target.value))}
                className="w-full accent-[var(--sc-accent)] mt-1.5"
              />
            </div>
          </div>

          {/* Optional vector entities conversion */}
          {parsed && parsed.entities.length > 0 && onImportEntities && (
            <label className="p-3 rounded-[6px] border border-[var(--sc-warning-border)] bg-[var(--sc-warning-tint)] flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={importEntitiesToo}
                onChange={(e) => setImportEntitiesToo(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[var(--sc-accent)] rounded"
              />
              <div>
                <div className="font-semibold text-[var(--sc-text)] flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[var(--sc-warning-text)]" />
                  <span>
                    Також імпортувати векторні фігури як об’єкти сцени ({parsed.entities.length})
                  </span>
                </div>
                <p className="text-[11px] text-[var(--sc-text-muted)] mt-0.5">
                  Створить декорації з позначкою <span className="font-mono">isImported</span> із
                  дотриманням лімітів сцени.
                </p>
              </div>
            </label>
          )}
        </div>
      )}
    </Dialog>
  );
}
