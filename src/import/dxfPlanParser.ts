import { ImportedVectorEntity, ParsedPlanResult } from '../types/importPlan';
import { svgMarkupToDataUrl } from './svgPlanParser';

interface DxfRawEntity {
  type: 'LINE' | 'POLYLINE' | 'CIRCLE';
  layer: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  cx: number;
  cy: number;
  width: number;
  depth: number;
  rotation: number;
  shape: 'rectangle' | 'circle' | 'line';
  svgSnippet: string;
}

function insunitsToMeters(code: number | undefined): { factor: number; label: string } {
  switch (code) {
    case 4:
      return { factor: 0.001, label: 'мм' };
    case 5:
      return { factor: 0.01, label: 'см' };
    case 6:
      return { factor: 1, label: 'м' };
    case 1:
      return { factor: 0.0254, label: 'дюйм' };
    case 2:
      return { factor: 0.3048, label: 'фут' };
    default:
      return { factor: 0.001, label: 'мм (авто)' };
  }
}

/**
 * Optional ASCII DXF parser designed to be dynamically imported on demand
 * (`await import('../import/dxfPlanParser')`) so it stays completely out of the main bundle.
 */
export function parseDxfPlan(
  dxfText: string,
  fileName = 'plan.dxf',
  targetStageWidthMeters?: number
): ParsedPlanResult {
  const warnings: string[] = [];
  const normalizedLines = dxfText.replace(/\r\n/g, '\n').split('\n');

  if (normalizedLines.length < 6) {
    throw new Error('DXF-файл порожній або пошкоджений.');
  }

  // Detect binary DXF header
  if (dxfText.startsWith('AutoCAD Binary DXF')) {
    throw new Error('Підтримується лише текстовий ASCII DXF. Експортуйте файл у форматі ASCII DXF або SVG.');
  }

  // Parse group code / value pairs
  const pairs: Array<{ code: number; value: string }> = [];
  for (let i = 0; i + 1 < normalizedLines.length; i += 2) {
    const code = parseInt(normalizedLines[i].trim(), 10);
    if (!Number.isFinite(code)) continue;
    pairs.push({ code, value: normalizedLines[i + 1].trim() });
  }

  // Detect $INSUNITS in HEADER
  let insunits: number | undefined;
  for (let i = 0; i < pairs.length - 1; i++) {
    if (pairs[i].code === 9 && pairs[i].value === '$INSUNITS') {
      const next = pairs[i + 1];
      if (next && next.code === 70) {
        insunits = parseInt(next.value, 10);
        break;
      }
    }
  }

  const unitMeta = insunitsToMeters(insunits);

  // Locate ENTITIES section
  let inEntities = false;
  const rawEntities: DxfRawEntity[] = [];

  let i = 0;
  while (i < pairs.length) {
    const p = pairs[i];
    if (p.code === 2 && p.value === 'ENTITIES') {
      inEntities = true;
      i++;
      continue;
    }
    if (inEntities && p.code === 0 && p.value === 'ENDSEC') {
      break;
    }
    if (!inEntities) {
      i++;
      continue;
    }

    if (p.code === 0) {
      const entityType = p.value.toUpperCase();
      i++;
      const props: Array<{ code: number; value: string }> = [];
      while (i < pairs.length && pairs[i].code !== 0) {
        props.push(pairs[i]);
        i++;
      }

      const layer = props.find((pr) => pr.code === 8)?.value || '0';

      if (entityType === 'LINE') {
        const x1 = parseFloat(props.find((pr) => pr.code === 10)?.value || '0');
        const y1 = parseFloat(props.find((pr) => pr.code === 20)?.value || '0');
        const x2 = parseFloat(props.find((pr) => pr.code === 11)?.value || '0');
        const y2 = parseFloat(props.find((pr) => pr.code === 21)?.value || '0');
        const len = Math.hypot(x2 - x1, y2 - y1);
        if (len > 0) {
          const rot = ((Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI + 360) % 360;
          rawEntities.push({
            type: 'LINE',
            layer,
            minX: Math.min(x1, x2),
            maxX: Math.max(x1, x2),
            minY: Math.min(y1, y2),
            maxY: Math.max(y1, y2),
            cx: (x1 + x2) / 2,
            cy: (y1 + y2) / 2,
            width: len,
            depth: Math.max(len * 0.03, 0.1),
            rotation: Math.round(rot),
            shape: 'line',
            svgSnippet: `<line x1="${x1}" y1="${-y1}" x2="${x2}" y2="${-y2}" stroke="#334155" stroke-width="1.5%" />`,
          });
        }
      } else if (entityType === 'CIRCLE' || entityType === 'ARC') {
        const cx = parseFloat(props.find((pr) => pr.code === 10)?.value || '0');
        const cy = parseFloat(props.find((pr) => pr.code === 20)?.value || '0');
        const r = Math.abs(parseFloat(props.find((pr) => pr.code === 40)?.value || '0'));
        if (r > 0) {
          rawEntities.push({
            type: 'CIRCLE',
            layer,
            minX: cx - r,
            maxX: cx + r,
            minY: cy - r,
            maxY: cy + r,
            cx,
            cy,
            width: r * 2,
            depth: r * 2,
            rotation: 0,
            shape: 'circle',
            svgSnippet: `<circle cx="${cx}" cy="${-cy}" r="${r}" fill="none" stroke="#334155" stroke-width="1.5%" />`,
          });
        }
      } else if (entityType === 'LWPOLYLINE') {
        const xs = props.filter((pr) => pr.code === 10).map((pr) => parseFloat(pr.value));
        const ys = props.filter((pr) => pr.code === 20).map((pr) => parseFloat(pr.value));
        const count = Math.min(xs.length, ys.length);
        if (count >= 2) {
          const minX = Math.min(...xs.slice(0, count));
          const maxX = Math.max(...xs.slice(0, count));
          const minY = Math.min(...ys.slice(0, count));
          const maxY = Math.max(...ys.slice(0, count));
          const w = Math.max(0.01, maxX - minX);
          const d = Math.max(0.01, maxY - minY);
          const pts = xs
            .slice(0, count)
            .map((x, idx) => `${x},${-ys[idx]}`)
            .join(' ');
          rawEntities.push({
            type: 'POLYLINE',
            layer,
            minX,
            maxX,
            minY,
            maxY,
            cx: (minX + maxX) / 2,
            cy: (minY + maxY) / 2,
            width: w,
            depth: d,
            rotation: 0,
            shape: 'rectangle',
            svgSnippet: `<polyline points="${pts}" fill="rgba(100,116,139,0.12)" stroke="#334155" stroke-width="1.5%" />`,
          });
        }
      }
    } else {
      i++;
    }
  }

  if (rawEntities.length === 0) {
    throw new Error('У DXF-файлі не знайдено підтримуваних об’єктів (LINE, LWPOLYLINE, CIRCLE).');
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const e of rawEntities) {
    minX = Math.min(minX, e.minX);
    maxX = Math.max(maxX, e.maxX);
    minY = Math.min(minY, e.minY);
    maxY = Math.max(maxY, e.maxY);
  }

  const rawWidth = Math.max(1, maxX - minX);
  const rawDepth = Math.max(1, maxY - minY);
  const centerX = (minX + maxX) / 2;
  const centerY = (minY + maxY) / 2;

  let metersPerUnit = unitMeta.factor;
  let unitLabel = unitMeta.label;
  if (targetStageWidthMeters && rawWidth > 0) {
    const estWidthM = rawWidth * metersPerUnit;
    if (estWidthM < 0.5 || estWidthM > 80) {
      metersPerUnit = targetStageWidthMeters / rawWidth;
      unitLabel = 'авто';
    }
  }

  // Generate clean wireframe SVG dataUrl from DXF geometry (Y flipped in SVG: -y)
  const strokeW = Math.max(rawWidth, rawDepth) * 0.004;
  const svgPaths = rawEntities
    .slice(0, 600)
    .map((e) => e.svgSnippet.replace(/stroke-width="1.5%"/g, `stroke-width="${strokeW.toFixed(3)}"`))
    .join('\n');
  const svgDoc = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${-maxY} ${rawWidth} ${rawDepth}">${svgPaths}</svg>`;

  const entities: ImportedVectorEntity[] = rawEntities.slice(0, 120).map((e, idx) => {
    const wM = Math.max(0.2, Number((e.width * metersPerUnit).toFixed(2)));
    const dM = Math.max(0.15, Number((e.depth * metersPerUnit).toFixed(2)));
    return {
      id: `imp-dxf-${idx}`,
      name: `${e.layer !== '0' ? `${e.layer}: ` : ''}${e.type} #${idx + 1}`,
      category: e.shape === 'line' ? 'textile' : wM * dM >= 4 ? 'structure' : 'scenery',
      shape: e.shape,
      x: Number(((e.cx - centerX) * metersPerUnit).toFixed(2)),
      y: Number(((e.cy - centerY) * metersPerUnit).toFixed(2)),
      width: wM,
      depth: dM,
      height: 1.0,
      rotation: e.rotation,
      color: '#475569',
      layerName: e.layer,
      isPlatform: wM * dM >= 4 && e.shape === 'rectangle',
    };
  });

  if (rawEntities.length > 120) {
    warnings.push(`Знайдено ${rawEntities.length} DXF-примітивів; імпортовано перші 120 об’єктів (підкладка містить повний кресленик).`);
  }

  return {
    format: 'dxf',
    name: fileName,
    rawWidth,
    rawDepth,
    detectedUnitMetersPerUnit: metersPerUnit,
    unitLabel,
    dataUrl: svgMarkupToDataUrl(svgDoc),
    entities,
    warnings,
  };
}
