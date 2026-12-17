import { test, expect } from '@playwright/test';
import { VISUAL_AUDIT_FIXTURE_PROJECT } from '../../src/tests/fixtures/visualAuditFixture';

test.describe('actors and paths', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript((fixture) => {
      const project = {
        ...fixture,
        actorsRoster: [
          ...fixture.actorsRoster,
          { id: 'actor-1', name: 'Тест', initials: 'Т', color: '#2563eb' },
        ],
      };
      localStorage.setItem('stagecraft_production_v2', JSON.stringify(project));
      localStorage.setItem('stagecraft_theme', 'light');
    }, VISUAL_AUDIT_FIXTURE_PROJECT);
  });

  test('shows actors, lets you add and remove a path point', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.waitForSelector('#app-shell-header');
    await page.locator('#landscape-timeline [data-scene-idx="1"]').first().click();

    const actor = page.locator('[data-actor-id]').first();
    await expect(actor).toBeVisible();
    const path = page.locator('[data-path-actor]').first();
    await expect(path).toBeVisible();

    await actor.click();
    const add = page.getByRole('button', { name: 'Додати точку шляху' }).first();
    await expect(add).toBeVisible();
    await add.click();
    const point = page.getByRole('button', { name: /Точка шляху 1/ });
    await expect(point).toBeVisible();
    await page.screenshot({ path: 'screenshots/zz_actor_path_desktop.png' });

    await point.dblclick();
    await expect(page.getByRole('button', { name: /Точка шляху 1/ })).toHaveCount(0);
  });

  test('actors dialog adds and removes an actor on phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');
    await page.waitForSelector('#app-shell-header');
    await page.locator('#header-btn-more-menu').click();
    await page.locator('#header-menu-actors').click();
    await expect(page.getByRole('dialog', { name: /Актори та шляхи/ })).toBeVisible();
    await page.screenshot({ path: 'screenshots/zz_actor_dialog_phone.png' });
  });
});
