import { expect, test } from '@playwright/test';
import { VISUAL_AUDIT_FIXTURE_PROJECT as project } from '../../src/tests/fixtures/visualAuditFixture';

test.beforeEach(async ({ page }) => {
  await page.addInitScript((fixture) => {
    localStorage.setItem('stagecraft_production_v2', JSON.stringify(fixture));
    localStorage.setItem('stagecraft_theme', 'light');
    localStorage.setItem('stagecraft_workspace_layout_v1', JSON.stringify({
      isInspectorOpen: false, inspectorWidth: 340, inspectorTab: 'object',
      isMaximizedWorkspace: false, isTimelineCollapsed: false, workspaceMode: 'stage',
    }));
  }, project);
  await page.goto('/');
  await expect(page.getByRole('main', { name: 'Полотно сцени' })).toBeVisible();
});

test('desktop switches scenes, opens real documents, and changes the workspace width', async ({ page }, info) => {
  const bar = page.getByTestId('workspace-actions');
  const main = page.getByRole('main', { name: 'Полотно сцени' });
  const sceneSwitch = bar.locator('#topbar-quick-scene-switcher-btn');
  await sceneSwitch.click();
  await page.getByRole('listbox', { name: 'Список картин вистави' }).getByRole('option', { name: project.scenes[1].title }).click();
  await expect(sceneSwitch).toContainText(project.scenes[1].title);

  const inspector = bar.getByRole('button', { name: 'Інспектор об’єктів' });
  const width = (await main.boundingBox())!.width;
  await inspector.click();
  await expect(inspector).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('#desktop-inspector-aside')).toBeVisible();
  expect((await main.boundingBox())!.width).toBeLessThan(width);
  await inspector.click();
  await expect(page.locator('#desktop-inspector-aside')).toBeHidden();
  await bar.getByRole('button', { name: 'Вписати сцену в екран' }).click();

  const docs = bar.getByRole('button', { name: 'Документи вистави' });
  await docs.click();
  const passport = bar.getByRole('button', { name: /^Паспорт сцени/ });
  await expect(passport).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(docs).toBeFocused();
  await docs.click();
  await passport.click();
  await expect(page.locator('#passport-dialog-title')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.locator('#passport-dialog-title')).toBeHidden();
  await page.screenshot({ path: info.outputPath('stage-desktop.png') });
});

for (const width of [320, 390, 820, 834, 1023]) {
  test.describe(`compact workspace at ${width}px`, () => {
    test.use({ viewport: { width, height: width === 820 ? 1024 : 844 }, hasTouch: true, isMobile: true });
    test('keeps the drawing visible and opens the inspector and catalogue from touch controls', async ({ page }, info) => {
      const bar = page.getByTestId('workspace-actions');
      const main = page.getByRole('main', { name: 'Полотно сцени' });
      const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
      expect((await main.boundingBox())!.height).toBeGreaterThan(350);
      expect((await bar.boundingBox())!.width).toBeLessThanOrEqual(viewportWidth);
      await expect(page.getByRole('navigation', { name: 'Інструменти сцени' })).toBeVisible();
      await expect(page.locator('#canvas-mobile-safety-alert')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewportWidth);
      const inspector = bar.getByRole('button', { name: 'Інспектор об’єктів' });
      await expect(inspector).toBeInViewport();
      await inspector.tap();
      const sheet = page.getByRole('dialog', { name: 'Нижня панель: Каталог та Інспектор' });
      await expect(sheet).toBeVisible();
      await expect(inspector).toHaveAttribute('aria-expanded', 'true');
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();

      await bar.getByRole('button', { name: 'Додати об’єкт' }).tap();
      await expect(sheet).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(sheet).toBeHidden();
      await bar.getByRole('button', { name: 'Документи вистави' }).tap();
      const documentMenu = bar.getByRole('group', { name: 'Документи вистави' });
      await expect(documentMenu).toBeVisible();
      const menu = (await documentMenu.boundingBox())!;
      expect(menu.x).toBeGreaterThanOrEqual(0);
      expect(menu.x + menu.width).toBeLessThanOrEqual(viewportWidth + 1);
      await page.screenshot({ path: info.outputPath(`stage-${width}.png`) });
    });
  });
}

test.describe('mobile editor interaction', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 736 } });

  test('expands the catalogue on a narrow phone and returns to the canvas after adding', async ({ page }, info) => {
    await page.getByTestId('workspace-actions').getByRole('button', { name: 'Додати об’єкт' }).tap();
    const sheet = page.getByRole('dialog', { name: 'Нижня панель: Каталог та Інспектор' });
    const panel = sheet.locator(':scope > div').last();
    await expect(sheet).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Пів екрана' })).toHaveAttribute('aria-pressed', 'true');
    const halfHeight = (await panel.boundingBox())!.height;
    await sheet.getByRole('button', { name: 'Повністю' }).tap();
    await expect(sheet.getByRole('button', { name: 'Повністю' })).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await panel.boundingBox())!.height).toBeGreaterThan(halfHeight + 150);
    const canvas = page.locator('[data-stage-touch-surface]');
    const objects = canvas.locator('[data-placement-id]');
    const catalogItem = sheet.getByTestId('scenery-catalog-browser').getByText('Сценічний куб', { exact: true });
    // The opening picture in the audit fixture is already above its weight limit.
    const overloadedCount = await objects.count();
    await catalogItem.tap();
    await expect(page.locator('#app-save-toast')).toContainText('Перевищено ліміт ваги сцени', { timeout: 2500 });
    await expect(sheet).toBeVisible();
    await expect(objects).toHaveCount(overloadedCount);

    await sheet.getByRole('button', { name: 'Закрити' }).tap();
    const bar = page.getByTestId('workspace-actions');
    await bar.locator('#topbar-quick-scene-switcher-btn').tap();
    await page.getByRole('option', { name: project.scenes[2].title }).tap();
    await expect(bar.locator('#topbar-quick-scene-switcher-btn')).toContainText(project.scenes[2].title);
    await expect(canvas.locator('[data-placement-id="fix-tree-1"]')).toHaveCount(0);
    const count = await objects.count();
    await bar.getByRole('button', { name: 'Додати об’єкт' }).tap();
    await catalogItem.tap();
    await expect(page.locator('#app-save-toast')).toContainText('додано', { timeout: 2500 });
    await expect(sheet).toBeHidden();
    await expect(objects).toHaveCount(count + 1);
    await expect(page.locator('#canvas-selection-action-bar')).toContainText('Сценічний куб');
    await page.screenshot({ path: info.outputPath('phone-320-selected.png') });
  });

  test('touch can move a prop, pan over it without moving it again, and zoom at the pinch midpoint', async ({ page, context }, info) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const client = await context.newCDPSession(page);
    const prop = page.locator('[data-placement-id="fix-tree-1"]').first();
    const canvas = page.locator('[data-stage-touch-surface]');
    const objectLocal = () => prop.getAttribute('transform');
    const position = () => prop.evaluate((node) => {
      const m = (node as unknown as SVGGraphicsElement).getScreenCTM()!;
      return { x: m.e, y: m.f };
    });
    const t = (x: number, y: number, id: number) => ({ x, y, id });
    const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: {x: number; y: number; id: number}[]) =>
      client.send('Input.dispatchTouchEvent', { type, touchPoints: points });
    const swipe = async (from: { x: number; y: number }, dx: number) => {
      await touch('touchStart', [t(from.x, from.y, 1)]);
      for (const f of [0.35, 0.7, 1]) {
        await touch('touchMove', [t(from.x + dx * f, from.y, 1)]);
      }
      await touch('touchEnd', []);
    };

    await expect(prop).toBeVisible();
    const oldTransform = await objectLocal();
    const from = await position();
    await swipe(from, -42);
    await expect.poll(objectLocal).not.toBe(oldTransform);

    const hand = page.getByRole('button', { name: 'Рука: переміщення плану' });
    await hand.tap();
    await expect(hand).toHaveAttribute('aria-pressed', 'true');
    const movedTransform = await objectLocal();
    const afterDrag = await position();
    await swipe(afterDrag, 34);
    expect(await objectLocal()).toBe(movedTransform);
    await expect.poll(async () => (await position()).x).toBeGreaterThan(afterDrag.x + 27);

    const before = await position();
    const zoom = page.locator('#canvas-btn-zoom-reset');
    const priorZoom = parseInt((await zoom.textContent())!, 10);
    const bounds = (await canvas.boundingBox())!;
    expect(before.x).toBeGreaterThan(bounds.x + 50);
    expect(before.x).toBeLessThan(bounds.x + bounds.width - 50);
    await touch('touchStart', [t(before.x - 19, before.y, 1), t(before.x + 19, before.y, 2)]);
    await touch('touchMove', [t(before.x - 44, before.y, 1), t(before.x + 44, before.y, 2)]);
    await touch('touchEnd', []);
    await expect.poll(async () => parseInt((await zoom.textContent())!, 10)).toBeGreaterThan(priorZoom);
    const after = await position();
    expect(Math.abs(after.x - before.x)).toBeLessThan(5);
    expect(Math.abs(after.y - before.y)).toBeLessThan(5);
    expect(await objectLocal()).not.toBeNull();
    await page.screenshot({ path: info.outputPath('phone-390-stage.png') });
  });
});


test.describe('iPad orientation breakpoint', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 834, height: 1194 } });

  test('uses compact touch controls in portrait and desktop controls in landscape', async ({ page }) => {
    const dock = page.getByRole('navigation', { name: 'Інструменти сцени' });
    const safety = page.locator('#canvas-mobile-safety-alert');

    await expect(dock).toBeVisible();
    await expect(safety).toBeVisible();

    await page.setViewportSize({ width: 1180, height: 820 });
    await expect(dock).toBeHidden();
    await expect(safety).toBeHidden();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(1180);
  });
});
