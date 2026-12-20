# REDESIGN PROGRESS — StageCraft Pro

> Останнє оновлення: `2026-12-13`  
> Базові документи: `UI_REDESIGN_PLAN.md`, `FEATURE_PRESERVATION_MATRIX.md`, `BASELINE_METRICS.md`, `screenshots/before/`

## UX priority pass — 2026-12-20 *(IN PROGRESS)*

### Light-only visual direction
- Locked the application to one light architectural theme; removed theme switching from the header menu, left toolbar and design-system showcase.
- Removed the dark theme token override so persisted legacy dark preferences cannot switch the application into a dark palette.
- Kept the existing light tokens as the single source of truth; the selected visual reference is the light desktop stage-plan interface, with the second reference used only for responsive layout ideas.
- Locked the design-system showcase to light tokens and added regression assertions preventing dark-theme controls or token overrides from returning.

### Delivered in this pass
- Consolidated offline and save/sync status into one header control. The header no longer spends a separate slot on an offline badge; the unified status control reports offline state and retains an accessible label/tooltip.
- Removed the Quick Add → Inspector catalog handoff. Both entry points now use the same `SceneryCatalogBrowser` and the same collection navigation (`Усі`, `Обрані`, `Нещодавні`, `Власні`) rather than presenting different collection controls in compact and full views.
- Added architecture assertions to prevent reintroducing a second compact collection-navigation implementation or a competing catalog handoff.

### Delivered in the inspector pass
- Increased inspector accordion headers to a 44px minimum touch target and connected each trigger to its content with `aria-controls` / `aria-labelledby`.
- Replaced abbreviated lock labels with explicit states and exposed the lock toggle through `aria-pressed`.
- Routed visibility changes through the same scoped update path as other object properties; locked objects can no longer bypass the inspector's edit guard through the visibility control.
- Added architecture assertions for touch target size, accordion semantics, lock state and scoped visibility updates.

### Remaining work (not yet accepted)
1. Simplify the rest of the top-level menu and validate header density at desktop, tablet and phone widths.
2. Verify catalog favorites/recent/custom flows end-to-end.
3. Audit selection, transform handles, snapping, multi-selection and keyboard/touch parity.
4. Surface object and scene states (lock, collision, visibility, active scene, unsaved state) contextually on the canvas without adding modal dialogs.
5. Capture and compare before/after screenshots at `1920×1080`, `1024×768`, `768×1024` and `390×844`; run TypeScript, unit/integration, production build and Playwright E2E.

## Post-redesign UX hardening — 2026-12-20 *(ЗАВЕРШЕНО)*

- Додано повноцінний сценарій розв'язання конфлікту синхронізації: порівняння локальної та серверної версій, явний вибір джерела, захист серверного перезапису через If-Match і повторне відображення конфлікту, якщо серверна ревізія змінилася під час підтвердження.
- Діалог критичного вибору зроблено недисмісивним до явного рішення; гарячі клавіші редактора блокуються, поки конфлікт не розв'язано.
- Виправлено race/пропуск віддаленої синхронізації, коли два локальні збереження відбувалися в межах однієї секунди: синхронізація тепер прив'язана до монотонного saveRevision, а не до відображуваного часу з точністю до секунди.
- Додано Playwright E2E для вибору серверної версії та локального перезапису з ревізійною передумовою; обидва сценарії проходять.
- PR #7 злито в main (abeba6e1aca65da5cc333df6345de95e22e5dd61). GitHub Actions: TypeScript, unit/integration, production build та mobile/desktop E2E — успішно.

---

## Зведення по етапах

| Етап | Назва | Статус | Ключовий результат |
|---|---|---|---|
| Етап 0 | Аудит, baseline, Playwright, dead code | Завершено | 51 скріншот у `screenshots/before/`, 28/28 тестів |
| Етап 1 | Відновлення та перевірка поточного коду | Завершено | `tsc --noEmit`: 0, `npm test`: 31/31, `vite build`: 1.49 s (`index` = 196.44 kB) |
| Етап 2 | Захист даних користувача (Crash Recovery) | Завершено | Виправлено race `persistProjectNow → markSessionClean`, додано 3 регресійні тести (8/8) |
| Етап 3 | Перевірка архітектури UI | Завершено | Підтверджено `WorkspaceUiContext`, `EditorShortcutRouter`, `SceneryCatalogBrowser`, модульний інспектор, SVG-шари |
| Етап 4 | Компоновка інтерфейсу (Canvas-first) | Завершено | Пропорції Header 56 / Rail 68 / Timeline 64 / Status 36 / Inspector 300–480 (340); видалено `SafetyAlertsBanner` |
| Етап 5 | Прихований технічний функціонал | Завершено | Фізика і колізії активні постійно; мобільний індикатор критичних попереджень при прихованому StatusBar |
| Етап 6 | Адаптивність (6 роздільностей + iPad) | Завершено | Адаптація Header/Timeline для `390x844`, взаємне згортання `< 1200px`, Apple Pencil pointer-події, pointer DnD у таймлайні |
| Етап 7 | Темизація (Light/Dark + модалки) | Завершено | Токенізовано `ImportPlanWizardModal`, `ProductionWizardModal`, `QuickSceneSwitcher`, `BottomSheetDrawer`, `ColorTagOrganizerCard`, `GeometryTools` під `--sc-*` |
| Етап 8 | Продуктивність і граф залежностей | Завершено | `index` entry chunk = `200.55 kB` (`gzip 48.36 kB`, `-84%`), `pdf-*`/`dxfPlanParser`/13 модалок поза початковим `index.html` preload |
| Етап 9 | Візуальна перевірка (`screenshots/after/`) | Завершено | 56 скріншотів у `screenshots/after/` (6 роздільностей + 11 модалок); усунено обрізання HUD на `390px`, Toast offset та `Escape` у `BottomSheetDrawer` |
| Етап 10 | Фінальна перевірка та приймання | Завершено | Усі пункти `FEATURE_PRESERVATION_MATRIX.md` збережено; `npm test` 31/31, Playwright E2E 8/8, `tsc` + `vite build` чисто |

---

## Етап 1 — Відновлення та перевірка після перерваної сесії *(ЗАВЕРШЕНО)*

- **Перевірені команди**:
  - `npm run lint` (`tsc --noEmit`) — **0 помилок**.
  - `npm test` — **31 / 31** тест-наборів пройдено успішно (включно з `phase1Architecture.test.ts`, `phase2Canvas.test.ts`, `phase3Architecture.test.ts`).
  - `npm run build` (`vite build`) — **1.49 s**, 1 757 модулів.
- **Попередньо виконані зміни (Фази 1–3)**: `WorkspaceUiContext`, `EditorShortcutRouter`, єдиний `ActiveTool`, `SceneryCatalogBrowser` (видалено `InventorySidebar`), модульний `PropertyInspector` (`src/components/inspector/*`), декомпозиція `StageCanvas` + мемоїзовані SVG-шари + `StageContextMenu`, `React.lazy` для модалок та оверлеїв.

## Етап 2 — Захист даних користувача та Crash Recovery *(ЗАВЕРШЕНО)*

- Виправлено race condition при монтуванні `src/App.tsx`: додано `isRecoveryReady` та `lastLoadedSceneIdRef`, щоб ефект автозбереження не викликав `persistProjectNow → markSessionClean` до відповіді користувача у `RecoveryPromptModal`.
- У `src/hooks/useCrashRecovery.ts` забезпечено збереження відновленого проєкту через `flushProjectSync`/`saveProject` перед очищенням dirty-маркера, а `beforeunload`/`pagehide` не перезаписують відновлені чи невідновлені сеанси; додатково виправлено StrictMode race (`checkedProjectsRef.current.add` перенесено після завершення async `detectDirtySession`).
- Додано регресійні тести в `src/tests/persistenceAndRecovery.test.ts` (відновлення, відмова, перезавантаження, автозбереження, аварійне закриття, захист від перезапису) — **8/8 тестів пройдено**, а також підтверджено E2E сценарій Restore + Discard + Clean Reload у Playwright.

## Етапи 3–6 — Архітектура, Canvas-first, прихована безпека та адаптивність *(ЗАВЕРШЕНО)*

- Видалено мертвий `src/components/SafetyAlertsBanner.tsx`; `DEFAULT_INSPECTOR_WIDTH` встановлено `340 px` (`MIN=300`, `MAX=480`).
- Постійна перевірка фізики/колізій збережена безперервно; у `StageCanvas` додано компактний мобільний індикатор `#canvas-mobile-safety-alert` (`< 768 px`) для критичних попереджень, коли `StatusBar` приховано.
- У `AppHeader`, `ProjectSwitcher`, `StageCanvas` та `TimelineCueManager` адаптовано інтервал `390×844` (включно з компактним `#stage-canvas-hud-toolbar`, де вміщуються всі 5 кнопок без обрізання), взаємне згортання `QuickAddPopover` та інспектора на `1024×768` (`< 1200px`), позиціонування `#app-save-toast` нижче верхньої смуги HUD на мобільних екранах (`114px`), обробку `pointerType === 'pen'` (Apple Pencil), `Escape` у `BottomSheetDrawer` через `useEscapeLayer` та уніфікований pointer DnD з edge auto-scroll і захистом від випадкового кліку у таймлайні.

## Етапи 7–10 — Темизація, продуктивність, візуальний аудит і фінальне приймання *(ЗАВЕРШЕНО)*

- **Етап 7 (Light/Dark + модалки)**: `ImportPlanWizardModal`, `ProductionWizardModal`, `QuickSceneSwitcher`, `BottomSheetDrawer`, `ColorTagOrganizerCard`, `GeometryTools` повністю переведено на `--sc-*` токени та `design-system`. Усі 11 модальних вікон і палітра команд візуально перевірені у світлій темі (`modal__01` – `modal__11`).
- **Етап 8 (Продуктивність і граф залежностей)**:
  - Entry JS `dist/assets/index-*.js`: **`200.57 kB`** (`gzip: 48.37 kB`) проти `1 244.72 kB` (`301.16 kB` gzip) на старті аудиту (**`-84%`**).
  - CSS `dist/assets/index-*.css`: **`70.27 kB`** (`gzip: 12.45 kB`) проти `119.13 kB` у baseline (**`-41%`**).
  - `dist/index.html` preloads містить лише критичні чанки оболонки (`index`, `vendor-react`, `vendor-icons`, `catalog-data`, `stage-canvas`, `property-inspector`, `rolldown-runtime`). Важкі залежності (`pdf-*` `444.44 kB`, `pdf.worker.min` `1 271.91 kB`, `dxfPlanParser` `4.39 kB`, 13 модалок/панелей) завантажуються ледаче — підтверджено Playwright network-аудитом (`0` зайвих запитів при старті).
- **Етапи 9–10 (Порівняння `before` vs `after` та фінальні тести)**:
  - `screenshots/before/` (`51` файл) збережено недоторканим; у `screenshots/after/` збережено `56` скріншотів across 6 роздільностей (`1920×1080`, `1366×768`, `1280×720`, `1024×768`, `768×1024`, `390×844`) у Light/Dark темах + усі модальні вікна.
  - Під час фінального E2E та візуальної інспекції виявлено й усунено 4 дефекти: (1) StrictMode race у `useCrashRecovery`, (2) закриття `BottomSheetDrawer` по `Escape`, (3) горизонтальне обрізання 5-ї кнопки на мобільному HUD `390×844`, (4) перетин мобільного toast із верхнім zoom-контролем.
  - **Зведення до/після**:

| Метрика | Phase 0 Baseline | Після редизайну (Stage 10) |
|---|---|---|
| TypeScript (`npm run lint`) | `0` помилок | **`0` помилок** |
| Юніт/інтеграційні тести (`npm test`) | `28 / 28` | **`31 / 31`** |
| Playwright E2E (`visual-after.spec.ts`) | Baseline capture (`7/7`) | **`8 / 8` (візуал + мережа + Crash Recovery + DnD + responsive)** |
| Entry JS (`dist/assets/index-*.js`) | `1 387.10 kB` (`330.72 kB` gzip) | **`200.57 kB` (`48.37 kB` gzip)** |
| CSS бандл (`dist/assets/index-*.css`) | `107.84 kB` (`17.39 kB` gzip) | **`70.27 kB` (`12.45 kB` gzip)** |
| `React.lazy` у коді | `1` | **`14`+ оверлеїв, модалок і парсерів** |
| Відомий баг `RecoveryPromptModal` | Не з’являвся через race | **Повністю виправлено й підтверджено E2E** |
| Перекриття Header (`390×844`) | Перекривав вкладку `Планшет` | **Усунено, підтверджено bounding-box перевіркою** |
| Панелі на `1024×768` | Здавлювали сцену до `~268 px` | **Взаємне авто-згортання `QuickAdd` ↔ Інспектор** |


### Light canvas and catalog pass — 2026-12-20 *(IN PROGRESS)*
- Reworked the workspace surface into a subtle architectural drafting grid with major and minor lines.
- Shifted primary selection/focus accents from teal to restrained drafting blue while keeping success feedback green.
- Tightened the desktop add-catalog palette to 244px, softened its elevation and border, and moved item previews toward square plan-symbol tiles.
- Changed the stage floor from warm paper beige to white with clearer but restrained half-metre / metre grid contrast.
- Responsive visual review and CI validation are still required before acceptance.


### Workspace sizing and zoom pass — 2026-12-20 *(IN PROGRESS)*
- Standardized the left tool rail to 60px and primary tool buttons to 44px.
- Made zoom controls visible at phone, tablet and desktop widths; touch layouts use 44px controls while desktop uses compact 36px controls.
- Corrected zoom reset to return to the documented 100% scale instead of toggling between 100% and a nonstandard 67% value.
- Increased catalog search, collection tabs, category filters and layout toggles to 44px touch targets below desktop breakpoint; desktop retains compact controls.
- Reduced the intermediate-width catalog overlay from 348px to 320px to preserve more usable stage canvas.
- CI and responsive visual review remain pending.
- Moved the zoom strip to the upper-right below the safety status area so it no longer collides with the left-side catalog popover.
- Raised touch-mode workspace tabs to 44px while retaining 36px desktop tabs.

- Fixed the remaining missing Sun icon import used by the drop-shadow layer toggle (CI TypeScript failure).
- Normalized object-inspector inputs, segmented controls and compact icon actions to 44px touch targets below the desktop breakpoint while preserving dense 24–32px desktop controls.
- Extended the touch-target pass to the mobile bottom-sheet inspector (tab strip and collapse control) and catalog grid/list toggles; the mobile inspector uses a separate PropertyInspector component from the desktop ObjectInspectorPanel.
