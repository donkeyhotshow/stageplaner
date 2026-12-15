# 10. Аудит тестового покриття та життєвих сценаріїв (Test Coverage & E2E)

## 1. Аудит існуючого набору автотестів (`src/tests/*.test.ts`)
Усі **20 тестових файлів** розташовані в `src/tests/` і запускаються послідовним ланцюжком через `npm test` (`package.json:13`, 20 викликів `tsx ... && ...`), однак у проєкті відсутній уніфікований фреймворк на кшталт Vitest/Playwright із звітом покриття коду (coverage) та тестами React DOM.

Під час живого прогону 16.11.2026 **усі 20 / 20 файлів завершилися успішно (`exit code 0`)**:

| # | Тестовий файл | Перевірки | Час прогону | Реальність тесту / Зауваження аудиту |
|---|---|---|---|---|
| 1 | `adjacentDistanceGuides.test.ts` | `6` тестів | `1 131 мс` | Тестує реальний алгоритм сусідніх дистанцій (`Geometry`). |
| 2 | `aiSceneryAudit.test.ts` | `38` асертів | `1 020 мс` | Тестує `parseSemanticScenery`, `CollisionEngine`, `computeSceneDifference`. |
| 3 | `alignmentAndDistribution.test.ts` | `11` тестів | `1 163 мс` | `node:test`: перевіряє `alignPlacementsGroup`, `distributePlacementsGroup` та `isLocked`. |
| 4 | `apiEndpoint.test.ts` | `10` асертів | `1 045 мс` | **ІЛЮЗІЯ ПОКРИТТЯ:** тестує локальну копію функції `testEndpointHandler()` замість реального HTTP-сервера Express (`server.ts`). |
| 5 | `apiV1Router.test.ts` | `2` тести | `1 498 мс` | Тестує реальний `createApiV1Router` (HTTP на ефемерному порту). |
| 6 | `changeLog.test.ts` | `3` тести | `1 156 мс` | Тестує `src/utils/changeLog.ts` (історія + відкат об’єкта). |
| 7 | `colorLabelAndTag.test.ts` | `6` асертів | `1 102 мс` | Тестує пакетні кольорові мітки та теги (`ColorTag`). |
| 8 | `dropShadowToggle.test.ts` | `6` тестів | `1 189 мс` | Тестує перемикання `dropShadow`. |
| 9 | `geometryToolsModule.test.ts` | `9` тестів | `1 233 мс` | Тестує `GeometryTools` (дзеркалення, центр по CL, розподіл). |
| 10 | `groupBoundingBoxTransform.test.ts` | `5` тестів | `1 089 мс` | Тестує груповий bbox та `scale/rotate` групи (не ловить баг ігнорування `isLocked` при груповому повороті!). |
| 11 | `lockAndDuplicate.test.ts` | `23` асерти | `1 105 мс` | **РЕІМПЛЕМЕНТАЦІЯ:** визначає локальні хелпери `duplicatePlacements` / `toggleLockPlacements` замість імпорту з `App.tsx`. |
| 12 | `masterScenery.test.ts` | `16` асертів | `1 109 мс` | Тестує `migrateProjectToLatest`, `composeScenePlacements`, `detachMasterObjectForScene`. |
| 13 | `persistenceAndRecovery.test.ts` | `3` тести | `1 291 мс` | **ЛИШЕ МОКИ:** тестує `PersistenceManager` з `createMemoryAsyncBackend` замість реального браузерного IndexedDB / `beforeunload`. |
| 14 | `physicsSafetyEngine.test.ts` | `5` тестів | `1 124 мс` | Тестує `computeStageSafetyReport` (не ловить баг 2+ рівнів помостів, ділення ваги та ігнор `Z` у `ClearanceCheck`). |
| 15 | `planImport.test.ts` | `3` тести | `2 546 мс` | Тестує `svgPlanParser` і `dxfPlanParser` (не перевіряє XSS-обхід `<animate>/<use>` та PDF). |
| 16 | `radialMenuAudit.test.ts` | `25` асертів | `3 056 мс` | **ЧАСТКОВІ ХЕЛПЕРИ:** логіку радіального меню дублює локально, без рендера React DOM. |
| 17 | `scaleAndCollision.test.ts` | `8` тестів | `1 627 мс` | `Group 1` перевіряє локальну арифметику констант; `Group 2` тестує `detectSoftCollisions`. |
| 18 | `smartAlignment.test.ts` | `23` асерти | `1 727 мс` | Імпортує `computeSmartSnap` напряму з UI-файла `StageCanvas.tsx`. |
| 19 | `syncStatus.test.ts` | `4` тести | `1 804 мс` | Тестує функцію статусів `src/utils/syncStatus.ts`. |
| 20 | `zOrderControls.test.ts` | `11` тестів | `1 194 мс` | Тестує операції `zOrder` та сортування шарів. |

### Головні прогалини тестової інфраструктури
1. **Нульове UI/DOM та E2E покриття в репозиторії:** немає жодного тесту з `@testing-library/react` або Playwright/Cypress.
2. **Жодного тесту на критичні UI-модулі:** `App.tsx`, `StageCanvas.tsx` (рендер та pointer-події), `PropertyInspector.tsx`, `ScenePassportModal.tsx`, `TechnicalRiderModal.tsx`, `ChangeoverScheduleModal.tsx`, `pdfPlanRenderer.ts`.
3. **Неперевірена `server.ts` інтеграція з Gemini API та реальним I/O у тестах.**

---

## 2. Жива E2E-верифікація 15 ключових користувацьких сценаріїв (Playwright Chromium, 16.11.2026)

| # | Життєвий сценарій користувача | Результат перевірки | Фактичний спостережений доказ / Дефект |
|---|---|---|---|
| 1 | Перше завантаження та рендер початкової сцени | **`PASS`** | Відобразились `[data-placement-id]` (`6` елементів на Сцені 4), `0` `pageErrors`, `2 347.6 мс` (при блокуванні шрифтів). |
| 2 | Перетягування об’єкта та індикатор `SyncStatus` | **`PASS`** | `#header-sync-status-badge` перейшов: `"Синхронізовано"` -> `"Є зміни"` -> `"Збереження..."` -> `"Синхронізовано"`. |
| 3 | Множинне виділення (`Shift+Click`) і груповий Bounding Box | **`PASS`** | Після `Shift+Click` відображено `"Група: 2 об'єктів"`, групова рамка та інспектор активні. |
| 4 | Пакетне присвоєння колірної мітки та тегу | **`PASS`** | Кнопка тегування видима та застосовує тег (`colorTagApplied: true`), 4 `#inspector-tab-*` присутні. |
| 5 | Скасування і повернення дії (`Undo / Redo`) | **`PARTIAL`** | Працює на поточній сцені (`undoEnabledAfterDrag: true`, `redoEnabledAfterUndo: true`), але при зміні сцени в `App.tsx:540` викликається `resetHistory`. |
| 6 | Перемикання профілів «Режисер» ↔ «Технік» + ClearanceCheck | **`PASS`** | У профілі «Технік» відображено `"Вузькі проходи: 2"` (алгоритм ігнорує висоту `Z`). |
| 7 | Відкриття та закриття довідки гарячих клавіш (`Help`) | **`PASS`** | Модалка відкривається і закривається клавішею `Escape` (`closedByEsc: true`). |
| 8 | Відкриття модалок: Райдер, Паспорт, Розмір, ШІ, Імпорт | **`PARTIAL`** | Усі 5 відкриваються (`opened: true`), але **жодна не закривається клавішею `Escape`** (`closedByEsc: false`). |
| 9 | Перегляд Паспорта сцени та QR-коду | **`FAIL (MOCK)`** | Модалка та SVG відкриваються (`hasQrSvg: true`), але QR є декоративним муляжем (`ScenePassportModal.tsx:37-78`). |
| 10 | AI-генерація декорації (`POST /api/generate-scenery`) | **`PASS`** | Живий HTTP POST `"Дубовий стіл 2 × 1 м"` -> `200 OK` за `3 898.13 мс` через реальний Gemini API; невалідні запити -> `400`. |
| 11 | Серверний REST API (`/api/v1/projects`, `/safety-report`) | **`PASS` (API) / `FAIL` (UI)** | Усі 9 HTTP-запитів відпрацювали коректно, проте SPA до них не підключена. |
| 12 | Збереження активної сцени після перезавантаження (`F5`) | **`FAIL`** | Після перезавантаження додаток жорстко повертає Сцену 4 (`App.tsx:137-139`). |
| 13 | Мобільний сценарій (`390×844` — дотик + `BottomSheetDrawer`) | **`PARTIAL`** | `BottomSheetDrawer` відкривається (`bottomSheetVisible: true`), але `6` перекриттів у шапці, обрізано `4` кнопки, console warning `navigator.vibrate`. |
| 14 | Планшетний сценарій (`1024×768` та `768×1024`) | **`FAIL`** | `QuickSceneSwitcher` перекриває статус-бейдж та перемикачі профілів (`2–4` перекриття); `75–77%` таргетів `<44×44 px`. |
| 15 | Стабільність консолі та JS Runtime | **`PASS`** | `0` неперехоплених винятків `pageerror` (`pageErrors: []`). |
