import { expect, test } from '@playwright/test';
import { VISUAL_AUDIT_FIXTURE_PROJECT as project } from '../../src/tests/fixtures/visualAuditFixture';

test.beforeEach(async ({ page }) => {
  await page.addInitScript((fixture) => {
    localStorage.setItem('stagecraft_production_v2', JSON.stringify(fixture));
    localStorage.setItem('stagecraft_theme', 'light');
    localStorage.setItem('stagecraft_workspace_layout_v1', JSON.stringify({
      isInspectorOpen: false,
      inspectorWidth: 340,
      inspectorTab: 'object',
      isMaximizedWorkspace: false,
      isTimelineCollapsed: false,
      workspaceMode: 'stage',
    }));
  }, project);
  await page.goto('/');
  await expect(page.locator('[data-stage-touch-surface]')).toBeVisible();
});

test.describe('responsive touch workspace', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('uses compact controls on phones and iPad portrait, desktop controls in landscape', async ({ page }) => {
    const main = page.locator('[data-stage-touch-surface]');
    const dock = page.getByRole('navigation', { name: 'Інструменти сцени' });
    const safety = page.locator('#canvas-mobile-safety-alert');
    const zoom = page.locator('#canvas-top-zoom-pill');
    const legacyDock = page.locator('#stage-canvas-hud-toolbar');

    for (const viewport of [
      { width: 320, height: 736 },
      { width: 390, height: 844 },
      { width: 820, height: 1180 },
      { width: 834, height: 1194 },
      { width: 1023, height: 768 },
    ]) {
      await page.setViewportSize(viewport);
      await expect(dock).toBeVisible();
      await expect(safety).toBeVisible();
      if (viewport.width >= 768) await expect(zoom).toBeVisible();
      else await expect(zoom).toBeHidden();
      await expect(legacyDock).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      expect((await main.boundingBox())!.height).toBeGreaterThan(350);
    }

    await page.setViewportSize({ width: 1180, height: 820 });
    await expect(dock).toBeHidden();
    await expect(safety).toBeHidden();
    await expect(zoom).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1180);
  });

  test('opens the catalog and expands the safety details from touch controls', async ({ page }) => {
    const dock = page.getByRole('navigation', { name: 'Інструменти сцени' });
    const sheet = page.getByRole('dialog', { name: 'Нижня панель: Каталог та Інспектор' });

    await dock.getByRole('button', { name: 'Додати', exact: true }).tap();
    await expect(sheet).toBeVisible();
    await expect(sheet.getByTestId('scenery-catalog-browser')).toBeVisible();
    await sheet.getByRole('button', { name: 'Закрити' }).tap();
    await expect(sheet).toBeHidden();

    await page.locator('#canvas-mobile-safety-alert').tap();
    const safetyDetails = page.locator('section[aria-label="Стан безпеки сцени"]');
    await expect(safetyDetails).toBeVisible();
    await safetyDetails.getByRole('button', { name: 'Закрити повідомлення безпеки' }).tap();
    await expect(safetyDetails).toBeHidden();
  });

  test('shows object actions and opens the inspector for a selected prop', async ({ page }) => {
    const prop = page.locator('[data-placement-id="fix-tree-1"]').first();
    await expect(prop).toBeVisible();
    await prop.tap();

    const objectHud = page.locator('section[aria-label="Дії з вибраним об’єктом"]');
    await expect(objectHud).toBeVisible();
    await objectHud.getByRole('button', { name: 'Відкрити інспектор об’єкта' }).tap();

    await expect(page.getByRole('dialog', { name: 'Нижня панель: Каталог та Інспектор' })).toBeVisible();
  });

  test('touch can move a prop, pan the canvas without moving it again, and zoom at the pinch midpoint', async ({ page, context }) => {
    const client = await context.newCDPSession(page);
    const prop = page.locator('[data-placement-id="fix-tree-1"]').first();
    const canvas = page.locator('[data-stage-touch-surface]');
    const objectLocal = () => prop.getAttribute('transform');
    const position = () => prop.evaluate((node) => {
      const matrix = (node as unknown as SVGGraphicsElement).getScreenCTM()!;
      return { x: matrix.e, y: matrix.f };
    });
    const touch = (
      type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel',
      points: { x: number; y: number; id: number }[],
    ) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const point = (x: number, y: number, id: number) => ({ x, y, id });
    const swipe = async (from: { x: number; y: number }, dx: number) => {
      await touch('touchStart', [point(from.x, from.y, 1)]);
      for (const fraction of [0.35, 0.7, 1]) {
        await touch('touchMove', [point(from.x + dx * fraction, from.y, 1)]);
      }
      await touch('touchEnd', []);
    };

    await expect(prop).toBeVisible();
    const initialTransform = await objectLocal();
    const initialPosition = await position();
    await swipe(initialPosition, -42);
    await expect.poll(objectLocal).not.toBe(initialTransform);

    const dock = page.getByRole('navigation', { name: 'Інструменти сцени' });
    await dock.getByRole('button', { name: 'Ще', exact: true }).tap();
    await page.getByLabel('Додаткові інструменти').getByRole('button', { name: 'Рука', exact: true }).tap();
    // the first dock slot now shows the active tool
    const hand = dock.getByRole('button', { name: 'Рука', exact: true });
    await expect(hand).toHaveAttribute('aria-pressed', 'true');

    const movedTransform = await objectLocal();
    const afterDrag = await position();
    await swipe(afterDrag, 34);
    expect(await objectLocal()).toBe(movedTransform);
    await expect.poll(async () => (await position()).x).toBeGreaterThan(afterDrag.x + 27);

    const beforePinch = await position();
    const zoom = page.locator('#canvas-btn-zoom-reset');
    const previousZoom = Number.parseInt((await zoom.textContent())!, 10);
    const bounds = (await canvas.boundingBox())!;
    expect(beforePinch.x).toBeGreaterThan(bounds.x + 50);
    expect(beforePinch.x).toBeLessThan(bounds.x + bounds.width - 50);

    await touch('touchStart', [
      point(beforePinch.x - 19, beforePinch.y, 1),
      point(beforePinch.x + 19, beforePinch.y, 2),
    ]);
    await touch('touchMove', [
      point(beforePinch.x - 44, beforePinch.y, 1),
      point(beforePinch.x + 44, beforePinch.y, 2),
    ]);
    await touch('touchEnd', []);

    await expect.poll(async () => Number.parseInt((await zoom.textContent())!, 10)).toBeGreaterThan(previousZoom);
    const afterPinch = await position();
    expect(Math.abs(afterPinch.x - beforePinch.x)).toBeLessThan(5);
    expect(Math.abs(afterPinch.y - beforePinch.y)).toBeLessThan(5);
    await client.detach();
  });
});
