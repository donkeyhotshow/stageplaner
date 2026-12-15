import fs from 'node:fs';
import path from 'node:path';
import { test, expect, Page } from '@playwright/test';
import { VISUAL_AUDIT_FIXTURE_PROJECT } from '../../src/tests/fixtures/visualAuditFixture';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'screenshots/before');

const VIEWPORTS = [
  { name: '1920x1080', width: 1920, height: 1080, isDesktop: true },
  { name: '1366x768', width: 1366, height: 768, isDesktop: true },
  { name: '1280x720', width: 1280, height: 720, isDesktop: true },
  { name: '1024x768', width: 1024, height: 768, isDesktop: true },
  { name: '768x1024', width: 768, height: 1024, isDesktop: false },
  { name: '390x844', width: 390, height: 844, isDesktop: false },
] as const;

async function seedWorkspace(
  page: Page,
  options: {
    theme?: 'light' | 'dark';
    isInspectorOpen?: boolean;
    dirtyRecovery?: boolean;
  } = {}
) {
  const { theme = 'light', isInspectorOpen = false, dirtyRecovery = false } = options;

  await page.addInitScript(
    ({ project, themeVal, inspectorOpen, injectDirty }) => {
      localStorage.setItem('stagecraft_production_v2', JSON.stringify(project));
      localStorage.setItem('stagecraft_theme', themeVal);
      localStorage.setItem('stagecraft_user_profile', 'technician');
      localStorage.setItem(
        'stagecraft_workspace_layout_v1',
        JSON.stringify({
          isInspectorOpen: inspectorOpen,
          inspectorWidth: 340,
          inspectorTab: 'object',
          isMaximizedWorkspace: false,
          isTimelineCollapsed: false,
          workspaceMode: 'stage',
        })
      );
      if (injectDirty) {
        localStorage.removeItem(`stagecraft_clean_at_${project.id}`);
        localStorage.setItem(
          `stagecraft_dirty_session_${project.id}`,
          JSON.stringify({
            projectId: project.id,
            isDirty: true,
            lastSavedAt: Date.now(),
            snapshotReason: 'interval-90s',
            sceneId: project.scenes[0].id,
            project,
          })
        );
      } else {
        localStorage.removeItem(`stagecraft_dirty_session_${project.id}`);
      }
    },
    {
      project: VISUAL_AUDIT_FIXTURE_PROJECT,
      themeVal: theme,
      inspectorOpen: isInspectorOpen,
      injectDirty: dirtyRecovery,
    }
  );
}

async function stabilizeUi(page: Page) {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-duration: 0s !important;
        animation-delay: 0s !important;
        transition-duration: 0s !important;
        transition-delay: 0s !important;
        scroll-behavior: auto !important;
      }
    `,
  });
  await page.waitForTimeout(200);
}

async function capture(page: Page, filename: string) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  await page.screenshot({
    path: path.join(SCREENSHOT_DIR, filename),
    fullPage: false,
    animations: 'disabled',
  });
}

test.describe('Phase 0 Visual Baseline Capture', () => {
  for (const vp of VIEWPORTS) {
    test(`Capture core states at ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await seedWorkspace(page, { theme: 'light', isInspectorOpen: false });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#app-shell-header');
      await stabilizeUi(page);

      // Ensure Scene 01 (contains collision & overload) is active
      const scene01Btn = page.locator('#landscape-timeline button', { hasText: '01' }).first();
      if (await scene01Btn.isVisible().catch(() => false)) {
        await scene01Btn.click();
        await page.waitForTimeout(150);
      }

      // 1. Main editor without selection (Light theme) + Timeline + SafetyAlertsBanner
      await page.keyboard.press('Escape');
      await page.waitForTimeout(120);
      await capture(page, `${vp.name}__01_main_light.png`);

      if (vp.isDesktop) {
        // 4. Open Inspector + 8. SafetyAlertsBanner + 9. Timeline
        const inspectorToggle = page.locator('#statusbar-btn-toggle-inspector');
        if (await inspectorToggle.isVisible().catch(() => false)) {
          await inspectorToggle.click();
          await page.waitForTimeout(150);
        }
        await capture(page, `${vp.name}__04_inspector_open.png`);

        // 2. Single selected object via Layers tab
        const layersTab = page.locator('#inspector-tab-layers');
        if (await layersTab.isVisible().catch(() => false)) {
          await layersTab.click();
          await page.waitForTimeout(150);
          const itemRow = page.locator('#property-inspector-aside button', { hasText: 'Стіл (Колізія)' }).first();
          if (await itemRow.isVisible().catch(() => false)) {
            await itemRow.click();
            await page.waitForTimeout(150);
          }
          await page.locator('#inspector-tab-object').click();
          await page.waitForTimeout(150);
        }
        await capture(page, `${vp.name}__02_single_selection.png`);

        // 3. Multiple selection (Ctrl+A)
        await page.keyboard.press('Control+a');
        await page.waitForTimeout(150);
        await capture(page, `${vp.name}__03_multi_selection.png`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(100);

        // 5 & 6. QuickAddPopover + Inspector open simultaneously
        await page.locator('#left-toolbar-btn-add').click();
        await page.waitForTimeout(150);
        await capture(page, `${vp.name}__05_quick_add_and_panels.png`);
        await page.locator('button[aria-label="Закрити панель додавання"]').click();
        await page.waitForTimeout(120);

        // 7. Lighting zones & View submenu
        await page.locator('#left-toolbar-btn-view').click();
        await page.waitForTimeout(150);
        await capture(page, `${vp.name}__07_lighting_and_view_menu.png`);
        // Close View submenu explicitly via toggle button (Escape does not dismiss LeftToolbar popover)
        await page.locator('#left-toolbar-btn-view').click({ force: true });
        await page.waitForTimeout(120);

        // 10. Focus Mode
        await page.locator('#left-toolbar-btn-maximize').click();
        await page.waitForTimeout(150);
        await capture(page, `${vp.name}__10_focus_mode.png`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(120);
      } else {
        // Mobile / Portrait Tablet HUD: QuickAdd / Bottom Sheet
        const mobileAddBtn = page.locator('#stage-canvas-hud-toolbar button[title*="Додати" i], #stage-canvas-hud-toolbar button').first();
        if (await mobileAddBtn.isVisible().catch(() => false)) {
          await mobileAddBtn.click();
          await page.waitForTimeout(150);
          await capture(page, `${vp.name}__05_mobile_hud_sheet.png`);
          await page.keyboard.press('Escape');
        }
      }

      // 11. Global Menu
      await page.locator('#header-btn-more-menu').click();
      await page.waitForTimeout(150);
      await capture(page, `${vp.name}__11_global_menu.png`);
      await page.locator('#header-btn-more-menu').click({ force: true });
      await page.waitForTimeout(100);

      // 12. Dark Theme baseline
      await seedWorkspace(page, { theme: 'dark', isInspectorOpen: vp.isDesktop });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#app-shell-header');
      await stabilizeUi(page);
      await capture(page, `${vp.name}__12_main_dark.png`);
    });
  }

  test('Capture all 7 dark-hardcoded modals on Light Studio theme (1366x768)', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await seedWorkspace(page, { theme: 'light', isInspectorOpen: false, dirtyRecovery: false });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app-shell-header');
    await stabilizeUi(page);

    const openMenuAndCapture = async (textPattern: string, outFile: string) => {
      await page.locator('#header-btn-more-menu').click();
      await page.waitForTimeout(100);
      await page.locator('#header-more-menu-popover button', { hasText: textPattern }).first().click();
      await page.waitForTimeout(200);
      await capture(page, outFile);
      const closeBtn = page.locator('button[aria-label*="Закрити" i], button:has-text("Закрити")').first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click();
      } else {
        await page.keyboard.press('Escape');
      }
      await page.waitForTimeout(120);
    };

    await openMenuAndCapture('ШІ Генератор', 'modal__01_ai_scenery_light_theme.png');
    await openMenuAndCapture('Графік перемін', 'modal__02_changeover_schedule_light_theme.png');
    await openMenuAndCapture('Швидка перестановка', 'modal__03_quick_shift_light_theme.png');
    await openMenuAndCapture('Паспорт сцени', 'modal__04_scene_passport_light_theme.png');
    await openMenuAndCapture('Партитура та райдер', 'modal__05_technical_rider_light_theme.png');

    // KeyboardShortcutsModal via LeftToolbar Help button
    await page.locator('#left-toolbar-btn-shortcuts').click();
    await page.waitForTimeout(200);
    await capture(page, 'modal__06_keyboard_shortcuts_light_theme.png');
    await page.keyboard.press('Escape');

    await openMenuAndCapture('Планшет і безпека', 'modal__07_stage_resize_light_theme.png');

    // RecoveryPromptModal check (documented Phase 0 finding: App.tsx mount flush may clear dirty session)
    const recoveryContext = await page.context().browser()!.newContext({
      viewport: { width: 1366, height: 768 },
      reducedMotion: 'reduce',
    });
    const recoveryPage = await recoveryContext.newPage();
    await seedWorkspace(recoveryPage, { theme: 'light', isInspectorOpen: false, dirtyRecovery: true });
    await recoveryPage.goto('/', { waitUntil: 'domcontentloaded' });
    await recoveryPage.waitForSelector('#app-shell-header');
    await stabilizeUi(recoveryPage);
    const recoveryModalVisible = await recoveryPage
      .locator('text=Виявлено незавершений сеанс роботи')
      .isVisible()
      .catch(() => false);
    if (recoveryModalVisible) {
      await capture(recoveryPage, 'modal__08_recovery_prompt_light_theme.png');
    }
    await recoveryContext.close();
  });
});
