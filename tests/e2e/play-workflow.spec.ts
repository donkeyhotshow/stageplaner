import { expect, test } from '@playwright/test';
import { makeDocx, makePdf } from './play-file-fixtures';

const script = 'Пролог\nОдарка: Тихо!\nЯва 1. Корчма\nМарко: Я тут.\nОдарка: Сідай.\nЯва 2. Поле\nЯна: Уже світло.';

test('imports a real text file, builds a layout, previews a transition and preserves the cast', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'П’єса', exact: true }).click();
  await page.getByRole('button', { name: 'Завантажити п’єсу' }).click();
  const dialog = page.getByRole('dialog', { name: 'Нова вистава з п’єси' });
  await dialog.getByLabel('Файл п’єси').setInputFiles({
    name: 'Дике Поле.txt', mimeType: 'text/plain', buffer: Buffer.from(script),
  });
  await expect(dialog.getByLabel('Або вставте текст')).toHaveValue(script);
  await dialog.getByRole('button', { name: 'Розбити на сцени' }).click();
  await expect(dialog.getByLabel('Назва сцени 3')).toHaveValue('Ява 2. Поле');
  await expect(dialog.getByLabel('Дійові особи (через кому)')).toHaveValue('Одарка, Марко, Яна');
  await dialog.getByRole('button', { name: 'Створити виставу' }).click();
  await expect(dialog).toBeHidden();
  const scene = page.getByLabel('Сцена вистави');
  const ids = await scene.locator('option').evaluateAll(options => options.map(o => (o as HTMLOptionElement).value));
  const svg = page.locator('[data-stage-touch-surface]');
  const props = svg.locator('[data-placement-id]');
  await page.getByRole('button', { name: 'Стіл і стільці' }).click();
  await expect(props).toHaveCount(3);
  await page.getByRole('button', { name: 'Каталог декорацій' }).click();
  await expect(page.getByRole('heading', { name: /додати|каталог/i }).first()).toBeVisible();
  await page.keyboard.press('Escape');
  await scene.selectOption(ids[1]);
  await expect(props).toHaveCount(0);
  await page.getByRole('button', { name: 'Взяти план попередньої сцени' }).click();
  await expect(props).toHaveCount(3);
  await scene.selectOption(ids[0]);
  await page.getByRole('button', { name: 'Переміни', exact: true }).click();
  await page.getByLabel('Тип переміни').selectOption('curtain');
  await page.getByLabel('Тривалість переміни').fill('1');
  await page.getByLabel('Тривалість переміни').press('Tab');
  await page.getByRole('button', { name: 'Програти переміну' }).click();
  await expect(scene).toHaveValue(ids[1]);
  await page.getByRole('button', { name: 'Мізансцени', exact: true }).click();
  await page.getByLabel('Роль для мізансцени').selectOption({ label: 'Марко · у репліках' });
  await page.getByLabel('Виконавець ролі').fill('Олександр');
  await page.getByLabel('Виконавець ролі').press('Tab');
  const box = (await svg.boundingBox())!;
  await page.mouse.click(box.x + box.width * .52, box.y + box.height * .48);
  const marker = svg.getByRole('button', { name: 'Марко на сцені' });
  await expect(marker).toBeVisible();
  const transform = await marker.getAttribute('transform');
  await marker.press('ArrowRight');
  await expect(marker).not.toHaveAttribute('transform', transform!);
  const moved = (await marker.locator('circle').first().boundingBox())!;
  await page.mouse.move(moved.x + moved.width / 2, moved.y + moved.height / 2);
  await page.mouse.down();
  await page.mouse.move(moved.x + moved.width / 2 + 45, moved.y + moved.height / 2 + 25, {steps: 6});
  await page.mouse.up();
  await expect.poll(async () => (await marker.locator('circle').first().boundingBox())!.x).toBeGreaterThan(moved.x + 20);
  await scene.selectOption(ids[2]);
  await expect(marker).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => {
    const data = JSON.parse(localStorage.getItem('stagecraft_production_v2') || '{}');
    return [data.scenes?.[1]?.actors.length, data.scenes?.[1]?.transitionType, data.actorsRoster?.find((a: {name: string}) => a.name === 'Марко')?.performerName];
  })).toEqual([1, 'curtain', 'Олександр']);
  await page.reload();
  await page.getByRole('button', { name: 'Мізансцени', exact: true }).click();
  await page.getByLabel('Сцена вистави').selectOption(ids[1]);
  await expect(marker).toBeVisible();
});

test.describe('play workflow at 320px', () => {
  test.use({ hasTouch: true, isMobile: true, viewport: { width: 320, height: 736 } });
  test('can skip the script and scenery or start again directly with blocking', async ({ page }) => {
    await page.goto('/');
    const play = page.getByRole('button', { name: 'П’єса', exact: true });
    await play.tap();
    await page.getByRole('button', { name: 'Почати без п’єси', exact: true }).tap();
    const scene = page.getByLabel('Сцена вистави');
    await expect(scene.locator('option')).toHaveCount(1);
    await page.getByRole('button', { name: 'Без декорацій → мізансцени' }).tap();
    await expect(page.getByRole('button', { name: 'Мізансцени', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByLabel('Ім’я нової ролі').fill('Одарка');
    await page.getByRole('button', { name: '+ Роль', exact: true }).tap();
    const svg = page.locator('[data-stage-touch-surface]');
    const box = (await svg.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width * .52, box.y + box.height * .48);
    await expect(svg.getByRole('button', { name: 'Одарка на сцені' })).toBeVisible();
    await expect(svg.locator('[data-placement-id]')).toHaveCount(0);
    const firstScene = await scene.inputValue();
    await play.tap();
    await page.getByRole('button', { name: 'Новий проєкт: лише мізансцени' }).tap();
    await expect(scene).not.toHaveValue(firstScene);
    const firstProjectSaved = await page.evaluate(sceneId => {
      const library = JSON.parse(localStorage.getItem('stagecraft_projects_library_v1') || '{}') as Record<string, { scenes?: { id: string; actors?: unknown[] }[] }>;
      return Object.values(library).some(project =>
        project.scenes?.some(saved => saved.id === sceneId && saved.actors?.length === 1));
    }, firstScene);
    expect(firstProjectSaved).toBe(true);
    await expect(page.getByRole('button', { name: 'Мізансцени', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(svg.getByRole('button', { name: 'Одарка на сцені' })).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });

  test('touch places and moves cast without spilling controls off screen', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'П’єса', exact: true }).tap();
    await page.getByRole('button', { name: 'Завантажити п’єсу' }).tap();
    await page.getByLabel('Або вставте текст').fill(script);
    await page.getByRole('button', { name: 'Розбити на сцени' }).tap();
    await page.getByRole('button', { name: 'Створити виставу' }).tap();
    await page.getByRole('button', { name: 'Мізансцени', exact: true }).tap();
    await page.getByLabel('Роль для мізансцени').selectOption({ label: 'Одарка · у репліках' });
    const svg = page.locator('[data-stage-touch-surface]');
    const box = (await svg.boundingBox())!;
    expect(box.height).toBeGreaterThan(260);
    await page.touchscreen.tap(box.x + box.width * .56, box.y + box.height * .50);
    const marker = svg.getByRole('button', { name: 'Одарка на сцені' });
    await expect(marker).toBeVisible();
    const point = (await marker.locator('circle').first().boundingBox())!;
    const cdp = await page.context().newCDPSession(page);
    const x = point.x + point.width / 2, y = point.y + point.height / 2;
    await cdp.send('Input.dispatchTouchEvent', {type:'touchStart', touchPoints:[{x,y}]});
    await cdp.send('Input.dispatchTouchEvent', {type:'touchMove', touchPoints:[{x:x+24,y:y+10}]});
    await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd', touchPoints:[]});
    await expect.poll(async () => (await marker.locator('circle').first().boundingBox())!.x).toBeGreaterThan(point.x + 12);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  });
});

test('reads DOCX and PDF text locally and gives a useful message when PDF has no text', async ({page}) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'П’єса', exact: true }).click();
  await page.getByRole('button', { name: 'Завантажити п’єсу' }).click();
  const input = page.getByLabel('Файл п’єси');
  const text = page.getByLabel('Або вставте текст');
  await input.setInputFiles({ name: 'play.docx', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', buffer: makeDocx() });
  await expect(text).toHaveValue(/Ява 1\. Корчма\nОдарка: Заходь!/);
  await input.setInputFiles({ name: 'play.pdf', mimeType: 'application/pdf', buffer: makePdf() });
  await expect(text).toHaveValue(/Scene 1\. Inn[\s\S]*Scene 2\. Field/);
  await input.setInputFiles({ name: 'scan.pdf', mimeType: 'application/pdf', buffer: makePdf(false) });
  await expect(page.getByRole('alert')).toContainText('Тексту не знайдено');
});
