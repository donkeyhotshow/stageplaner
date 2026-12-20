import fs from 'node:fs';
import path from 'node:path';
import { test, expect, Page } from '@playwright/test';
import { VISUAL_AUDIT_FIXTURE_PROJECT } from '../../src/tests/fixtures/visualAuditFixture';

const SCREENSHOT_DIR = path.resolve(process.cwd(), 'screenshots/after');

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
    dirtyTitleOverride?: string;
  } = {}
) {
  const { theme = 'light', isInspectorOpen = false, dirtyRecovery = false, dirtyTitleOverride } = options;

  await page.addInitScript(
    ({ project, themeVal, inspectorOpen, injectDirty, titleOverride }) => {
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
        const dirtyProject = titleOverride
          ? {
              ...project,
              scenes: project.scenes.map((sc: any, idx: number) =>
                idx === 0 ? { ...sc, title: titleOverride } : sc
              ),
            }
          : project;
        localStorage.removeItem(`stagecraft_clean_at_${project.id}`);
        localStorage.setItem(
          `stagecraft_dirty_session_${project.id}`,
          JSON.stringify({
            projectId: project.id,
            isDirty: true,
            lastSavedAt: Date.now(),
            snapshotReason: 'interval-90s',
            sceneId: project.scenes[0].id,
            project: dirtyProject,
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
      titleOverride: dirtyTitleOverride,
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

test.describe('Stage 9 Visual & Functional Audit (After)', () => {
  for (const vp of VIEWPORTS) {
    test(`Capture & verify core states at ${vp.name}`, async ({ page }) => {
      const requestedAssets: string[] = [];
      page.on('request', (req) => {
        requestedAssets.push(req.url());
      });

      await page.setViewportSize({ width: vp.width, height: vp.height });
      await seedWorkspace(page, { theme: 'light', isInspectorOpen: false });
      await page.goto('/', { waitUntil: 'networkidle' });
      await page.waitForSelector('#app-shell-header');
      await stabilizeUi(page);

      // Stage 8 assertion: heavy PDF / DXF / lazy modals must NOT load on initial boot
      if (vp.name === '1366x768') {
        const forbiddenInitialChunks = requestedAssets.filter((url) =>
          /pdf-|pdf\.worker|pdfPlanRenderer|dxfPlanParser|ImportPlanWizardModal|TechnicalRiderModal|ScenePassportModal|ProductionWizardModal|AiSceneryPromptModal|ChangeoverScheduleModal|QuickShiftModal|StageResizeModal|KeyboardShortcutsModal|CommandPalette/i.test(
            url
          )
        );
        expect(forbiddenInitialChunks).toEqual([]);
      }

      // Verify Scene 01 is active (contains overload & collision)
      const scene01Btn = page.locator('#landscape-timeline button', { hasText: '01' }).first();
      if (await scene01Btn.isVisible().catch(() => false)) {
        await scene01Btn.click();
        await page.waitForTimeout(150);
      }

      // 1. Main editor without selection (Light theme)
      await page.keyboard.press('Escape');
      await page.waitForTimeout(120);
      await capture(page, `${vp.name}__01_main_light.png`);

      if (vp.isDesktop) {
        // 4. Open Inspector
        const inspectorToggle = page.locator('#statusbar-btn-toggle-inspector');
        await expect(inspectorToggle).toBeVisible();
        await inspectorToggle.click();
        await page.waitForTimeout(150);
        await capture(page, `${vp.name}__04_inspector_open.png`);

        // 2. Single selected object via Layers tab
        const layersTab = page.locator('#inspector-tab-layers');
        await layersTab.click();
        await page.waitForTimeout(150);
        const itemRow = page.locator('#property-inspector-aside button', { hasText: 'Стіл (Колізія)' }).first();
        if (await itemRow.isVisible().catch(() => false)) {
          await itemRow.click();
          await page.waitForTimeout(150);
        }
        await page.locator('#inspector-tab-object').click();
        await page.waitForTimeout(150);
        await capture(page, `${vp.name}__02_single_selection.png`);

        // 3. Multiple selection (Ctrl+A)
        await page.keyboard.press('Control+a');
        await page.waitForTimeout(150);
        await capture(page, `${vp.name}__03_multi_selection.png`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(100);

        // 5 & 6. QuickAddPopover & Inspector interaction (on 1024px mutual collapse; on >= 1200px co-open)
        await page.locator('#left-toolbar-btn-add').click();
        await page.locator('#quick-add-popover').waitFor({ state: 'visible', timeout: 5000 });
        await page.waitForTimeout(120);
        await capture(page, `${vp.name}__05_quick_add_and_panels.png`);

        if (vp.width < 1200) {
          // Stage 6 check: on 1024x768 opening QuickAdd automatically collapses inspector
          await expect(page.locator('#desktop-inspector-aside')).toBeHidden();
          await expect(page.locator('button[aria-label="Закрити панель додавання"]')).toBeVisible();
          // Re-opening inspector automatically closes QuickAddPopover
          await inspectorToggle.click();
          await page.waitForTimeout(150);
          await expect(page.locator('#desktop-inspector-aside')).toBeVisible();
          await expect(page.locator('button[aria-label="Закрити панель додавання"]')).toBeHidden();
        } else {
          await page.locator('button[aria-label="Закрити панель додавання"]').click();
          await page.waitForTimeout(120);
        }

        // 7. Lighting zones & View submenu + Escape dismiss check
        await page.locator('#left-toolbar-btn-view').click();
        await page.waitForTimeout(150);
        await capture(page, `${vp.name}__07_lighting_and_view_menu.png`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(120);
        // Verify Escape closed the View popover
        await expect(page.locator('text=Технічні накладення')).toBeHidden();

        // 10. Focus Mode
        await page.locator('#left-toolbar-btn-maximize').click();
        await page.waitForTimeout(150);
        await capture(page, `${vp.name}__10_focus_mode.png`);
        await page.keyboard.press('Escape');
        await page.waitForTimeout(120);
      } else {
        // Mobile / Portrait Tablet HUD: QuickAdd / Bottom Sheet + safety alert check
        if (vp.width < 768) {
          // Verify no header overlap between ProjectSwitcher and mode tabs on 390x844
          const switcherBox = await page.locator('#header-project-switcher-btn').boundingBox();
          const modeStageBox = await page.locator('#header-mode-stage').boundingBox();
          expect(switcherBox).not.toBeNull();
          expect(modeStageBox).not.toBeNull();
          expect(switcherBox!.x + switcherBox!.width).toBeLessThanOrEqual(modeStageBox!.x + 1);

          // Stage 5 mobile critical safety indicator check
          const mobileSafetyBtn = page.locator('#canvas-mobile-safety-alert');
          await expect(mobileSafetyBtn).toBeVisible();
          await mobileSafetyBtn.click();
          await page.waitForTimeout(150);
          await expect(page.locator('#canvas-mobile-safety-popover')).toBeVisible();
          await capture(page, `${vp.name}__06_mobile_safety_popover.png`);
          await page.locator('#canvas-mobile-safety-popover button[aria-label="Закрити повідомлення безпеки"]').click();
          await expect(page.locator('#canvas-mobile-safety-popover')).toBeHidden();
          await page.waitForTimeout(100);

          // Check action feedback toast ('3' toggles grid) sits cleanly below top HUD strip (< 180px)
          await page.keyboard.press('3');
          await page.locator('#app-save-toast').waitFor({ state: 'visible', timeout: 3000 });
          const toastBox = await page.locator('#app-save-toast').boundingBox();
          expect(toastBox).not.toBeNull();
          expect(toastBox!.y).toBeGreaterThanOrEqual(100);
          expect(toastBox!.y).toBeLessThan(200);
        }

        const mobileAddBtn = page.locator('#canvas-dock-btn-add');
        if (await mobileAddBtn.isVisible().catch(() => false)) {
          await mobileAddBtn.click();
          await page.waitForTimeout(350);
          await capture(page, `${vp.name}__05_mobile_hud_sheet.png`);
          await page.keyboard.press('Escape');
          await page.waitForTimeout(150);
        }
      }

      // 11. Global Menu
      await page.locator('#header-btn-more-menu').click();
      await page.waitForTimeout(150);
      await capture(page, `${vp.name}__11_global_menu.png`);
      await page.locator('#header-btn-more-menu').click({ force: true });
      await page.waitForTimeout(100);

      // 12. Dark Theme
      await seedWorkspace(page, { theme: 'dark', isInspectorOpen: vp.isDesktop });
      await page.goto('/', { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('#app-shell-header');
      await stabilizeUi(page);
      await capture(page, `${vp.name}__12_main_dark.png`);
    });
  }

  test('Capture all tokenized modals on Light theme & verify RecoveryPromptModal', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });
    await seedWorkspace(page, { theme: 'light', isInspectorOpen: false, dirtyRecovery: false });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#app-shell-header');
    await stabilizeUi(page);

    const openMenuAndCapture = async (textPattern: string, outFile: string) => {
      await page.locator('#header-btn-more-menu').click();
      await page.waitForTimeout(100);
      await page.locator('#header-more-menu-popover button', { hasText: textPattern }).first().click();
      await page.waitForTimeout(300);
      await capture(page, outFile);
      const closeBtn = page.locator('button[aria-label*="Закрити" i], button:has-text("Закрити")').first();
      if (await closeBtn.isVisible().catch(() => false)) {
        await closeBtn.click();
      } else {
        await page.keyboard.press('Escape');
      }
      await page.waitForTimeout(120);
    };

    // ШІ-генератор вимкнено через src/featureFlags.ts
    await openMenuAndCapture('Перестановки сцен', 'modal__03_quick_shift_light_theme.png');
    await page.locator('#header-btn-more-menu').click();
    await page.locator('#header-more-menu-popover button', { hasText: 'Перестановки сцен' }).first().click();
    await page.getByRole('button', { name: 'Весь графік' }).click();
    await page.waitForTimeout(300);
    await capture(page, 'modal__02_changeover_schedule_light_theme.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    await openMenuAndCapture('Паспорт сцени', 'modal__04_scene_passport_light_theme.png');
    await openMenuAndCapture('Партитура та райдер', 'modal__05_technical_rider_light_theme.png');

    await page.locator('#left-toolbar-btn-shortcuts').click();
    await page.locator('[role="dialog"]').first().waitFor({ state: 'visible', timeout: 4000 });
    await page.waitForTimeout(120);
    await capture(page, 'modal__06_keyboard_shortcuts_light_theme.png');
    await page.keyboard.press('Escape');
    await page.locator('[role="dialog"]').first().waitFor({ state: 'hidden', timeout: 3000 });

    await openMenuAndCapture('Планшет і безпека', 'modal__07_stage_resize_light_theme.png');
    await openMenuAndCapture('Імпорт плану', 'modal__09_import_plan_light_theme.png');

    // ProductionWizardModal via ProjectSwitcher
    await page.locator('#header-project-switcher-btn').click();
    await page.locator('#project-switcher-btn-new').waitFor({ state: 'visible', timeout: 3000 });
    await page.locator('#project-switcher-btn-new').click();
    await page.locator('[role="dialog"]').first().waitFor({ state: 'visible', timeout: 4000 });
    await page.waitForTimeout(120);
    await capture(page, 'modal__10_production_wizard_light_theme.png');
    await page.keyboard.press('Escape');
    await page.locator('[role="dialog"]').first().waitFor({ state: 'hidden', timeout: 3000 });

    // CommandPalette via menu item / Ctrl+K
    await page.keyboard.press('Control+k');
    await page.locator('input[placeholder*="команд" i], [role="dialog"]').first().waitFor({ state: 'visible', timeout: 4000 });
    await page.waitForTimeout(120);
    await capture(page, 'modal__11_command_palette_light_theme.png');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(100);
  });

  test('Timeline pointer DnD & Crash Recovery persistence flows (1366x768)', async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 768 });

    // 1. Timeline pointer DnD test
    await seedWorkspace(page, { theme: 'light', isInspectorOpen: false, dirtyRecovery: false });
    await page.goto('/', { waitUntil: 'domcontentloaded' });
    await page.waitForSelector('#landscape-timeline');
    await stabilizeUi(page);

    const card01 = page.locator('#landscape-timeline [data-scene-idx="0"]');
    const card02 = page.locator('#landscape-timeline [data-scene-idx="1"]');
    const box1 = await card01.boundingBox();
    const box2 = await card02.boundingBox();
    expect(box1).not.toBeNull();
    expect(box2).not.toBeNull();
    const initialFirstText = await card01.innerText();

    await page.mouse.move(box1!.x + box1!.width / 2, box1!.y + box1!.height / 2);
    await page.mouse.down();
    await page.mouse.move(box2!.x + box2!.width - 4, box2!.y + box2!.height / 2, { steps: 10 });
    await page.mouse.up();
    await page.waitForTimeout(180);

    const afterFirstText = await page.locator('#landscape-timeline [data-scene-idx="0"]').innerText();
    expect(afterFirstText).not.toEqual(initialFirstText);

    // 2. Crash Recovery Restore flow + screenshot
    const recoveryContext = await page.context().browser()!.newContext({
      viewport: { width: 1366, height: 768 },
      reducedMotion: 'reduce',
    });
    const rPage = await recoveryContext.newPage();
    const rPageErrors: string[] = [];
    rPage.on('pageerror', (err) => rPageErrors.push(err.message));
    await seedWorkspace(rPage, {
      theme: 'light',
      isInspectorOpen: false,
      dirtyRecovery: true,
      dirtyTitleOverride: 'Відновлена Сцена Тест',
    });
    await rPage.goto('/', { waitUntil: 'domcontentloaded' });
    await rPage.waitForSelector('#app-shell-header');
    const modalVisible = await rPage
      .locator('text=Виявлено незавершений сеанс роботи')
      .waitFor({ state: 'visible', timeout: 8000 })
      .then(() => true)
      .catch(async () => {
        const diag = await rPage.evaluate(() => ({
          dirty: localStorage.getItem('stagecraft_dirty_session_prod-visual-audit-fixture')?.slice(0, 120),
          clean: localStorage.getItem('stagecraft_clean_at_prod-visual-audit-fixture'),
          prodId: JSON.parse(localStorage.getItem('stagecraft_production_v2') || '{}').id,
        }));
        throw new Error(`Recovery modal hidden. Errors=${JSON.stringify(rPageErrors)} Diag=${JSON.stringify(diag)}`);
      });
    expect(modalVisible).toBe(true);
    await stabilizeUi(rPage);
    await capture(rPage, 'modal__08_recovery_prompt_light_theme.png');

    await rPage.locator('button', { hasText: 'Відновити сесію' }).click();
    await rPage.waitForSelector('text=Виявлено незавершений сеанс роботи', { state: 'hidden' });
    await expect(rPage.locator('#landscape-timeline')).toContainText('Відновлена Сцена Тест');

    // Open a clean second tab in same context (without addInitScript re-injecting dirty flag)
    const cleanTab = await page.context().browser()!.newContext({
      viewport: { width: 1366, height: 768 },
      reducedMotion: 'reduce',
    });
    // Wait: localStorage is per-context, so test reload inside recoveryContext by clearing dirty-injecting initScript via page.reload?
    // Instead open a fresh page from recoveryContext after overriding addInitScript or checking storageState:
    const state = await recoveryContext.storageState();
    await recoveryContext.close();

    const reloadedContext = await page.context().browser()!.newContext({
      viewport: { width: 1366, height: 768 },
      reducedMotion: 'reduce',
      storageState: state,
    });
    const newTab = await reloadedContext.newPage();
    await newTab.goto('/', { waitUntil: 'domcontentloaded' });
    await newTab.waitForSelector('#landscape-timeline');
    await expect(newTab.locator('#landscape-timeline')).toContainText('Відновлена Сцена Тест');
    await expect(newTab.locator('text=Виявлено незавершений сеанс роботи')).toBeHidden();
    await reloadedContext.close();
    await cleanTab.close();

    // 3. Crash Recovery Discard flow
    const discardContext = await page.context().browser()!.newContext({
      viewport: { width: 1366, height: 768 },
      reducedMotion: 'reduce',
    });
    const dPage = await discardContext.newPage();
    await seedWorkspace(dPage, {
      theme: 'light',
      isInspectorOpen: false,
      dirtyRecovery: true,
      dirtyTitleOverride: 'Тимчасова Втрата',
    });
    await dPage.goto('/', { waitUntil: 'domcontentloaded' });
    await dPage.waitForSelector('text=Виявлено незавершений сеанс роботи', { state: 'visible', timeout: 8000 });
    await dPage.locator('button', { hasText: 'Почати заново' }).click();
    await dPage.waitForSelector('text=Виявлено незавершений сеанс роботи', { state: 'hidden' });
    await expect(dPage.locator('#landscape-timeline')).not.toContainText('Тимчасова Втрата');
    await discardContext.close();
  });
});


test.describe('Touch target quality gate', () => {
  for (const viewport of [
    { name: 'iPad portrait', width: 768, height: 1024 },
    { name: 'phone', width: 390, height: 844 },
  ]) {
    test(`Header primary controls meet 44px touch target at ${viewport.name}`, async ({ browser }) => {
      const context = await browser.newContext({
        viewport: { width: viewport.width, height: viewport.height },
        isMobile: true,
        hasTouch: true,
        reducedMotion: 'reduce',
      });
      const page = await context.newPage();
      await seedWorkspace(page, { theme: 'light', isInspectorOpen: false });
      await page.goto('/', { waitUntil: 'networkidle' });

      const targetIds = [
        '#header-project-switcher-btn',
        '#header-mode-stage',
        '#header-mode-changeover',
        '#header-btn-more-menu',
      ];
      if (viewport.width >= 640) {
        targetIds.push('#header-btn-undo', '#header-btn-redo');
      } else {
        targetIds.push('#mobile-btn-undo', '#mobile-btn-redo');
      }

      for (const selector of targetIds) {
        const target = page.locator(selector);
        await expect(target).toBeVisible();
        const bounds = await target.boundingBox();
        expect(bounds, `${selector} should have a measurable touch target`).not.toBeNull();
        expect(bounds!.height, `${selector} height`).toBeGreaterThanOrEqual(44);
        expect(bounds!.width, `${selector} width`).toBeGreaterThanOrEqual(44);
      }

      await context.close();
    });
  }
});
