export interface ThemeTokenSet {
  background: string;
  canvas: string;
  surface: string;
  elevated: string;
  border: string;
  borderSubtle: string;
  accent: string;
  accentSolid: string;
  accentText: string;
  accentContrast: string;
  warning: string;
  warningText: string;
  warningContrast: string;
  danger: string;
  dangerText: string;
  dangerContrast: string;
  text: string;
  textMuted: string;
  textSubtle: string;
}

export const DARK_TOKENS: ThemeTokenSet = {
  background: '#16191E',
  canvas: '#121519',
  surface: '#242930',
  elevated: '#30363E',
  border: '#424A54',
  borderSubtle: '#313740',
  accent: '#5BD4B0',
  accentSolid: '#5BD4B0',
  accentText: '#5BD4B0',
  accentContrast: '#0D1B17',
  warning: '#E9C36B',
  warningText: '#E9C36B',
  warningContrast: '#1A1405',
  danger: '#E16A70',
  dangerText: '#F28B90',
  dangerContrast: '#1A090A',
  text: '#ECEFF4',
  textMuted: '#A6B0BD',
  textSubtle: '#85909E',
};

export const LIGHT_TOKENS: ThemeTokenSet = {
  background: '#F4F5F7',
  canvas: '#ECEFF3',
  surface: '#FFFFFF',
  elevated: '#E9EDF1',
  border: '#D9DEE4',
  borderSubtle: '#E6E9EE',
  accent: '#16876B',
  accentSolid: '#137A60',
  accentText: '#106B54',
  accentContrast: '#FFFFFF',
  warning: '#A77819',
  warningText: '#7D570B',
  warningContrast: '#FFFFFF',
  danger: '#C63F48',
  dangerText: '#A82E37',
  dangerContrast: '#FFFFFF',
  text: '#16191E',
  textMuted: '#505864',
  textSubtle: '#66707E',
};

export const DESIGN_METRICS = {
  spacingUnitPx: 4,
  headerHeightPx: 56,
  radius: {
    sm: 4,
    md: 6,
    lg: 8,
  },
  typography: {
    bodyMinPx: 14,
    bodyMaxPx: 16,
    helperMinPx: 12,
    helperMaxPx: 13,
    iconMinPx: 18,
    iconMaxPx: 22,
    monoFont: "'IBM Plex Mono', 'JetBrains Mono', ui-monospace, monospace",
  },
  controlHeightsPx: {
    desktopSm: 32,
    desktopMd: 38,
    desktopLg: 44,
    touch: 44,
    touchLg: 48,
  },
} as const;

export interface SafeObjectSwatch {
  id: string;
  name: string;
  hex: string;
}

/**
 * Conflict-free organizational palette for stage scenery objects.
 * Intentionally excludes red/crimson (#C63F48/#E16A70) and amber (#A77819/#E9C36B)
 * reserved exclusively for system error, collision, and physics safety warnings.
 */
export const SAFE_OBJECT_PALETTE: SafeObjectSwatch[] = [
  { id: 'cobalt', name: 'Кобальт', hex: '#2563EB' },
  { id: 'sky', name: 'Блакить', hex: '#0284C7' },
  { id: 'indigo', name: 'Індиго', hex: '#4F46E5' },
  { id: 'violet', name: 'Фіолет', hex: '#7C3AED' },
  { id: 'plum', name: 'Слива', hex: '#A21CAF' },
  { id: 'teal', name: 'Бірюза', hex: '#0D9488' },
  { id: 'forest', name: 'Хвоя', hex: '#15803D' },
  { id: 'slate', name: 'Графіт', hex: '#475569' },
];

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '').trim();
  const normalized =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  const num = parseInt(normalized, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function getRelativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(foregroundHex: string, backgroundHex: string): number {
  const l1 = getRelativeLuminance(foregroundHex);
  const l2 = getRelativeLuminance(backgroundHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function getRgbDistance(hexA: string, hexB: string): number {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return Math.sqrt((r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2);
}
