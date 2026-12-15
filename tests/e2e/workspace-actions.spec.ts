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

for (const width of [320, 390, 820]) {
  test.describe(`compact workspace at ${width}px`, () => {
    test.use({ viewport: { width, height: width === 820 ? 1024 : 844 }, hasTouch: true, isMobile: true });
    test('keeps the drawing visible and opens the inspector and catalogue from touch controls', async ({ page }, info) => {
      const bar = page.getByTestId('workspace-actions');
      const main = page.getByRole('main', { name: 'Полотно сцени' });
      const viewportWidth = await page.evaluate(() => document.documentElement.clientWidth);
      expect((await main.boundingBox())!.height).toBeGreaterThan(350);
      expect((await bar.boundingBox())!.width).toBeLessThanOrEqual(viewportWidth);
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
