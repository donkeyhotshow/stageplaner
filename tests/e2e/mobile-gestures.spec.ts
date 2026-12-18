import { expect, test } from '@playwright/test';
import { VISUAL_AUDIT_FIXTURE_PROJECT as project } from '../../src/tests/fixtures/visualAuditFixture';

const SHOTS = 'screenshots/after';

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

test.describe('iPhone gestures and touch targets', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  const touch = (
    client: import('@playwright/test').CDPSession,
    type: 'touchStart' | 'touchMove' | 'touchEnd',
    points: { x: number; y: number; id: number }[],
  ) => client.send('Input.dispatchTouchEvent', { type, touchPoints: points });

  test('catalog card can be held and dragged onto the stage (touch drag and drop)', async ({ page, context }) => {
    // The audit fixture is deliberately overloaded (895/650 kg) and the safety guard rightly blocks
    // new props, so lift the weight limit for this test to verify the drop itself.
    await page.addInitScript(() => {
      // registered after the fixture init script, so it patches the fixture on every load
      const data = JSON.parse(localStorage.getItem('stagecraft_production_v2')!);
      data.dimensions.maxTotalWeightKg = 100000;
      data.dimensions.maxHeightZ = 100;
      localStorage.setItem('stagecraft_production_v2', JSON.stringify(data));
    });
    await page.reload();
    await expect(page.locator('[data-stage-touch-surface]')).toBeVisible();

    const client = await context.newCDPSession(page);
    await page
      .getByRole('navigation', { name: 'Інструменти сцени' })
      .getByRole('button', { name: 'Додати', exact: true })
      .tap();
    const sheet = page.getByRole('dialog', { name: 'Нижня панель: Каталог та Інспектор' });
    const browser = sheet.getByTestId('scenery-catalog-browser');
    await expect(browser).toBeVisible();

    const before = await page.locator('[data-placement-id]').count();
    const card = browser.locator('[data-drag-label]').first();
    await expect(card).toBeVisible();
    const box = (await card.boundingBox())!;
    const from = { x: box.x + box.width / 2, y: box.y + box.height / 2, id: 1 };

    await touch(client, 'touchStart', [from]);
    await page.waitForTimeout(400); // hold
    await expect(page.locator('body.sc-catalog-dragging')).toHaveCount(1);
    await touch(client, 'touchMove', [{ x: from.x, y: 400, id: 1 }]);
    await touch(client, 'touchMove', [{ x: 195, y: 405, id: 1 }]);
    await page.screenshot({ path: `${SHOTS}/mobile-fix__01_catalog_touch_drag.png` });
    await touch(client, 'touchEnd', []);

    await expect.poll(() => page.locator('[data-placement-id]').count()).toBe(before + 1);
    await expect(page.locator('body.sc-catalog-dragging')).toHaveCount(0);
  });

  test('quick swipe over the catalog scrolls the list and does not start a drag', async ({ page, context }) => {
    const client = await context.newCDPSession(page);
    await page
      .getByRole('navigation', { name: 'Інструменти сцени' })
      .getByRole('button', { name: 'Додати', exact: true })
      .tap();
    const browser = page
      .getByRole('dialog', { name: 'Нижня панель: Каталог та Інспектор' })
      .getByTestId('scenery-catalog-browser');
    const before = await page.locator('[data-placement-id]').count();
    const box = (await browser.locator('[data-drag-label]').first().boundingBox())!;
    const x = box.x + box.width / 2;
    await touch(client, 'touchStart', [{ x, y: box.y + 20, id: 1 }]);
    await touch(client, 'touchMove', [{ x, y: box.y - 40, id: 1 }]);
    await touch(client, 'touchEnd', []);
    await expect(page.locator('body.sc-catalog-dragging')).toHaveCount(0);
    expect(await page.locator('[data-placement-id]').count()).toBe(before);
  });

  test('double tap zooms into the tapped area and a long press on empty stage does not open the catalog', async ({ page }) => {
    const zoom = page.locator('#canvas-btn-zoom-reset');
    const readZoom = async () => Number.parseInt((await zoom.textContent())!, 10);
    const canvas = (await page.locator('[data-stage-touch-surface]').boundingBox())!;
    const x = canvas.x + canvas.width * 0.5;
    const y = canvas.y + canvas.height * 0.8; // empty area below the audience

    const initial = await readZoom();
    await page.touchscreen.tap(x, y);
    await page.waitForTimeout(80);
    await page.touchscreen.tap(x, y);
    await expect.poll(readZoom).toBeGreaterThan(initial * 1.5);
    await page.screenshot({ path: `${SHOTS}/mobile-fix__02_double_tap_zoom.png` });

    // press and hold ~0.8s on empty space: the catalog must stay closed
    const client = await page.context().newCDPSession(page);
    await touch(client, 'touchStart', [{ x, y: canvas.y + 60, id: 1 }]);
    await page.waitForTimeout(800);
    await touch(client, 'touchEnd', []);
    await expect(page.getByRole('dialog', { name: 'Нижня панель: Каталог та Інспектор' })).toBeHidden();
  });

  test('object HUD fits without horizontal scroll and every control is at least 44x44', async ({ page }) => {
    await page.locator('[data-placement-id="fix-tree-1"]').first().tap();
    const hud = page.locator('section[aria-label="Дії з вибраним об’єктом"]');
    await expect(hud).toBeVisible();
    const overflow = await hud.evaluate((el) => el.scrollWidth - el.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
    for (const button of await hud.getByRole('button').all()) {
      const b = (await button.boundingBox())!;
      expect(b.width).toBeGreaterThanOrEqual(43.5);
      expect(b.height).toBeGreaterThanOrEqual(43.5);
    }
    await page.screenshot({ path: `${SHOTS}/mobile-fix__03_object_hud.png` });
  });

  test('main mobile chrome controls meet the 44px touch target', async ({ page }) => {
    const dock = page.getByRole('navigation', { name: 'Інструменти сцени' });
    for (const button of await dock.getByRole('button').all()) {
      const b = (await button.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(43.5);
      expect(b.width).toBeGreaterThanOrEqual(43.5);
    }
    const safety = (await page.locator('#canvas-mobile-safety-alert').boundingBox())!;
    expect(safety.height).toBeGreaterThanOrEqual(43.5);
    await page.screenshot({ path: `${SHOTS}/mobile-fix__04_main.png` });
  });
});

test.describe('header and menu on phone / iPad portrait', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } });

  test('save status is reachable from the menu on phones and menu items are 44px tall', async ({ page }) => {
    await page.getByRole('button', { name: 'Меню', exact: true }).tap();
    const menu = page.locator('#header-more-menu-popover');
    await expect(menu).toBeVisible();
    await expect(menu.locator('#menu-sync-status')).toBeVisible();
    for (const item of await menu.getByRole('menuitem').all()) {
      if (!(await item.isVisible())) continue;
      const b = (await item.boundingBox())!;
      expect(b.height).toBeGreaterThanOrEqual(43.5);
    }
    const box = (await menu.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);
    await page.screenshot({ path: `${SHOTS}/mobile-fix__05_menu_sections.png` });
  });

  test('iPad portrait sheet is a side panel and leaves the stage visible', async ({ page }) => {
    await page.setViewportSize({ width: 820, height: 1180 });
    await page
      .getByRole('navigation', { name: 'Інструменти сцени' })
      .getByRole('button', { name: 'Додати', exact: true })
      .tap();
    const sheet = page.getByRole('dialog', { name: 'Нижня панель: Каталог та Інспектор' });
    await expect(sheet).toBeVisible();
    const box = (await sheet.locator('.sc-portrait-sheet').boundingBox())!;
    expect(box.width).toBeLessThanOrEqual(445);
    expect(box.x).toBeGreaterThan(300);
    await page.screenshot({ path: `${SHOTS}/mobile-fix__06_ipad_side_panel.png` });
  });
});
