import { test, expect } from '@playwright/test';
import { VISUAL_AUDIT_FIXTURE_PROJECT } from '../../src/tests/fixtures/visualAuditFixture';
test('schedule -> start shift flow', async ({ page }) => {
  await page.addInitScript((p) => { localStorage.setItem('stagecraft_production_v2', JSON.stringify(p)); }, VISUAL_AUDIT_FIXTURE_PROJECT);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('/');
  await page.waitForSelector('#app-shell-header');
  await page.locator('#header-btn-more-menu').click();
  await page.locator('#header-more-menu-popover button', { hasText: 'Перестановки сцен' }).first().click();
  await page.getByRole('button', { name: 'Весь графік' }).click();
  await page.getByRole('button', { name: 'Монтаж', exact: true }).nth(1).click();
  await expect(page.getByText('Покроковий чек-лист перестановки сцени')).toBeVisible();
});
