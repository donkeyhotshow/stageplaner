import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  Accordion,
  AccordionItem,
  Badge,
  BottomSheet,
  Button,
  Checkbox,
  ContextMenu,
  DESIGN_METRICS,
  Dialog,
  Drawer,
  Dropdown,
  EmptyState,
  IconButton,
  LIGHT_TOKENS,
  NumericInput,
  Popover,
  SAFE_OBJECT_PALETTE,
  Select,
  Separator,
  Slider,
  Tabs,
  Tooltip,
  getContrastRatio,
  getRgbDistance,
} from '../design-system';
import { COLOR_LABEL_PRESETS } from '../utils/geometry';

let passed = 0;
let failed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  ✗ ${name}:`, err);
  }
}

console.log('Running Design System Tokens, Contrast & Primitive Audit Tests...');

test('Light design tokens match the single supported theme', () => {
  assert.equal(LIGHT_TOKENS.background, '#F4F5F7');
  assert.equal(LIGHT_TOKENS.surface, '#FFFFFF');
  assert.equal(LIGHT_TOKENS.elevated, '#E9EDF1');
  assert.equal(LIGHT_TOKENS.border, '#D9DEE4');
  assert.equal(LIGHT_TOKENS.accent, '#16876B');
  assert.equal(LIGHT_TOKENS.warning, '#A77819');
  assert.equal(LIGHT_TOKENS.danger, '#C63F48');
});

test('Design metrics satisfy compact studio spacing, radii, and touch targets', () => {
  assert.equal(DESIGN_METRICS.spacingUnitPx, 4);
  assert.equal(DESIGN_METRICS.headerHeightPx, 56);
  assert.ok(DESIGN_METRICS.radius.sm >= 4 && DESIGN_METRICS.radius.lg <= 8);
  assert.ok(DESIGN_METRICS.controlHeightsPx.desktopSm >= 32);
  assert.ok(DESIGN_METRICS.controlHeightsPx.desktopLg <= 44);
  assert.ok(DESIGN_METRICS.controlHeightsPx.touch >= 44 && DESIGN_METRICS.controlHeightsPx.touchLg <= 48);
});

test('Light theme passes WCAG 2.1 AA contrast (>= 4.5:1) across text & semantic controls', () => {
  assert.ok(getContrastRatio(LIGHT_TOKENS.text, LIGHT_TOKENS.background) >= 4.5);
  assert.ok(getContrastRatio(LIGHT_TOKENS.text, LIGHT_TOKENS.surface) >= 4.5);
  assert.ok(getContrastRatio(LIGHT_TOKENS.textMuted, LIGHT_TOKENS.surface) >= 4.5);
  assert.ok(getContrastRatio(LIGHT_TOKENS.textMuted, LIGHT_TOKENS.elevated) >= 4.5);
  assert.ok(getContrastRatio(LIGHT_TOKENS.accentText, LIGHT_TOKENS.elevated) >= 4.5);
  assert.ok(getContrastRatio(LIGHT_TOKENS.accentContrast, LIGHT_TOKENS.accentSolid) >= 4.5);
  assert.ok(getContrastRatio(LIGHT_TOKENS.warningText, LIGHT_TOKENS.surface) >= 4.5);
  assert.ok(getContrastRatio(LIGHT_TOKENS.dangerText, LIGHT_TOKENS.surface) >= 4.5);
  assert.ok(getContrastRatio(LIGHT_TOKENS.dangerContrast, LIGHT_TOKENS.danger) >= 4.5);
});

test('Object organizational palette stays visually distinct from system danger and warning colors', () => {
  const reservedSystemColors = [
    LIGHT_TOKENS.danger,
    LIGHT_TOKENS.warning,
    '#EF4444',
    '#E5484D',
  ];

  for (const swatch of SAFE_OBJECT_PALETTE) {
    for (const sysHex of reservedSystemColors) {
      const distance = getRgbDistance(swatch.hex, sysHex);
      assert.ok(
        distance > 75,
        `Object swatch ${swatch.name} (${swatch.hex}) is too close to system color ${sysHex} (dist=${distance.toFixed(1)})`
      );
    }
  }

  for (const preset of COLOR_LABEL_PRESETS) {
    for (const sysHex of reservedSystemColors) {
      const distance = getRgbDistance(preset.hex, sysHex);
      assert.ok(
        distance > 75,
        `Color label preset ${preset.name} (${preset.hex}) conflicts with system color ${sysHex}`
      );
    }
  }
});

test('All 19 unified primitives are exported cleanly from src/design-system', () => {
  const primitives = {
    Button,
    IconButton,
    Tooltip,
    Dropdown,
    ContextMenu,
    Popover,
    Dialog,
    Drawer,
    BottomSheet,
    Tabs,
    Accordion,
    AccordionItem,
    NumericInput,
    Select,
    Checkbox,
    Slider,
    Badge,
    Separator,
    EmptyState,
  };
  for (const [name, mod] of Object.entries(primitives)) {
    assert.ok(mod !== undefined, `${name} should be exported`);
  }
});

test('src/index.css keeps the application on the single light theme', () => {
  const css = fs.readFileSync(path.resolve('src/index.css'), 'utf8');
  assert.ok(!css.includes('@custom-variant dark'), 'dark theme variant must not be registered');
  assert.ok(css.includes('--sc-bg: #F4F5F7;'), 'light canvas token must be present');
  assert.ok(!css.includes('--sc-bg: #16191E;'), 'dark canvas token must not be present');
});

console.log(`Passed: ${passed}, Failed: ${failed}`);
if (failed > 0) {
  process.exit(1);
}
