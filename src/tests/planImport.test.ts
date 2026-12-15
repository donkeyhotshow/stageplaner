import test from 'node:test';
import assert from 'node:assert/strict';
import { parseSvgPlan, sanitizeSvgMarkup } from '../import/svgPlanParser';

test('SVG Plan Parser: parses viewBox, cm units, rect/circle/line and group transforms', () => {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="1200cm" height="800cm" viewBox="0 0 1200 800">
      <rect x="0" y="0" width="1200" height="800" fill="#ffffff" />
      <g transform="translate(100, 50)">
        <rect id="platform-main" x="400" y="300" width="300" height="200" fill="#334155" />
      </g>
      <circle id="round-table" cx="300" cy="400" r="60" fill="#B68453" />
      <line id="curtain-left" x1="100" y1="100" x2="100" y2="500" stroke="#991B1B" />
    </svg>
  `;

  const result = parseSvgPlan(svg, 'stage-layout.svg', 12);
  assert.equal(result.format, 'svg');
  assert.equal(result.entities.length, 3);

  const platform = result.entities.find((e) => e.name === 'platform-main');
  assert.ok(platform);
  assert.equal(platform.width, 3);
  assert.equal(platform.depth, 2);
  assert.equal(platform.category, 'structure');
  assert.equal(platform.isPlatform, true);

  const table = result.entities.find((e) => e.name === 'round-table');
  assert.ok(table);
  assert.equal(table.shape, 'circle');
  assert.equal(table.width, 1.2);

  const curtain = result.entities.find((e) => e.name === 'curtain-left');
  assert.ok(curtain);
  assert.equal(curtain.shape, 'line');
  assert.equal(curtain.category, 'textile');
});

test('SVG Sanitizer: strips scripts and inline event handlers before underlay embedding', () => {
  const dirty = `<svg viewBox="0 0 100 100" onload="alert(1)"><script>alert(2)</script><rect x="10" y="10" width="20" height="20" onclick="evil()"/></svg>`;
  const clean = sanitizeSvgMarkup(dirty);
  assert.equal(clean.includes('<script'), false);
  assert.equal(clean.includes('onload='), false);
  assert.equal(clean.includes('onclick='), false);
  assert.equal(clean.includes('<rect'), true);
});

test('SVG Sanitizer: blocks foreignObject, animate/set, iframe, style, and entity-encoded URI XSS vectors', () => {
  const dirtyVectors = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <style>rect { fill: url(javascript:alert(1)); }</style>
      <foreignObject width="100" height="100"><iframe src="javascript:alert(1)"></iframe></foreignObject>
      <rect x="0" y="0" width="50" height="50" fill="&#x6a;&#97;vascript:alert(1)">
        <animate attributeName="href" values="javascript:alert(1)" />
        <set attributeName="onbegin" to="alert(1)" />
      </rect>
      <use href="data:text/html,<script>alert(1)</script>" />
      <circle cx="50" cy="50" r="10" fill="#10b981" />
    </svg>
  `;
  const clean = sanitizeSvgMarkup(dirtyVectors);
  assert.equal(/<script/i.test(clean), false);
  assert.equal(/<foreignObject/i.test(clean), false);
  assert.equal(/<iframe/i.test(clean), false);
  assert.equal(/<style/i.test(clean), false);
  assert.equal(/<animate/i.test(clean), false);
  assert.equal(/<set\b/i.test(clean), false);
  assert.equal(/<use\b/i.test(clean), false);
  assert.equal(/javascript:/i.test(clean), false);
  assert.equal(/&#x6a;/i.test(clean), false);
  assert.equal(clean.includes('<circle'), true);
  assert.equal(clean.includes('<rect'), true);
});

test('DXF Plan Parser: loads lazily via dynamic import and calibrates $INSUNITS mm -> m', async () => {
  const { parseDxfPlan } = await import('../import/dxfPlanParser');

  const asciiDxf = [
    '0', 'SECTION',
    '2', 'HEADER',
    '9', '$INSUNITS',
    '70', '4',
    '0', 'ENDSEC',
    '0', 'SECTION',
    '2', 'ENTITIES',
    '0', 'LWPOLYLINE',
    '8', 'PLATFORMS',
    '10', '0', '20', '0',
    '10', '4000', '20', '0',
    '10', '4000', '20', '2000',
    '10', '0', '20', '2000',
    '0', 'CIRCLE',
    '8', 'PROPS',
    '10', '2000', '20', '1000',
    '40', '600',
    '0', 'LINE',
    '8', 'MASKING',
    '10', '-3000', '20', '0',
    '11', '-3000', '21', '5000',
    '0', 'ENDSEC',
    '0', 'EOF',
  ].join('\n');

  const result = parseDxfPlan(asciiDxf, 'theatre-plan.dxf', 12);
  assert.equal(result.format, 'dxf');
  assert.equal(result.unitLabel, 'мм');
  assert.equal(result.entities.length, 3);
  assert.ok(result.dataUrl.startsWith('data:image/svg+xml;charset=utf-8,'));

  const poly = result.entities.find((e) => e.layerName === 'PLATFORMS');
  assert.ok(poly);
  assert.equal(poly.width, 4);
  assert.equal(poly.depth, 2);
  assert.equal(poly.isPlatform, true);

  const circle = result.entities.find((e) => e.layerName === 'PROPS');
  assert.ok(circle);
  assert.equal(circle.shape, 'circle');
  assert.equal(circle.width, 1.2);
});
