import { ElementCategory } from '../types';
import { ImportedVectorEntity, ParsedPlanResult } from '../types/importPlan';

interface RawSvgShape {
  tag: string;
  id?: string;
  label?: string;
  cx: number;
  cy: number;
  w: number;
  d: number;
  rotation: number;
  shape: 'rectangle' | 'circle' | 'line';
  color: string;
}

function parseLengthToUnits(raw: string | null | undefined): { value: number; metersPerUnit: number; unitLabel: string } | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const match = /^([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s*(mm|cm|m|in|pt|px)?$/i.exec(trimmed);
  if (!match) return null;
  const value = parseFloat(match[1]);
  if (!Number.isFinite(value) || value <= 0) return null;
  const unit = (match[2] || 'px').toLowerCase();
  if (unit === 'm') return { value, metersPerUnit: 1, unitLabel: 'м' };
  if (unit === 'cm') return { value, metersPerUnit: 0.01, unitLabel: 'см' };
  if (unit === 'mm') return { value, metersPerUnit: 0.001, unitLabel: 'мм' };
  if (unit === 'in') return { value, metersPerUnit: 0.0254, unitLabel: 'дюйм' };
  return { value, metersPerUnit: 0.01, unitLabel: 'од.' };
}

function parseAttrMap(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRegex = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRegex.exec(attrText)) !== null) {
    attrs[m[1].toLowerCase()] = m[2] ?? m[3] ?? '';
  }
  return attrs;
}

function parseTransform(transformStr?: string): { tx: number; ty: number; rot: number; sx: number; sy: number } {
  let tx = 0;
  let ty = 0;
  let rot = 0;
  let sx = 1;
  let sy = 1;
  if (!transformStr) return { tx, ty, rot, sx, sy };

  const tMatch = /translate\(\s*([+-]?\d*\.?\d+)(?:[\s,]+([+-]?\d*\.?\d+))?\s*\)/i.exec(transformStr);
  if (tMatch) {
    tx += parseFloat(tMatch[1]) || 0;
    ty += parseFloat(tMatch[2] || '0') || 0;
  }

  const sMatch = /scale\(\s*([+-]?\d*\.?\d+)(?:[\s,]+([+-]?\d*\.?\d+))?\s*\)/i.exec(transformStr);
  if (sMatch) {
    sx = parseFloat(sMatch[1]) || 1;
    sy = sMatch[2] !== undefined ? parseFloat(sMatch[2]) || sx : sx;
  }

  const rMatch = /rotate\(\s*([+-]?\d*\.?\d+)/i.exec(transformStr);
  if (rMatch) {
    rot += parseFloat(rMatch[1]) || 0;
  }

  return { tx, ty, rot, sx, sy };
}

function parsePointsBounds(pointsStr: string): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const nums = pointsStr
    .trim()
    .split(/[\s,]+/)
    .map((n) => parseFloat(n))
    .filter((n) => Number.isFinite(n));
  if (nums.length < 4) return null;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (let i = 0; i + 1 < nums.length; i += 2) {
    minX = Math.min(minX, nums[i]);
    maxX = Math.max(maxX, nums[i]);
    minY = Math.min(minY, nums[i + 1]);
    maxY = Math.max(maxY, nums[i + 1]);
  }
  return minX < Infinity ? { minX, minY, maxX, maxY } : null;
}

function parsePathBounds(dAttr: string): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const tokens = dAttr.match(/[a-zA-Z]|[+-]?\d*\.?\d+(?:[eE][+-]?\d+)?/g);
  if (!tokens || tokens.length === 0) return null;

  let cmd = '';
  let i = 0;
  let curX = 0;
  let curY = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  const pushPt = (x: number, y: number) => {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  };

  while (i < tokens.length) {
    const t = tokens[i];
    if (/^[a-zA-Z]$/.test(t)) {
      cmd = t;
      i++;
      if (cmd === 'Z' || cmd === 'z') continue;
    }

    const isRel = cmd === cmd.toLowerCase();
    const upper = cmd.toUpperCase();

    if (upper === 'M' || upper === 'L' || upper === 'T') {
      const x = parseFloat(tokens[i++]);
      const y = parseFloat(tokens[i++]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        curX = isRel ? curX + x : x;
        curY = isRel ? curY + y : y;
        pushPt(curX, curY);
      }
      if (upper === 'M') cmd = isRel ? 'l' : 'L';
    } else if (upper === 'H') {
      const x = parseFloat(tokens[i++]);
      if (Number.isFinite(x)) {
        curX = isRel ? curX + x : x;
        pushPt(curX, curY);
      }
    } else if (upper === 'V') {
      const y = parseFloat(tokens[i++]);
      if (Number.isFinite(y)) {
        curY = isRel ? curY + y : y;
        pushPt(curX, curY);
      }
    } else if (upper === 'C') {
      const x1 = parseFloat(tokens[i++]);
      const y1 = parseFloat(tokens[i++]);
      const x2 = parseFloat(tokens[i++]);
      const y2 = parseFloat(tokens[i++]);
      const x = parseFloat(tokens[i++]);
      const y = parseFloat(tokens[i++]);
      if ([x1, y1, x2, y2, x, y].every(Number.isFinite)) {
        pushPt(isRel ? curX + x1 : x1, isRel ? curY + y1 : y1);
        pushPt(isRel ? curX + x2 : x2, isRel ? curY + y2 : y2);
        curX = isRel ? curX + x : x;
        curY = isRel ? curY + y : y;
        pushPt(curX, curY);
      }
    } else if (upper === 'S' || upper === 'Q') {
      const x1 = parseFloat(tokens[i++]);
      const y1 = parseFloat(tokens[i++]);
      const x = parseFloat(tokens[i++]);
      const y = parseFloat(tokens[i++]);
      if ([x1, y1, x, y].every(Number.isFinite)) {
        pushPt(isRel ? curX + x1 : x1, isRel ? curY + y1 : y1);
        curX = isRel ? curX + x : x;
        curY = isRel ? curY + y : y;
        pushPt(curX, curY);
      }
    } else if (upper === 'A') {
      i += 5;
      const x = parseFloat(tokens[i++]);
      const y = parseFloat(tokens[i++]);
      if (Number.isFinite(x) && Number.isFinite(y)) {
        curX = isRel ? curX + x : x;
        curY = isRel ? curY + y : y;
        pushPt(curX, curY);
      }
    } else {
      i++;
    }
  }

  return minX < Infinity ? { minX, minY, maxX, maxY } : null;
}

function inferColor(attrs: Record<string, string>): string {
  const fill = attrs.fill;
  const stroke = attrs.stroke;
  if (fill && fill !== 'none' && fill !== 'transparent' && /^#|^rgb/i.test(fill)) {
    return fill;
  }
  if (stroke && stroke !== 'none' && stroke !== 'transparent' && /^#|^rgb/i.test(stroke)) {
    return stroke;
  }
  return '#64748B';
}

function inferCategory(label: string, shape: 'rectangle' | 'circle' | 'line', w: number, d: number): { category: ElementCategory; isPlatform: boolean } {
  const lower = label.toLowerCase();
  if (/станок|поміст|помост|platform|riser|stage/.test(lower)) {
    return { category: 'structure', isPlatform: true };
  }
  if (/куліс|завіс|задник|curtain|drape|textile/.test(lower)) {
    return { category: 'textile', isPlatform: false };
  }
  if (/стіл|стол|стілець|стул|крісло|диван|table|chair|sofa/.test(lower)) {
    return { category: 'furniture', isPlatform: false };
  }
  if (shape === 'line') {
    return { category: 'textile', isPlatform: false };
  }
  if (w * d >= 4) {
    return { category: 'structure', isPlatform: false };
  }
  return { category: 'scenery', isPlatform: false };
}

const SAFE_SVG_TAGS = new Set([
  'svg',
  'g',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'path',
  'defs',
  'title',
  'desc',
]);

const SAFE_SVG_ATTRS = new Set([
  'xmlns',
  'id',
  'viewbox',
  'width',
  'height',
  'x',
  'y',
  'x1',
  'y1',
  'x2',
  'y2',
  'cx',
  'cy',
  'r',
  'rx',
  'ry',
  'd',
  'points',
  'transform',
  'fill',
  'fill-opacity',
  'fill-rule',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'stroke-dashoffset',
  'stroke-linecap',
  'stroke-linejoin',
  'stroke-miterlimit',
  'stroke-opacity',
  'opacity',
  'preserveaspectratio',
  'data-name',
]);

function decodeEntitiesForSecurityCheck(raw: string): string {
  return raw
    .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => {
      const code = parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#([0-9]+);?/g, (_, dec) => {
      const code = parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&colon;/gi, ':')
    .replace(/\s+/g, '')
    .toLowerCase();
}

function isSafeSvgAttribute(name: string, value: string): boolean {
  const lowerName = name.toLowerCase();
  if (lowerName.startsWith('on')) return false;
  if (!SAFE_SVG_ATTRS.has(lowerName)) return false;

  const decoded = decodeEntitiesForSecurityCheck(value);
  if (
    decoded.includes('javascript:') ||
    decoded.includes('vbscript:') ||
    decoded.includes('data:text/html') ||
    decoded.includes('expression(') ||
    decoded.includes('url(')
  ) {
    return false;
  }
  return true;
}

function escapeXmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeSvgWithDomParser(svgText: string): string | null {
  if (typeof DOMParser === 'undefined' || typeof XMLSerializer === 'undefined') {
    return null;
  }
  try {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== 'svg' || root.querySelector('parsererror')) {
      return null;
    }

    const cleanNodeTree = (node: Element): void => {
      // Remove unsafe attributes
      for (const attr of Array.from(node.attributes)) {
        if (!isSafeSvgAttribute(attr.name, attr.value)) {
          node.removeAttribute(attr.name);
        }
      }

      // Filter children recursively against whitelist
      for (const child of Array.from(node.children)) {
        const tag = child.tagName.toLowerCase();
        if (!SAFE_SVG_TAGS.has(tag)) {
          child.remove();
        } else {
          cleanNodeTree(child);
        }
      }
    };

    cleanNodeTree(root);
    return new XMLSerializer().serializeToString(root);
  } catch {
    return null;
  }
}

function sanitizeSvgTokenFallback(svgText: string): string {
  // Remove dangerous elements along with their inner content first
  const withoutDangerousBlocks = svgText
    .replace(/<\?(?:xml-stylesheet)[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, '')
    .replace(/<object\b[^>]*>[\s\S]*?<\/object>/gi, '')
    .replace(/<embed\b[^>]*\/?>/gi, '')
    .replace(/<animate(?:Transform|Motion)?\b[^>]*>(?:[\s\S]*?<\/animate(?:Transform|Motion)?>)?/gi, '')
    .replace(/<set\b[^>]*>(?:[\s\S]*?<\/set>)?/gi, '')
    .replace(/<use\b[^>]*>(?:[\s\S]*?<\/use>)?/gi, '');

  // Strictly rebuild every remaining tag using SAFE_SVG_TAGS and SAFE_SVG_ATTRS
  return withoutDangerousBlocks.replace(
    /<(\/?)([a-zA-Z_:][\w:.-]*)([^>]*?)(\/?)>/g,
    (full, closingSlash: string, rawTag: string, rawAttrs: string, selfSlash: string) => {
      const tag = rawTag.toLowerCase();
      if (!SAFE_SVG_TAGS.has(tag)) {
        return '';
      }
      if (closingSlash === '/') {
        return `</${tag}>`;
      }
      const attrsMap = parseAttrMap(rawAttrs || '');
      const cleanAttrs: string[] = [];
      for (const [k, v] of Object.entries(attrsMap)) {
        if (isSafeSvgAttribute(k, v)) {
          cleanAttrs.push(`${k}="${escapeXmlAttr(v)}"`);
        }
      }
      const attrPart = cleanAttrs.length > 0 ? ` ${cleanAttrs.join(' ')}` : '';
      return `<${tag}${attrPart}${selfSlash ? ' /' : ''}>`;
    }
  );
}

/**
 * Sanitizes untrusted SVG markup via strict tag & attribute allowlists (DOMParser when available,
 * with a token-level allowlist fallback for Node/SSR environments). Blocks XSS via scripts,
 * foreignObject, SMIL <animate>/<set>, <use href="data:...">, HTML entities, and inline handlers.
 */
export function sanitizeSvgMarkup(svgText: string): string {
  if (!svgText || typeof svgText !== 'string') return '';
  const domClean = sanitizeSvgWithDomParser(svgText);
  if (domClean !== null) {
    return domClean;
  }
  return sanitizeSvgTokenFallback(svgText);
}

export function svgMarkupToDataUrl(svgText: string): string {
  const clean = sanitizeSvgMarkup(svgText).trim();
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(clean)}`;
}

/**
 * Pure-TS SVG floorplan parser: extracts SVG dimensions, unit calibration, sanitized underlay dataUrl,
 * and normalized vector shapes ready to be placed onto the StageCraft canvas.
 */
export function parseSvgPlan(
  svgText: string,
  fileName = 'plan.svg',
  targetStageWidthMeters?: number
): ParsedPlanResult {
  const warnings: string[] = [];
  if (!svgText || !/<svg[\s>]/i.test(svgText)) {
    throw new Error('Файл не містить коректного SVG-кореня (<svg>).');
  }

  const svgTagMatch = /<svg\b([^>]*)>/i.exec(svgText);
  const rootAttrs = svgTagMatch ? parseAttrMap(svgTagMatch[1]) : {};

  let vbMinX = 0;
  let vbMinY = 0;
  let vbWidth = 0;
  let vbHeight = 0;

  if (rootAttrs.viewbox) {
    const nums = rootAttrs.viewbox
      .trim()
      .split(/[\s,]+/)
      .map(Number)
      .filter(Number.isFinite);
    if (nums.length === 4 && nums[2] > 0 && nums[3] > 0) {
      [vbMinX, vbMinY, vbWidth, vbHeight] = nums;
    }
  }

  const parsedWidth = parseLengthToUnits(rootAttrs.width);
  const parsedHeight = parseLengthToUnits(rootAttrs.height);

  if (vbWidth <= 0) {
    vbWidth = parsedWidth?.value || 1000;
  }
  if (vbHeight <= 0) {
    vbHeight = parsedHeight?.value || 800;
  }

  let detectedMetersPerUnit = parsedWidth?.metersPerUnit ?? 0.01;
  let unitLabel = parsedWidth?.unitLabel ?? 'од.';

  // If SVG width was given in physical units (m/cm/mm) and viewBox differs, adjust metersPerUnit smoothly
  if (parsedWidth && vbWidth > 0 && parsedWidth.unitLabel !== 'од.') {
    const physicalMeters = parsedWidth.value * parsedWidth.metersPerUnit;
    detectedMetersPerUnit = physicalMeters / vbWidth;
  } else if (targetStageWidthMeters && vbWidth > 0) {
    const estimatedWidthMeters = vbWidth * detectedMetersPerUnit;
    if (estimatedWidthMeters < 1 || estimatedWidthMeters > 60) {
      detectedMetersPerUnit = targetStageWidthMeters / vbWidth;
      unitLabel = 'авто';
    }
  }

  // Extract shapes using streaming tag matcher with group transform stack
  const rawShapes: RawSvgShape[] = [];
  const groupStack: Array<{ tx: number; ty: number; rot: number; sx: number; sy: number }> = [];
  const tokenRegex = /<\/g\s*>|<g\b([^>]*)>|<(rect|circle|ellipse|line|polygon|polyline|path)\b([^>]*?)\/?>/gi;
  let match: RegExpExecArray | null;

  const getAccumulatedTransform = () => {
    let tx = 0;
    let ty = 0;
    let rot = 0;
    let sx = 1;
    let sy = 1;
    for (const g of groupStack) {
      tx += g.tx;
      ty += g.ty;
      rot += g.rot;
      sx *= g.sx;
      sy *= g.sy;
    }
    return { tx, ty, rot, sx, sy };
  };

  while ((match = tokenRegex.exec(svgText)) !== null) {
    const full = match[0];
    if (/^<\/g/i.test(full)) {
      groupStack.pop();
      continue;
    }
    if (/^<g\b/i.test(full)) {
      const gAttrs = parseAttrMap(match[1] || '');
      groupStack.push(parseTransform(gAttrs.transform));
      continue;
    }

    const tag = (match[2] || '').toLowerCase();
    const attrs = parseAttrMap(match[3] || '');
    const parentT = getAccumulatedTransform();
    const selfT = parseTransform(attrs.transform);
    const tx = parentT.tx + selfT.tx;
    const ty = parentT.ty + selfT.ty;
    const sx = parentT.sx * selfT.sx;
    const sy = parentT.sy * selfT.sy;
    const rot = parentT.rot + selfT.rot;
    const label = attrs['data-name'] || attrs.id || `${tag}-${rawShapes.length + 1}`;
    const color = inferColor(attrs);

    if (tag === 'rect') {
      const x = parseFloat(attrs.x || '0');
      const y = parseFloat(attrs.y || '0');
      const w = parseFloat(attrs.width || '0') * Math.abs(sx);
      const h = parseFloat(attrs.height || '0') * Math.abs(sy);
      if (w > 0 && h > 0) {
        rawShapes.push({
          tag,
          id: attrs.id,
          label,
          cx: x * sx + tx + w / 2,
          cy: y * sy + ty + h / 2,
          w,
          d: h,
          rotation: rot,
          shape: 'rectangle',
          color,
        });
      }
    } else if (tag === 'circle') {
      const cx = parseFloat(attrs.cx || '0') * sx + tx;
      const cy = parseFloat(attrs.cy || '0') * sy + ty;
      const r = parseFloat(attrs.r || '0') * Math.max(Math.abs(sx), Math.abs(sy));
      if (r > 0) {
        rawShapes.push({
          tag,
          id: attrs.id,
          label,
          cx,
          cy,
          w: r * 2,
          d: r * 2,
          rotation: rot,
          shape: 'circle',
          color,
        });
      }
    } else if (tag === 'ellipse') {
      const cx = parseFloat(attrs.cx || '0') * sx + tx;
      const cy = parseFloat(attrs.cy || '0') * sy + ty;
      const rx = parseFloat(attrs.rx || '0') * Math.abs(sx);
      const ry = parseFloat(attrs.ry || '0') * Math.abs(sy);
      if (rx > 0 && ry > 0) {
        rawShapes.push({
          tag,
          id: attrs.id,
          label,
          cx,
          cy,
          w: rx * 2,
          d: ry * 2,
          rotation: rot,
          shape: 'circle',
          color,
        });
      }
    } else if (tag === 'line') {
      const x1 = parseFloat(attrs.x1 || '0') * sx + tx;
      const y1 = parseFloat(attrs.y1 || '0') * sy + ty;
      const x2 = parseFloat(attrs.x2 || '0') * sx + tx;
      const y2 = parseFloat(attrs.y2 || '0') * sy + ty;
      const len = Math.hypot(x2 - x1, y2 - y1);
      if (len > 0) {
        const angleDeg = (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI;
        rawShapes.push({
          tag,
          id: attrs.id,
          label,
          cx: (x1 + x2) / 2,
          cy: (y1 + y2) / 2,
          w: len,
          d: Math.max(len * 0.04, vbWidth * 0.01),
          rotation: angleDeg + rot,
          shape: 'line',
          color,
        });
      }
    } else if (tag === 'polygon' || tag === 'polyline') {
      const b = parsePointsBounds(attrs.points || '');
      if (b) {
        const w = (b.maxX - b.minX) * Math.abs(sx);
        const d = (b.maxY - b.minY) * Math.abs(sy);
        if (w > 0 && d > 0) {
          rawShapes.push({
            tag,
            id: attrs.id,
            label,
            cx: ((b.minX + b.maxX) / 2) * sx + tx,
            cy: ((b.minY + b.maxY) / 2) * sy + ty,
            w,
            d,
            rotation: rot,
            shape: 'rectangle',
            color,
          });
        }
      }
    } else if (tag === 'path') {
      const b = parsePathBounds(attrs.d || '');
      if (b) {
        const w = (b.maxX - b.minX) * Math.abs(sx);
        const d = (b.maxY - b.minY) * Math.abs(sy);
        if (w > 0 && d > 0) {
          rawShapes.push({
            tag,
            id: attrs.id,
            label,
            cx: ((b.minX + b.maxX) / 2) * sx + tx,
            cy: ((b.minY + b.maxY) / 2) * sy + ty,
            w,
            d,
            rotation: rot,
            shape: 'rectangle',
            color,
          });
        }
      }
    }
  }

  // Filter out full-canvas background rectangles (covering >= 92% of the entire viewBox)
  const filteredShapes = rawShapes.filter((s) => {
    const isCanvasBackdrop =
      s.tag === 'rect' && s.w >= vbWidth * 0.92 && s.d >= vbHeight * 0.92;
    return !isCanvasBackdrop;
  });

  if (filteredShapes.length === 0) {
    warnings.push('Геометричних фігур для конвертації не знайдено — файл можна використати як підкладку.');
  }

  // Map raw SVG coordinates into normalized meters centered on the plan (Y inverted so upstage is +Y)
  const centerX = vbMinX + vbWidth / 2;
  const centerY = vbMinY + vbHeight / 2;

  const entities: ImportedVectorEntity[] = filteredShapes.slice(0, 120).map((s, idx) => {
    const widthM = Math.max(0.2, Number((s.w * detectedMetersPerUnit).toFixed(2)));
    const depthM = Math.max(0.15, Number((s.d * detectedMetersPerUnit).toFixed(2)));
    const { category, isPlatform } = inferCategory(s.label || '', s.shape, widthM, depthM);
    const normX = Number(((s.cx - centerX) * detectedMetersPerUnit).toFixed(2));
    // SVG Y goes down; StageCraft +Y goes upstage
    const normY = Number((-(s.cy - centerY) * detectedMetersPerUnit).toFixed(2));
    return {
      id: `imp-svg-${idx}-${s.id || s.tag}`,
      name: s.label || `Елемент ${idx + 1}`,
      category,
      shape: s.shape,
      x: normX,
      y: normY,
      width: widthM,
      depth: depthM,
      height: isPlatform ? 0.4 : 1.0,
      rotation: ((Math.round(s.rotation) % 360) + 360) % 360,
      color: s.color,
      isPlatform,
    };
  });

  if (filteredShapes.length > 120) {
    warnings.push(`Знайдено ${filteredShapes.length} векторних елементів; для стабільності імпортовано перші 120.`);
  }

  return {
    format: 'svg',
    name: fileName,
    rawWidth: vbWidth,
    rawDepth: vbHeight,
    detectedUnitMetersPerUnit: detectedMetersPerUnit,
    unitLabel,
    dataUrl: svgMarkupToDataUrl(svgText),
    entities,
    warnings,
  };
}
