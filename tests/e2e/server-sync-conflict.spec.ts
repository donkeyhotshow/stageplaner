import { expect, test } from '@playwright/test';
import { VISUAL_AUDIT_FIXTURE_PROJECT as fixture } from '../../src/tests/fixtures/visualAuditFixture';

const remoteProject = {
  ...fixture,
  title: 'Серверна редакція',
  updatedAt: '2026-12-19T10:00:00.000Z',
};

async function prepareConflict(page: Parameters<Parameters<typeof test>[1]>[0]['page']) {
  await page.addInitScript((project) => {
    localStorage.setItem('stagecraft_production_v2', JSON.stringify(project));
    localStorage.setItem('stagecraft_theme', 'light');
    localStorage.removeItem(`stagecraft_dirty_session_${project.id}`);
    localStorage.setItem('stagecraft_workspace_layout_v1', JSON.stringify({
      isInspectorOpen: false,
      inspectorWidth: 340,
      inspectorTab: 'object',
      isMaximizedWorkspace: false,
      isTimelineCollapsed: false,
      workspaceMode: 'stage',
    }));
  }, fixture);

  await page.route(/\/api\/v1\/projects\/[^/]+$/, async (route) => {
    if (route.request().method() === 'GET') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ project: remoteProject }),
      });
      return;
    }
    if (route.request().method() === 'PUT') {
      const updated = {
        ...remoteProject,
        title: 'Локальна редакція',
        updatedAt: '2026-12-20T12:00:00.000Z',
      };
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ project: updated, savedAt: updated.updatedAt }),
      });
      return;
    }
    await route.continue();
  });

  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/');
  await expect(page.locator('[data-stage-touch-surface]')).toBeVisible();
  await page.locator('#header-project-switcher-btn').click();
  await page.getByRole('button', { name: 'Назва' }).click();
  await page.getByRole('textbox', { name: 'Назва вистави' }).fill('Локальна редакція');
  await page.getByRole('button', { name: 'ОК' }).click();
  await expect(page.getByRole('dialog', { name: 'Конфлікт версій проєкту' })).toBeVisible({
    timeout: 8000,
  });
}

test.describe('server sync conflict resolution', () => {
  test('lets the user explicitly load the server version', async ({ page }) => {
    await prepareConflict(page);

    const dialog = page.getByRole('dialog', { name: 'Конфлікт версій проєкту' });
    await expect(dialog.getByText('Серверна редакція')).toBeVisible();
    await expect(dialog.getByText('Локальна редакція')).toBeVisible();
    await dialog.getByRole('button', { name: 'Використати серверну версію' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.locator('#header-project-switcher-btn')).toContainText('Серверна редакція');
  });

  test('overwrites the server only with the displayed revision precondition', async ({ page }) => {
    let receivedIfMatch = '';
    await prepareConflict(page);
    page.on('request', (request) => {
      if (request.method() === 'PUT' && request.url().includes('/api/v1/projects/')) {
        receivedIfMatch = request.headers()['if-match'] || '';
      }
    });

    const dialog = page.getByRole('dialog', { name: 'Конфлікт версій проєкту' });
    await dialog.getByRole('button', { name: 'Замінити сервер локальною' }).click();

    await expect(dialog).toBeHidden({ timeout: 5000 });
    await expect.poll(() => receivedIfMatch).toBe('"2026-12-19T10:00:00.000Z"');
    await expect(page.locator('#app-save-toast')).toContainText('Локальну версію збережено на сервері');
  });
});
