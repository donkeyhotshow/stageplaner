# UI REDESIGN PLAN — StageCraft Pro

> Принципи: **Canvas-first · Progressive disclosure · Context-aware UI · Minimum visual noise**  
> Режим документа: **Pre-implementation Audit & Phased Architecture Blueprint** (код застосунку не змінювався до завершення аудиту).

---

## 1. Інвентаризація та базові метрики поточного стану (Baseline)

### 1.1. Технологічний стек і розмір кодової бази
- **Стек**: React `19.0.1`, Vite `8.3.0`, Tailwind CSS `v4.3.3` (`@tailwindcss/vite`), TypeScript `7.0.2`, `lucide-react` `0.546.0`, `motion` `12.23.24`, `pdfjs-dist` `6.5.438`, `@google/genai` `2.4.0`, Express `4.21.2` (`tsx server.ts`).
- **Маршрутизація**: Single-page application у `src/App.tsx` без клієнтського роутера (`react-router` відсутній); серверні маршрути в `server.ts` + `src/server/apiV1Router.ts` (`/api/generate-scenery`, `/api/v1/health`, `/api/v1/projects/*`).
- **Обсяг коду**: `33,965` рядків у основних файлах (`src/` + `server.ts`), з них три моноліти складають **36.8%** усієї кодової бази:
  - `src/components/StageCanvas.tsx`: **6,150 рядків** (17 `useState`)
  - `src/App.tsx`: **3,432 рядки** (34 `useState`, 145 хуків)
  - `src/components/PropertyInspector.tsx`: **2,930 рядків**

### 1.2. Перевірені показники якості та збірки (Baseline)
| Перевірка | Команда | Результат |
|---|---|---|
| TypeScript check | `npm run lint` (`tsc --noEmit`) | **0 помилок** |
| Unit / Integration тести | `npm test` | **26 / 26** тест-наборів пройшли (exit 0), зокрема `lightingZones.test.ts` (36/36) |
| Production build | `npm run build` (`vite build`) | **1.98s**, трансформовано `1,710` модулів, загальний `dist/assets/` = **3.0 MB** |
| Розподіл бандла | `dist/assets/` | `index-*.js` = **1,244.72 kB** (`301.16 kB` gzip, попередження Vite > 500 kB); `index-*.css` = `114.95 kB` (`17.92 kB` gzip); `pdf-*.js` = `444.23 kB`; `pdf.worker.min-*.mjs` = `1,271.91 kB`; `React.lazy` = **0 входжень** |

### 1.3. Статус візуальних скріншотів (6 роздільностей)
У поточному середовищі виконання **відсутні headless-браузери** (`chromium`, `chrome`, `firefox`, `playwright`, `puppeteer`, `xvfb-run` відсутні; `/root/.cache/ms-playwright/b` порожній). Живий рендер-захват за роздільностями `1920×1080`, `1366×768`, `1280×720`, `1024×768`, `768×1024`, `390×844` заблокований до підключення Playwright/Chromium у CI або локально. У розділі 4 наведено точний геометричний розрахунок та виявлені дефекти компоновки по кожному брейкпоінту.

---

## 2. Карта компонентів, станів і потоків даних

```text
App.tsx (3,432 ln — проект, історія, UI-стан, 12 модалок, keyboard router)
 ├── Header (56px): Title | Wizard/Project | SyncStatus | Undo/Redo | Export | Menu Popover
 ├── Workspace (flex-row):
 │    ├── LeftToolbar.tsx (46px, hidden <1024px) ──▶ [View Submenu]
 │    ├── <main> Central Viewport
 │    │    ├── QuickAddPopover.tsx (floating top-left)
 │    │    ├── StageCanvas.tsx (6,150 ln: SVG Stage + Gizmos + SelectionBar + Mobile HUD + Context Menu)
 │    │    │    └── QuickRadialMenu.tsx (контекстне радіальне меню)
 │    │    ├── SafetyAlertsBanner.tsx (floating banner)
 │    │    └── Floating "Інспектор" Toggle Button
 │    └── <aside> Dynamic Resizable Inspector (280–460px, hidden <1024px)
 │         └── PropertyInspector.tsx (2,930 ln: Object | Group | Scene | Layers | Library | History)
 │              ├── GeometryTools.tsx
 │              ├── ColorTagOrganizerCard.tsx
 │              └── LayerManagementPanel.tsx (×3 монтування всередині інспектора)
 ├── Footer (56px): TimelineCueManager.tsx (scenes, drag-reorder, play/pause, compare diff)
 ├── Focus Mode Edge Sensors + QuickSceneSwitcher.tsx
 ├── Mobile/Tablet BottomSheetDrawer.tsx (3 snap points) ──▶ InventorySidebar.tsx
 └── 11 Modals + Inline Reset + Inline Mobile Scenery Creator (усередині App.tsx)
```

---

## 3. Виявлені критичні проблеми (UI/UX, архітектура, продуктивність)

### 3.1. Мертвий код (Orphaned / Невикористовувані файли — 1,212+ рядків)
1. `src/components/LayersPanel.tsx` (388 рядків) — ніде не імпортується.
2. `src/components/LibrarySidebar.tsx` (230 рядків) — ніде не імпортується, містить застарілі російськомовні моки (`"Дубовый стол"`, `"Трон высокий"`).
3. `src/components/MobileBottomNav.tsx` (594 рядки) — ніде не імпортується, але в `App.tsx:386` досі є мертвий стан `mobileActiveTab`.

### 3.2. Дублювання UI-компонентів, дій і станів
1. **4 конкуруючих інтерфейси каталогу та створення реквізиту**:
   - `QuickAddPopover.tsx` (швидке додавання з лівої панелі);
   - вкладка `'library'` у `PropertyInspector.tsx`;
   - `InventorySidebar.tsx` у `BottomSheetDrawer.tsx` (зі своєю копією `favorites`/`recent` у `localStorage`, власною формою створення реквізиту і вкладкою акторів);
   - inline-модаль створення реквізиту в `App.tsx:3291–3411` (`isMobileCreateSceneryOpen`).
2. **Дублювання перемикача Focus Mode (`workspace.toggleMaximize`)**: кнопка є і в `LeftToolbar.tsx`, і в `TimelineCueManager.tsx`.
3. **2 паралельних контекстних меню на полотні**: вбудований `#stage-object-context-menu` та `QuickRadialMenu.tsx` дублюють одні й ті ж команди (дублювати, повернути +90°, заблокувати, master, колір, видалити, властивості).
4. **Дублювання стану активного інструмента**: `activeTool` (`ActiveToolType`) і `canvasToolMode` в `App.tsx:168–169` синхронізуються вручну.
5. **Дублювання перемикачів шарів**: видимість сітки, меблів, декорацій, тіней, контурів категорій, світла й радіусів прожекторів дублюється між `LeftToolbar` («Вигляд») та `PropertyInspector` («Шари»); `LayerManagementPanel` монтується в трьох різних гілках `PropertyInspector.tsx`.
6. **Розсинхрон гарячих клавіш**:
   - `KeyboardShortcutsModal.tsx` захардкоджений вручну замість читання з `COMMAND_REGISTRY` (пропущені `Space` і `0`, дубльована логіка описів).
   - 7 незалежних `window.addEventListener('keydown')` у різних компонентах без пріоритетного стека `Escape`.
   - `App.tsx` вимикає гарячі клавіші при `< 1024px`, що ламає роботу на iPad / планшетах із фізичною клавіатурою.

### 3.3. Поломка теми (Tailwind v4 Split-Brain + 7 жорстко темних модалок)
- У `src/index.css` підключено `@import "tailwindcss";`, але **відсутній** `@custom-variant dark (&:where(.dark, .dark *));`.
- Через це **23 `dark:*` утилітні класи** (`ImportPlanWizardModal`, `ProductionWizardModal`, `InventorySidebar`, `SafetyAlertsBanner`, `TimelineCueManager`, `QuickSceneSwitcher`, `StageResizeModal`, `StageCanvas`) реагують на системну тему ОС (`prefers-color-scheme`), а не на перемикач теми `theme` у StageCraft Pro.
- Додатково **7 активних модалок** (`AiSceneryPromptModal`, `ChangeoverScheduleModal`, `KeyboardShortcutsModal`, `QuickShiftModal`, `RecoveryPromptModal`, `ScenePassportModal`, `TechnicalRiderModal`) + 2 inline-модалки в `App.tsx` ігнорують `theme` і жорстко прив'язані до `bg-slate-900`, що створює різкий візуальний дисонанс у світлій студійній темі (`#F7F5F1`).

### 3.4. Вплив на продуктивність і перерендери
- Уся логіка проєкту, undo/redo, 12 прапорців модалок і тостів лежать у кореневому `App.tsx`. Відкриття меню чи зміна модального прапорця змушує перераховуватися верхньорівневі об'єкти.
- `StageCanvas` обгорнутий у `React.memo`, але отримує залежні від UI пропси (`isInspectorOpen`, `isQuickAddOpen`) та інлайн-колбеки в сусідніх компонентах (`QuickAddPopover`, `PropertyInspector`), що заважає чистій ізоляції стану.
- Відсутність `React.lazy` на 11 модалках і `BottomSheetDrawer` роздуває стартовий JS-бандл до **1,244.72 kB** (`>2.4×` понад ліміт Vite у 500 kB).

---

## 4. Аудит адаптивності за 6 цільовими роздільностями

| Роздільність | Режим / Клас | Корисна ширина / висота холста (розрахунок) | Виявлені проблеми |
|---|---|---|---|
| **1920×1080** | Desktop Full HD (`lg+`) | `1920 - 46 - 320 = 1554 px` (з інспектором); висота: `1080 - 56 - 56 = 968 px` | Надлишок вільного поля при порожньому виділенні; дублювання кнопок меню й інспектора; темні модалки на світлій темі |
| **1366×768** | Desktop Laptop (`lg+`) | `1366 - 46 - 320 = 1000 px`; висота: `768 - 112 = 656 px` | Коли відкриті `QuickAddPopover` (`360px`) + `PropertyInspector` (`320px`), видима зона між панелями звужується до ~`640 px`; верхня шапка тіснувата для довгих назв сцен |
| **1280×720** | Compact Laptop (`lg+`) | `1280 - 46 - 320 = 914 px`; висота: `720 - 112 = 608 px` | `QuickAddPopover` (max-h `540px`) + `SafetyAlertsBanner` перекривають верхню авансцену/куліси; висота `608px` робить вертикальний скрол інспектора постійним |
| **1024×768** | Landscape Tablet / Boundary `lg` | Рівно на порозі `lg:`. При інспекторі (`320px`) + `LeftToolbar` (`46px`) + `QuickAddPopover` (`360px`) відкрита центральна зона падає до **282 px** | **Критичне перевантаження на брейкпоінті `1024px`**: інспектор краще відкривати як overlay/sheet або зменшувати до `280px` з авто-закриттям `QuickAddPopover` |
| **768×1024** | Portrait Tablet (`md` / `< lg`) | `LeftToolbar` та `Desktop Inspector` сховані (`< 1024px`). Робоча зона `768 × 912 px` | HTML5 `draggable` у `TimelineCueManager` **не працює на touch-екранах**; фізична клавіатура iPad заблокована умовою `< 1024px` |
| **390×844** | Mobile Phone (`< md`) | `390 × ~732 px` | **Вертикальна колізія**: `saveToast` (`bottom-14`) перекриває `#stage-canvas-hud-toolbar` / `#canvas-selection-action-bar`; `SafetyAlertsBanner` + mobile HUD тісняться біля верхнього краю |

---

## 5. Послідовний план реалізації редизайну (5 фаз без переписування з нуля)

### Фаза 0 — Підготовка, очищення мертвого коду та візуальна фіксація *(ВИКОНАНО)*
- Налаштовано `playwright.config.ts`, ізольовану фікстуру `src/tests/fixtures/visualAuditFixture.ts` та спеку `tests/e2e/visual-baseline.spec.ts` (`npm run visual:baseline`); знято **51** базовий скріншот у `screenshots/before/` по всіх 6 роздільностях, темах і модальних вікнах (детальні цифри див. у `BASELINE_METRICS.md`).
- Видалено підтверджений мертвий код без впливу на активні маршрути: `LayersPanel.tsx` (388 рядків), `LibrarySidebar.tsx` (230 рядків), `MobileBottomNav.tsx` (594 рядки) та невикористовуваний стан `mobileActiveTab` у `App.tsx`; перевірено відсутність дублюючої кнопки Focus Mode у `TimelineCueManager.tsx`.
- **Gate**: `npm run lint` (`0` помилок), `npm test` (`28 / 28` наборів), `npm run build` (`1.70 s`, CSS зменшено на `-11.29 kB`).

### Фаза 1 — Єдина тема, UI Context та єдиний Command Dispatcher
- Синхронізувати залишкові 5 модалок із жорсткою темною палітрою (`AiSceneryPromptModal`, `ChangeoverScheduleModal`, `QuickShiftModal`, `ScenePassportModal`, `TechnicalRiderModal`) + inline-діалоги під світлі й темні CSS-змінні `--sc-*`.
- Злити `activeTool` і `canvasToolMode` в єдиний `ActiveTool`.
- Винести модальні стани, тости та layout-настройки у `WorkspaceUiContext` (окремо від `ProductionProject` і `StageCanvas`), прибрати повторні рендери холста при відкритті поповерів/меню.
- Об'єднати 7 клавіатурних слухачів у єдиний `EditorShortcutRouter` з підтримкою `Escape`-стека (модалка → поповер `LeftToolbar` → фокус-режим → виділення) та розблокувати шорткати на планшетах з клавіатурою; генерувати `KeyboardShortcutsModal` безпосередньо з `COMMAND_REGISTRY`.

### Фаза 2 — Декомпозиція `StageCanvas.tsx` (6,885 → модульна архітектура)
- Розділити `StageCanvas.tsx` без зміни геометрії, фізики та SVG-результату:
  - Хуки взаємодії: `useCanvasViewport` (із розумним початковим авто-центруванням сцени замість `pan={0,0}`), `useCanvasDragAndTransform`, `useMarqueeSelection`, `useRulerTool`.
  - Чисті SVG-шари (мемоїзовані): `StageBlueprintSvg`, `StageUnderlaySvg`, `StageSceneryLayerSvg`, `LightingOverlaySvg`, `StageDiffOverlaySvg`, `SmartGuidesOverlaySvg`, `SelectionGizmoSvg`.
  - Контекстні оверлеї: об'єднати вбудоване контекстне меню і `QuickRadialMenu` в єдине контекстно-чутливе меню з командами з `COMMAND_REGISTRY`.

### Фаза 3 — Єдиний каталог, декомпозиція `PropertyInspector` та Code Splitting
- Створити єдиний `SceneryCatalogBrowser` (єдиний індекс каталогу, обраного, недавніх, пошуку та форми створення елемента) і використовувати його в `QuickAddPopover`, `PropertyInspector` та `BottomSheetDrawer`; прибрати дублюючу inline-модаль створення з `App.tsx`.
- Розбити `PropertyInspector.tsx` на чисті підкомпоненти: `ObjectInspectorPanel` (з окремими секціями трансформації, світла, тегів), `GroupInspectorPanel`, `SceneInspectorPanel` (властивості сцени + режисерські/світлові/акторські нотатки при порожньому виділенні), `LayersInspectorPanel` (одне монтування `LayerManagementPanel`), `HistoryInspectorPanel`.
- Впровадити `React.lazy` + `Suspense` для важких модалок і `BottomSheetDrawer`, щоб зменшити стартовий JS-бандл з `1.38 MB` до цільових `≤ 500 kB`.

### Фаза 4 — Адаптація під `1024×768`, планшети та `390×844` + фінальна верифікація
- Виправити `1024×768`: інспектор у компактній ширині або авто-згортання `QuickAddPopover` при відкритті інспектора, щоб мінімальна видима зона холста завжди була `≥ 520 px`.
- Виправити `390×844`: усунути перекриття `ProjectSwitcher` і вкладок `Планшет / Переміни` у шапці, а також рознести по вертикалі `saveToast`, `SafetyAlertsBanner` та `#canvas-selection-action-bar` із врахуванням `safe-area-inset-bottom`.
- Додати pointer/touch drag-and-drop для `TimelineCueManager` (працює на iPad і смартфонах із збереженням авто-нумерації сцен).
- **Фінальний Gate**: 100% проходження `npm test`, `npm run lint`, `npm run build`, замір розміру бандла та візуальне порівняння `screenshots/after` проти `screenshots/before` по всіх 6 роздільностях.

---

## 6. Обов’язкові архітектурні обмеження для Фаз 1–4

1. **Canvas-first**: центральне полотно сцени (`StageCanvas`) завжди займає максимум доступного простору; постійні бічні/нижні хроми мінімізовані та можуть згортатися.
2. **Progressive disclosure & Context-aware UI**: розширені властивості об’єктів і технічні модулі відкриваються лише за контекстом або запитом користувача.
3. **Відсутність постійних технічних розділів**: **Безпека, фізика, навантаження, документи, технічний райдер, партитура, паспорта сцен і розширені налаштування** не повинні мати постійних вкладок чи панелей у шапці/інспекторі й відкриваються виключно за потреби (меню, контекстні індикатори, палітра команд).
4. **Безперервність перевірок безпеки**: фонові обчислення `PhysicsSafetyEngine` та детекція колізій повинні залишатися **постійно активними незалежно від видимості технічних UI-панелей**, а **критичні попередження безпеки (перевантаження конструкцій, вихід за габарити, небезпечні порушення)** ніколи не повинні приховуватися.
5. **Єдиний істинний стан**:
   - Єдине джерело команд (`COMMAND_REGISTRY` + `EditorShortcutRouter`).
   - Єдине джерело стану активного інструмента (`ActiveTool`).
   - Чітке розділення **UI-state** (`WorkspaceUiContext`: модалки, поповери, панелі, тости) та **domain-state** (`ProductionProject`, Undo/Redo, `Master Layer`, `sceneOverrides`).
6. **Незмінність ядра**: заборонено ламати формати даних (`ProductionProject`), геометричний движок (`geometry.ts`), `PhysicsSafetyEngine`, `Master Layer`, `sceneOverrides`, систему збереження (`PersistenceManager`) та серверне API `/api/v1/*`.
7. **Збереження 100% існуючого функціоналу**: кожна функція з `FEATURE_PRESERVATION_MATRIX.md` має залишатися повністю працездатною після кожної фази.
