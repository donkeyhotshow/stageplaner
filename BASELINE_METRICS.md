# BASELINE METRICS — StageCraft Pro (Phase 0)

> Дата фіксації: `2026-12-11`  
> Статус: **Фаза 0 завершена (інфраструктура візуального тестування, базові скріншоти та безпечне очищення мертвого коду)**.

---

## 1. Середовище та контроль версій

| Параметр | Фактичне значення |
|---|---|
| Node.js | `v22.23.5` |
| npm | `10.9.9` (у проєкті також наявний `bun.lock`) |
| Git-репозиторій | Відсутній у каталозі `/app/applet` (`fatal: not a git repository: .git`), тому гілка та commit hash не зафіксовані |
| Playwright / Chromium | `@playwright/test` встановлено у `devDependencies`; Chromium `160.0.8195.19` (`playwright chromium v1259`) та `chromium-headless-shell` встановлено й успішно запускаються |
| Існуючі зміни | Усі наявні зміни дизайн-системи та `AppShell` (`tokens.ts`, `useWorkspaceLayout.ts`, `AppHeader.tsx`, `LeftToolbar.tsx`, `TimelineCueManager.tsx`, `StatusBar.tsx`) збережено; `designSystem.test.ts` та `appShellLayout.test.ts` синхронізовано з актуальними токенами |

---

## 2. Довідковий орієнтир початкового аудиту vs Поточний стан Phase 0

| Метрика | Початковий аудит (до змін UI) | Перед очищенням Phase 0 | Після очищення Phase 0 |
|---|---|---|---|
| TypeScript (`npm run lint` / `tsc --noEmit`) | `0` помилок | `0` помилок (після синхронізації тестів) | **`0` помилок** |
| Тест-набори (`npm test`) | `26 / 26` | `28 / 28` (після синхронізації `designSystem` та `appShellLayout`) | **`28 / 28` тест-наборів** |
| Час production-збірки (`npm run build`) | `1.98 s` | `1.92 s` | **`1.70 s`** |
| Кількість модулів Vite | `1 710` | `1 738` | **`1 738`** |
| Основний JS-чанк (`dist/assets/index-*.js`) | `1 244.72 kB` (`301.16 kB` gzip) | `1 387.13 kB` (`330.73 kB` gzip) | **`1 387.10 kB` (`330.72 kB` gzip)** |
| CSS-бандл (`dist/assets/index-*.css`) | `114.95 kB` | `119.13 kB` (`18.68 kB` gzip) | **`107.84 kB` (`17.39 kB` gzip)** (`-11.29 kB`) |
| `pdf-*.js` чанк | `444.23 kB` | `444.23 kB` (`133.64 kB` gzip) | **`444.23 kB` (`133.64 kB` gzip)** |
| `pdf.worker.min-*.mjs` | `1 271.91 kB` | `1 271.91 kB` | **`1 271.91 kB`** |
| `DesignSystemShowcase-*.js` (lazy) | — | `30.06 kB` (`6.85 kB` gzip) | **`30.06 kB` (`6.84 kB` gzip)** |
| Сумарний розмір файлів у `dist/assets/` (без підкаталогів) | `3.0 MB` | `3.2 MB` | **`3.1 MB`** (`14M` разом із підкаталогом статичних ресурсів `aistudio/`) |
| `React.lazy` у коді | `0` | `1` (`DesignSystemShowcase`) | **`1`** (модальні вікна ще очікують code-splitting у наступних фазах) |
| Найбільші моноліти | `StageCanvas` (6 150), `App` (3 432), `PropertyInspector` (2 930) | `StageCanvas` (6 885), `App` (3 596), `PropertyInspector` (1 935) | `StageCanvas` (6 885), `App` (3 595), `PropertyInspector` (1 935) |
| Підтверджений мертвий код | `1 212` рядків (`LayersPanel`, `LibrarySidebar`, `MobileBottomNav`) | `1 212` рядків + `mobileActiveTab` | **`0` (видалено `1 212` рядків і мертвий стан `mobileActiveTab`)** |

---

## 3. Стан візуального тестування (`Playwright`) та ключові спостереження

- **Конфігурація та fixture**:
  - `playwright.config.ts` — відтворювана конфігурація з `reducedMotion: 'reduce'` і локальним `vite preview` (`127.0.0.1:4173`).
  - `src/tests/fixtures/visualAuditFixture.ts` — ізольований тестовий проєкт (`prod-visual-audit-fixture`), відділений від production-сховища (`.data/projects.json` та `INITIAL_PRODUCTION`). Містить 3 картини/сцени, Master Layer з `sceneOverrides`, локальний реквізит, меблі, навантажений станок, текстиль, світлові прилади, колізію меблів, перегруз конструкції (`686/500 кг`), нотатки служб і параметри анімації переходу.
  - `tests/e2e/visual-baseline.spec.ts` (`npm run visual:baseline`) — автоматичне зняття базових скріншотів без необязательних анімацій.
- **Зняті скріншоти (`screenshots/before/`)**: **51 PNG-файл** (`7/7` тестів Playwright пройшли за `56.1s`):
  - Усі 6 роздільностей (`1920×1080`, `1366×768`, `1280×720`, `1024×768`, `768×1024`, `390×844`): основний редактор у світлій і темній темі, глобальне меню; на desktop також — відкритий інспектор, одне виділення, мультивиділення, `QuickAddPopover` + інспектор, підменю вигляду/світла, Focus Mode; на mobile/tablet — HUD / Bottom Sheet.
  - Модальні вікна у світлій темі (`1366×768`):
    - **Зберігають жорстку темну палітру** (потрібна токенізація у Фазі 1): `AiSceneryPromptModal`, `ChangeoverScheduleModal`, `QuickShiftModal`, `ScenePassportModal`, `TechnicalRiderModal`.
    - **Вже адаптовані до світлої/темної теми через дизайн-систему**: `KeyboardShortcutsModal`, `StageResizeModal`, `RecoveryPromptModal` (`Dialog`).
- **Додатково зафіксовані живі дефекти (для усунення у Фазах 1–4)**:
  1. На `390×844` кнопка `ProjectSwitcher` у шапці візуально перекриває лівий край вкладки режиму `Планшет`.
  2. На `1024×768` одночасно відкриті `QuickAddPopover` (348 px) і `PropertyInspector` (340 px) стискають центральне полотно до ~268 px.
  3. На старті `StageCanvas` центрує `PL (Y = 0)` майже посередині вертикалі, залишаючи велику порожню область у нижній частині екрана.
  4. `LeftToolbar` popovers (`snap`, `view`) не закриваються клавішею `Escape` (необхідно для єдиного `EditorShortcutRouter` у Фазі 1).
  5. При завантаженні сторінки автозбереження в `App.tsx` викликає `persistProjectNow` → `markSessionClean` невдовзі після монтування, що може скидати прапорець брудної сесії `stagecraft_dirty_session_*` (тому `RecoveryPromptModal` у чистому автотесті при монтуванні не з’явився і потребує окремої уваги при роботі зі станом у майбутніх фазах без порушення формату даних).

---

## 4. Видалений мертвий код у Фазі 0

Перед видаленням кожного кандидата виконано повний пошук статичних імпортів, динамічних `import()`, реекспортів, тестів і строкових посилань у `src/`, `tests/`, `index.html`, `server.ts`, `vite.config.ts`, `package.json`:
1. `src/components/LayersPanel.tsx` (`388` рядків) — **видалено** (0 посилань у коді).
2. `src/components/LibrarySidebar.tsx` (`230` рядків) — **видалено** (0 посилань у коді; містив застарілі моки).
3. `src/components/MobileBottomNav.tsx` (`594` рядки) — **видалено** (0 посилань у коді).
4. `mobileActiveTab` у `src/App.tsx` (колишній рядок `431`) — **видалено** (стан оголошувався, але ніде не читався і не змінювався).
5. Дублююча кнопка Focus Mode у `src/components/TimelineCueManager.tsx` — **вже відсутня** у поточному коді; єдина точка входу на панелі інструментів — `LeftToolbar.tsx` (`#left-toolbar-btn-maximize`, клавіша `F`), а також через Палітру команд (`Ctrl+K`).
