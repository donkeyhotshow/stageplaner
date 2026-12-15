# 02. Повна інвентаризація можливостей продукту (Feature Inventory)

Умовні статуси верифікації:
- **`VERIFIED`** — реалізовано в коді та підтверджено автотестом або живою перевіркою в браузері/API (16.11.2026).
- **`IMPLEMENTED`** — повністю реалізовано в коді без окремого E2E-прогону саме цього пункту або з дрібними зауваженнями.
- **`PARTIAL`** — працює частково, має обмеження або непокриті edge-кейси.
- **`BROKEN`** — має функціональний дефект, що спотворює результат.
- **`UNREACHABLE`** — код/компонент існує в репозиторії, але в UI відсутній шлях його активації.
- **`MOCK`** — декоративна імітація замість реальної специфікації.
- **`MISSING`** — функція відсутня у продукті, попри очікування індустрії або підготовчі поля в типах.

## 1. Робочий простір, навігація та профілі
| Модуль / Функція | Призначення | Точка входу (файл / рядок) | Статус | Примітка / Доказ |
|---|---|---|---|---|
| **Шапка додатка та назва вистави** | Верхній бар 64 px: лого, швидкий вибір сцени, бейдж синхронізації, профіль, Undo/Redo, меню, Експорт | `src/App.tsx:2218-2615` | **`PARTIAL`** | На desktop (1280–1920px) бездоганно; на планшетах/мобільних (`<=1024px`) перекривається з `QuickSceneSwitcher`, на `<=390px` кнопка «Експорт» обрізається. |
| **Перемикач профілів («Режисер» / «Технік»)** | Зміна робочого фокусу та автоматичне увімкнення технічних шарів / банера безпеки | `src/App.tsx:561, 2360-2380` | **`VERIFIED`** | Клік перемикає `userProfile`, активує `sceneryLabels`, показує кнопку «Перевірити прохідність». |
| **Швидкий перемикач картин (`QuickSceneSwitcher`)** | Перехід між сценами, групування по картинах (`PictureGroup`), перегляд часу переходу | `src/components/QuickSceneSwitcher.tsx:1-301` | **`PARTIAL`** | Працює функціонально, але на ширині `<=1024px` перекриває сусідні елементи хедера. |
| **Майстер нової вистави (`ProductionWizardModal`)** | Покроковий візард створення нової вистави | `src/components/ProductionWizardModal.tsx`, `App.tsx:3052` | **`UNREACHABLE`** | `setIsWizardOpen(true)` ніде в коді не викликається — вікно неможливо відкрити з UI. |
| **Модалка підтвердження скидання (`isResetConfirmOpen`)** | Підтвердження скидання проєкту до демо | `src/App.tsx:3118-3162` | **`UNREACHABLE`** | `setIsResetConfirmOpen(true)` не прив’язано до жодної кнопки. |
| **Мобільне створення реквізиту (`isMobileCreateSceneryOpen`)** | Діалог швидкого створення декорації на мобільному | `src/App.tsx:3165-3274` | **`UNREACHABLE`** | `setIsMobileCreateSceneryOpen(true)` ніде не викликається. |
| **Світла / Темна тема інтерфейсу** | Перемикач оформлення (`light` / `dark`) | `src/App.tsx:203, 2532` | **`IMPLEMENTED`** | Підтримує обидві теми; світла тема `#F7F5F1` активна за замовчуванням. |
| **Стійкість обраної сцени при перезавантаженні** | Збереження останньої відкритої сцени між сесіями | `src/App.tsx:137-139` | **`BROKEN`** | Завжди стартує з `project.scenes[3]` (Сцена 4) замість збереженого `currentSceneId`. |
| **Мобільна шторка інспектора (`BottomSheetDrawer`)** | Свайп-дровер для властивостей та дій на мобільних екранах | `src/components/BottomSheetDrawer.tsx:1-817` | **`VERIFIED`** | На `390×844` відкривається по кліку на об’єкт (`bottomSheetVisible: true`). |
| **Застарілі бічні/мобільні панелі** | `MobileBottomNav`, `LayersPanel`, `LibrarySidebar` | `src/components/{MobileBottomNav,LayersPanel,LibrarySidebar}.tsx` | **`UNREACHABLE`** | 1 176 LOC мертвого коду без жодного імпорту в проєкті. |

## 2. Сценічний холст (`StageCanvas.tsx`), навігація та гизмо
| Модуль / Функція | Призначення | Точка входу | Статус | Примітка / Доказ |
|---|---|---|---|---|
| **Театральна сітка CL / PL / Z (у метрах)** | Центр сцени (`CL = 0 м`), портал (`PL = 0 м`), авансцена, кишені, ар’єрсцена, лінійки | `src/components/StageCanvas.tsx`, `src/types.ts:45-61` | **`VERIFIED`** | Масштаб `50 px/м`, динамічні мірні лінійки по краях планшета. |
| **Pan / Zoom / Скидання виду / Міні-карта** | Навігація коліщатком, перетягуванням, огляд сцени | `StageCanvas.tsx`, SVG minimap | **`VERIFIED`** | Нижній HUD-док дає Zoom +/-/Fit; на `<430px` док обрізається по краях. |
| **Одинарне та множинне виділення (Click, Shift+Click, Marquee)** | Виділення об’єктів, акторів та рамкове виділення (ласо) | `StageCanvas.tsx` | **`VERIFIED`** | Підтримує `shift` та прямокутник виділення; `groupBoundingBoxTransform.test.ts` PASS. |
| **Груповий Bounding Box (масштаб + обертання групи)** | Єдина рамка навколо >=2 виділених об’єктів | `StageCanvas.tsx`, `src/utils/geometry.ts:736-815` | **`PARTIAL`** | 5 unit-тестів PASS, E2E OK; `rotatePlacementsGroup` ігнорує `isLocked`, а в `StageCanvas.tsx:1346,1362` є подвійний виклик `computeGroupSmartSnap`. |
| **SmartSnap та сусідні відстані (`AdjacentDistanceGuides`)** | Магнітні лінії вирівнювання та індикація відстані в метрах до сусідів | `StageCanvas.tsx`, `smartAlignment.test.ts`, `adjacentDistanceGuides.test.ts` | **`VERIFIED`** | 23 + 6 асертів PASS; `getPlacementBounds` (`StageCanvas.tsx:114`) не враховує `scaleX`/`scaleY`. |
| **Вимірювальна лінійка (Ruler)** | Клік-і-тягни вимір відстані та кута між двома точками на сцені | `StageCanvas.tsx`, HUD | **`IMPLEMENTED`** | Доступна в нижньому доці інструментів. |
| **Швидке радіальне та контекстне меню** | Швидкі дії біля курсора (`QuickRadialMenu`, ПКМ-меню) | `QuickRadialMenu.tsx`, `StageCanvas.tsx:4980-5070` | **`PARTIAL`** | 25 тестів у `radialMenuAudit.test.ts`; у ПКМ-меню (`StageCanvas.tsx:4993,5039`) дублюється кнопка `id="menu-btn-duplicate"`. |
| **Інструменти геометрії та Z-Order** | Вирівнювання, розподіл, симетрія CL, drag&drop Z-Order | `GeometryTools.tsx`, `LayerManagementPanel.tsx` | **`VERIFIED`** | 20 тестів (`alignmentAndDistribution`, `geometryToolsModule`, `zOrderControls`) PASS. |
| **Тіні об’єктів (`dropShadow`) та Прозорість** | Вмикання/вимикання тіней і прозорості декорацій | `PropertyInspector.tsx`, `dropShadowToggle.test.ts` | **`VERIFIED`** | 6 тестів PASS; CSS `drop-shadow()` перевантажує SVG на сценах 250+. |

## 3. Інспектор, каталог, організація, таймлайн, фізика, AI та API
| Модуль / Функція | Призначення | Точка входу | Статус | Примітка / Доказ |
|---|---|---|---|---|
| **Інспектор (`PropertyInspector` — 4 вкладки)** | Вкладки «Об’єкт», «Шари», «Бібліотека», «Історія» | `src/components/PropertyInspector.tsx:1-1892` | **`VERIFIED`** | Усі 4 `#inspector-tab-*` підтверджені в DOM. Пресети матеріалів (рядки 100–107) залишилися англійською. |
| **Колірні мітки та групові теги (`ColorTagOrganizerCard`)** | Пакетне присвоєння кольорової мітки та тега | `ColorTagOrganizerCard.tsx`, `colorLabelAndTag.test.ts` | **`VERIFIED`** | Підтверджено тестами (6 асертів) та кліком у Chromium (`colorTagApplied: true`). |
| **Бібліотека та каталог (`InventorySidebar`)** | Категорії реквізиту (`STANDARD_CATALOG`), пошук, обране, недавні | `InventorySidebar.tsx:1-808`, `defaultCatalog.ts` | **`PARTIAL`** | Початкові ID обраного (`lines 70, 80`) посилаються на відсутні ID `item-*`; дублікати та мікс RU/UK. |
| **Історія змін об’єкта (`ChangeLog`)** | Перегляд історії змін об’єкта та точковий відкат | `src/utils/changeLog.ts`, `changeLog.test.ts` | **`PARTIAL`** | 3 тести PASS, але групові операції та `nudge` не пишуться до `objectChangeLogs`. |
| **Глобальні Undo / Redo (`useHistory`)** | Історія дій (до 40 кроків) на Ctrl+Z / Ctrl+Y | `hooks/useHistory.ts`, `App.tsx:540, 837-887` | **`BROKEN`** | Скидається (`resetHistory`) при зміні сцени; відкат `Master` пошкоджує `sceneOverrides` інших сцен. |
| **Блокування об’єктів (`isLocked` / `locked` / `lock`)** | Заборона випадкового перетягування, обертання чи видалення | `types.ts:74-76`, `App.tsx:1537`, `geometry.ts:736` | **`BROKEN`** | 3 неузгоджені поля; групове обертання та видалення ігнорують `isLocked: true`. |
| **Режим «Лише перегляд» (`readOnly`)** | Поле `ProductionProject.readOnly` | `src/types.ts:281` | **`MISSING`** | UI не блокує редагування при `readOnly: true`. |
| **Таймлайн, Diff & Ghosts, Анімація переходу** | Картини/сцени, привиди попередньої сцени, програвання переміни | `TimelineCueManager.tsx`, `geometry.ts:430, 604` | **`PARTIAL`** | `lerpAngle` крутить `350° -> 10°` на `-340°`; diff показує `350°`. |
| **Актори та траєкторії (`waypoints`)** | Розстановка трупи, напрямок погляду, проміжні точки | `src/types.ts:106-148`, `StageCanvas.tsx` | **`IMPLEMENTED`** | Візуалізуються на сцені з підписами та шляхами. |
| **Анти-колізія OBB/SAT (`CollisionEngine`)** | Виявлення перетинів та авто-розведення | `CollisionEngine.ts:1-298`, `scaleAndCollision.test.ts` | **`PARTIAL`** | Працює до ~150 об’єктів (`218.3 мс` при 1000); ігнорує `customWidth`/`customDepth`. |
| **Фізика безпеки (`PhysicsSafetyEngine`)** | Навантаження на станки, ліміти маси/висоти `Z`, межі | `PhysicsSafetyEngine.ts:1-571` | **`PARTIAL`** | Лише 1 рівень опор, `break` на 1-й опорі, кеш без маси каталогу, `ClearanceCheck` без `Z`. |
| **AI-генератор декорацій (`/api/generate-scenery`)** | Створення елемента каталогу за описом через Gemini / fallback | `AiSceneryPromptModal.tsx`, `server.ts`, `aiSceneryParser.ts` | **`VERIFIED`** | Живий виклик `200 OK` за `3 898 мс`; `38` асертів PASS. Немає auth/rate-limit. |
| **Імпорт планів SVG / PDF / DXF / Raster** | Підкладка та векторне розпізнавання об’єктів | `src/import/*`, `ImportPlanWizardModal.tsx` | **`PARTIAL`** | SVG-санітайзер обходиться (XSS); DXF без `INSERT`; PDF лише растр. |
| **Паспорт сцени (`ScenePassportModal`) та QR-код** | Друковане креслення + координатна таблиця + QR-бейдж | `src/components/ScenePassportModal.tsx:37-78` | **`MOCK`** | Рядки `37-78` малюють декоративний несканований QR-муляж. |
| **Технічний райдер та Графік перемін (CSV/TSV)** | Монтировочний план, список обладнання, імпорт/експорт | `TechnicalRiderModal.tsx`, `ChangeoverScheduleModal.tsx` | **`PARTIAL`** | Не враховує `masterScenery`; CSV без екранування лапок + Formula Injection. |
| **Прямий експорт PNG / SVG з холста** | `handleExportStageSvg`, `handleExportStagePng` | `src/App.tsx:2152, 2172` | **`UNREACHABLE`** | Функції написані, але не підключені до кнопок. |
| **Гібридне збереження + Crash Recovery** | `localStorage` + `IndexedDB` + знімки + `SyncStatus` | `persistenceManager.ts`, `useCrashRecovery.ts` | **`PARTIAL`** | Бейдж синхронізації працює; `beforeunload` безумовно викликає `markSessionClean`. |
| **REST API `/api/v1/*` (CRUD + safety-report)** | Файлове збереження у `.data/projects.json` | `src/server/apiV1Router.ts:1-228` | **`VERIFIED` (API) / `MISSING` (UI)** | 9/9 HTTP-запитів OK (`3–22 мс`), проте UI не звертається до `/api/v1/*`. |
