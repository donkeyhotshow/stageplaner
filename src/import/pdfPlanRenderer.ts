import { ParsedPlanResult } from '../types/importPlan';

const PDF_RENDER_TIMEOUT_MS = 12000;
const MAX_CANVAS_PX = 2200;

function withTimeout<T>(promise: Promise<T>, ms: number, message: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(message)), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

/**
 * Dynamically imports `pdfjs-dist` on demand so the main application bundle stays lightweight.
 * Renders the requested PDF page to an image dataUrl suitable for calibrated SVG stage underlay.
 */
export async function renderPdfPlanUnderlay(
  buffer: ArrayBuffer,
  fileName = 'plan.pdf',
  pageNumber = 1,
  targetStageWidthMeters = 12
): Promise<ParsedPlanResult> {
  const renderTask = async (): Promise<ParsedPlanResult> => {
    const pdfjs = await import('pdfjs-dist');
    const workerUrlModule = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
    if (pdfjs.GlobalWorkerOptions && workerUrlModule?.default) {
      pdfjs.GlobalWorkerOptions.workerSrc = workerUrlModule.default;
    }

    const loadingTask = pdfjs.getDocument({ data: new Uint8Array(buffer) });
    const pdfDoc = await loadingTask.promise;
    const totalPages = pdfDoc.numPages || 1;
    const clampedPage = Math.max(1, Math.min(totalPages, pageNumber));
    const page = await pdfDoc.getPage(clampedPage);

    const baseViewport = page.getViewport({ scale: 1 });
    const maxDim = Math.max(baseViewport.width, baseViewport.height, 1);
    const desiredScale = Math.min(2.0, MAX_CANVAS_PX / maxDim);
    const viewport = page.getViewport({ scale: Math.max(0.75, desiredScale) });

    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Не вдалося ініціалізувати 2D-контекст для рендерингу PDF.');
    }

    await page.render({ canvasContext: ctx, viewport, canvas }).promise;
    const dataUrl = canvas.toDataURL('image/png');
    await pdfDoc.cleanup();
    await loadingTask.destroy();

    const rawWidth = viewport.width;
    const rawDepth = viewport.height;
    const detectedUnitMetersPerUnit = targetStageWidthMeters / Math.max(1, rawWidth);

    return {
      format: 'pdf',
      name: fileName,
      rawWidth,
      rawDepth,
      detectedUnitMetersPerUnit,
      unitLabel: 'авто (за шириною)',
      dataUrl,
      entities: [],
      warnings:
        totalPages > 1
          ? [`PDF містить ${totalPages} стор. Показано сторінку ${clampedPage}.`]
          : [],
      pageCount: totalPages,
    };
  };

  return withTimeout(
    renderTask(),
    PDF_RENDER_TIMEOUT_MS,
    'Таймаут рендерингу PDF (12 с). Спробуйте менший файл або формат SVG.'
  );
}
