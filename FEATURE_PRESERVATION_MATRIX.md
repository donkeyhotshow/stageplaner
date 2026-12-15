# FEATURE PRESERVATION MATRIX — StageCraft Pro

> Статус документа: **Pre-Redesign Baseline (Audit Phase)**  
> Назначение: Гарантувати **100% збереження існуючої функціональності**, форматів даних, локалізації (українська), гарячих клавіш, фізичної безпеки, експорту та API при поетапному редизайні UI/UX.

---

## 1. Редактори, інструменти холста та геометрія (`StageCanvas` + `geometry.ts`)

| Функція | Поточне місце реалізації | Стан / Залежності | Цільове місце після редизайну | Регресійний контроль |
|---|---|---|---|---|
| 2D SVG-планшет сцени (авансцена, дзеркало, кишені, ар'єрсцена, CL/PL осі) | `src/components/StageCanvas.tsx` | `project.dimensions`, `theme` (`light`/`dark`) | `StageViewportShell` + `StageGridSvg` (ізольований мемоїзований шар) | `scaleAndCollision.test.ts`, візуальний знімок |
| Інструмент «Вибір і переміщення» (`V`) + мульти-виділення Shift/Ctrl | `StageCanvas.tsx`, `App.tsx`, `commandRegistry.ts` (`tool.select`) | `selectedIds`, єдиний `activeTool` | `EditorToolContext` (`tool.select`) + `LeftToolbar` | E2E drag/multi-select тест |
| Виділення рамкою (`M`) (Marquee selection: inclusive / toggle) | `StageCanvas.tsx`, `geometry.ts` (`normalizeMarqueeRect`, `findPlacementsInMarqueeRect`) | `tool.marquee`, `Shift` merge | `useMarqueeSelection` hook + `MarqueeOverlaySvg` | `marqueeSelection.test.ts` (100% pass) |
| Панорамування (`H`) і Pinch/Wheel Zoom + Fit-to-screen (`0`) + Reset 100% | `StageCanvas.tsx`, `commandRegistry.ts` (`tool.pan`, `view.*`) | Локальний `zoom`, `pan`, `isPanning` | `CanvasViewportContext` + `ZoomControlsHud` | Тест зуму на `1280×720` та `390×844` |
| Вимірювальна лінійка (`U`) (2 точки, метри, дельта X/Y, кут) | `StageCanvas.tsx` (`rulerPoints`), `LeftToolbar.tsx` | `tool.ruler` | `useRulerTool` + `RulerOverlaySvg` | Тест вимірювання координат |
| Розумні магнітні напрямні (CL, PL, краї об'єктів, рівні інтервали) | `StageCanvas.tsx` (`computeSmartGuides`), `geometry.ts` (`computeAdjacentDistanceGuides`) | `layers.smartGuides`, `dimensions.gridStep` | `src/utils/smartGuides.ts` + `SmartGuidesOverlaySvg` | `smartAlignment.test.ts`, `adjacentDistanceGuides.test.ts` |
| Груповий Bounding Box (поворот, пропорційний/вільний resize групи) | `StageCanvas.tsx`, `geometry.ts` (`getGroupBoundingBox`, `computeGroupRotationUpdates`, `computeGroupResizeUpdates`) | `selectedIds.length > 1` | `GroupTransformOverlaySvg` + `GeometryTools` в `PropertyInspector` | `groupBoundingBoxTransform.test.ts` |
| Вирівнювання та розподіл групи (6 align + 2 distribute) | `GeometryTools.tsx`, `geometry.ts` (`alignPlacementsGroup`, `distributePlacementsGroup`) | `selectedIds.length >= 2` | `PropertyInspector` (секція «Геометрія групи») | `alignmentAndDistribution.test.ts`, `geometryToolsModule.test.ts` |
| Точний зсув стрілками (нуджинг: `0.1 м` та `Shift + Arrow` на крок сітки) | `App.tsx` (`handleKeyDown`), `commandRegistry.ts` (`nudge`) | `selectedIds`, `!isLocked`, `dimensions.gridStep` | Глобальний `CommandDispatcher` (`EditorShortcutRouter`) | `commandRegistry.test.ts` + клавіатурний тест |
| Блокування (`L`), дублювання (`Ctrl+D` +0.4м), поворот `+90°` (`R`), видалення (`Del`) | `App.tsx`, `StageCanvas.tsx`, `PropertyInspector.tsx`, `QuickRadialMenu.tsx` | `withNormalizedLock`, `isPlacementLocked` | Єдині екшени в `CommandRegistry` + контекстне меню / інспектор | `lockAndDuplicate.test.ts` |
| Контроль Z-порядку (Z-order stack: на передній/задній план, крок вгору/вниз, drag reorder) | `LayerManagementPanel.tsx`, `PropertyInspector.tsx`, `geometry.ts` (`adjustPlacementZOrder`) | `zOrder` в `StagePlacement` | `PropertyInspector` (вкладка «Шари») | `zOrderControls.test.ts` |
| Фізична висота Z, несучі станки (`isPlatform`) та 2D-тіні (`dropShadow`) | `App.tsx` (`calculatePhysicalZ`), `geometry.ts` (`computePlacementDropShadowFilter`), `StageCanvas.tsx` | `layers.dropShadows`, `placement.dropShadow` | `StageSceneryLayerSvg` + `PropertyInspector` (Z-висота / Тінь) | `dropShadowToggle.test.ts` |
| Базовий стаціонарний шар (Master Layer) + локальні перевизначення та від'єднання (Detach) | `App.tsx`, `migration.ts` (`normalizeProjectMasterScenery`, `composeScenePlacements`, `detachMasterObjectForScene`), `StageCanvas.tsx` | `project.masterScenery`, `placement.isMaster` | `MasterSceneryModal` / Inline Warning Card + `PropertyInspector` | `masterScenery.test.ts` |

---

## 2. Світлові зони, колізії, фізика безпеки та режими перегляду

| Функція | Поточне місце реалізації | Стан / Залежності | Цільове місце після редизайну | Регресійний контроль |
|---|---|---|---|---|
| Шар світлових приладів (прожекторів): світлові плями та перетини з реквізитом | `lightingZones.ts`, `StageCanvas.tsx`, `PropertyInspector.tsx`, `LeftToolbar.tsx` | `layers.lighting` (клавіша `6`), `element.category === 'lighting'` | `LightingOverlaySvg` + блок «Параметри прожектора» в `PropertyInspector` | `lightingZones.test.ts` (36/36 pass) |
| Радіуси освітлення (напівпрозорі кола, авто-оновлення при русі/повороті, зони перекриття) | `lightingZones.ts` (`getSpotlightRadiusSpec`, `computeLightingRadiusOverlaps`), `StageCanvas.tsx` | `layers.lightingRadius` (клавіша `7`), `lightRadius`, `lightBeamOffset` | `LightingOverlaySvg` + `LeftToolbar` («Вигляд») + `PropertyInspector` | `lightingZones.test.ts` |
| М'які колізії та авто-розведення об'єктів («Розвести перекриття») | `CollisionEngine.ts` (`detectSoftCollisions`), `geometry.ts` (`findNearestFreePosition`), `StageCanvas.tsx` | `collidingIds`, `edit.separateCollision` | `SelectionActionBar` / `ContextMenu` / `PropertyInspector` | `scaleAndCollision.test.ts` |
| Фізичний двигун безпеки (перегруз станків кг, макс. висота Z, вихід за планшет, загальне навантаження) | `PhysicsSafetyEngine.ts` (`computeStageSafetyReport`, `guardPlacementLimit`), `SafetyAlertsBanner.tsx`, `StageResizeModal.tsx` | `safetyReport`, `appSettings.physicsSafety`, `ignoredSafetyFlags` | `SafetyAlertsBanner` (компактна версія без перекриття тулбарів) + `PropertyInspector` | `physicsSafetyEngine.test.ts` |
| Кольорові контури за категорією (`categoryOutlines`) та видимість по категоріях | `layerVisibility.ts`, `PropertyInspector.tsx`, `StageCanvas.tsx` | `layers.categoryOutlines`, `layers.categoryOutlineColors`, `layers.categoryVisibility` | `PropertyInspector` (вкладка «Шари») + швидкі тумблери в `LeftToolbar` → «Вигляд» | `categoryOutlines.test.ts` |
| Кольорові мітки (`colorLabel`) та організаційні теги (`tag`) з груповим вибором | `ColorTagOrganizerCard.tsx`, `PropertyInspector.tsx` | `placement.colorLabel`, `placement.tag` | `PropertyInspector` (вкладка «Об'єкт») | `colorLabelAndTag.test.ts` |
| Профілі перегляду «Режисер» (`1`) vs «Технік» (`2`) | `App.tsx`, `Header` → Меню, `commandRegistry.ts` | `profile`, `localStorage('stagecraft_user_profile')` | Компактний перемикач у Top Header або View Popover + хоткеї `1` / `2` | Тест перемикання шарів при зміні профілю |
| Теми «Світла студія» (`#F7F5F1`) та «Темний театр» (`#141210`) | `App.tsx`, `index.css`, компоненти (`theme` prop) | `theme`, `localStorage('stagecraft_theme')` | Єдині CSS-змінні + Tailwind v4 `@custom-variant dark` (фікс всіх 7 темних модалок) | Візуальний тест Light/Dark у всіх модалках |

---

## 3. Сцени, таймлайн, переходи та режисерські нотатки

| Функція | Поточне місце реалізації | Стан / Залежності | Цільове місце після редизайну | Регресійний контроль |
|---|---|---|---|---|
| Авто-нумерація сцен при створенні, дублюванні, видаленні, drag-and-drop перестановці | `sceneNumbering.ts`, `App.tsx`, `TimelineCueManager.tsx` | `project.scenes`, `project.pictures` | `TimelineCueManager` (desktop + touch pointer DnD) | `sceneNumbering.test.ts` |
| Анімоване відтворення переходу між сценами (`Space`), скрабінг і Easing | `App.tsx` (`isPlaying`, `playbackProgress`, `applyEasing`), `TimelineCueManager.tsx` | `durationSec`, `easing` | `TimelineCueManager` + `FocusMode` міні-плеєр | Тест анімації переходу Scene N → N+1 |
| Блокування/розблокування окремих сцен + контекстне меню сцени | `TimelineCueManager.tsx` (`locked`, перейменування, дублювання, видалення) | `scene.locked`, `onUpdateScene` | `TimelineCueManager` (єдине меню на правий клік / `⋯`) | Перевірка захисту від редагування заблокованої сцени |
| Режим «Показати зміни» (Diff Mode: ghost попередньої сцени + вибір сцени порівняння) | `App.tsx` (`sceneDiff`, `compareSceneId`), `StageCanvas.tsx`, `TimelineCueManager.tsx` | `layers.showChanges`, `layers.showOnlyChanges` | `TimelineCueManager` + `StageDiffOverlaySvg` | Тест diff між довільними сценами |
| Покрокова перестановка (`QuickShiftModal`) та зведений графік перемін (`ChangeoverScheduleModal`) | `QuickShiftModal.tsx`, `ChangeoverScheduleModal.tsx`, `diffGrouping.ts` | `sceneDiff`, `project.scenes` | `React.lazy` модальні вікна (відкриття з Меню або Таймлайну) | Тест групування перемін |
| Текстові нотатки кожної сцени (режисерські, світло, актори, монтувальники) | `ScenePassportModal.tsx`, `PropertyInspector.tsx`, `sceneNotes.ts` | `directorNotes`, `lightingNotes`, `actorNotes`, `crewNotes` | `PropertyInspector` (режим «Сцена», коли нічого не виділено) + `ScenePassportModal` | `sceneNotes.test.ts` |
| Журнал змін по кожному об'єкту (`objectChangeLogs`) з відкатом (`revertPlacementWithLog`) | `changeLog.ts`, `PropertyInspector.tsx` (вкладка «Історія») | `scene.objectChangeLogs`, `undo/redo` (`useHistory`) | `PropertyInspector` (вкладка «Історія») | `changeLog.test.ts` |

---

## 4. Каталог, ШІ-генерація, імпорт планів, експорт і збереження

| Функція | Поточне місце реалізації | Стан / Залежності | Цільове місце після редизайну | Регресійний контроль |
|---|---|---|---|---|
| Пошук, фільтр по категоріях, обране (`★`), останні додані, створення кастомного елемента | `QuickAddPopover.tsx`, `PropertyInspector.tsx` (`library`), `InventorySidebar.tsx`, `App.tsx` (inline mobile) | `project.catalog`, `localStorage` (`favorites`/`recent`) | **Єдиний `SceneryCatalogBrowser`** (використовується в `QuickAddPopover`, вкладці `PropertyInspector` та `BottomSheetDrawer`) | Тест додавання та фільтрації каталогу без дублювання |
| ШІ-генератор реквізиту та декорацій (Gemini API + семантичний fallback) | `AiSceneryPromptModal.tsx`, `aiSceneryParser.ts`, `server.ts` (`POST /api/generate-scenery`) | API маршрут, `SceneryItem` | `React.lazy(() => import('./AiSceneryPromptModal'))` | `aiSceneryAudit.test.ts`, `apiEndpoint.test.ts` |
| Майстер нової вистави (створення проєкту, сцен, картин, акторів) | `ProductionWizardModal.tsx` | `INITIAL_PRODUCTION` шаблон | `React.lazy` модаль з Top Header | Тест створення нового проєкту |
| Імпорт підкладки та векторних сутностей плану сцени (SVG / PDF / DXF) | `ImportPlanWizardModal.tsx`, `svgPlanParser.ts`, `pdfPlanRenderer.ts`, `dxfPlanParser.ts` | `project.planUnderlay`, `pdfjs-dist` | `React.lazy` модаль + `PlanUnderlaySvg` | `planImport.test.ts` |
| Налаштування габаритів планшета, пресетів сцен і порогів фізики | `StageResizeModal.tsx` | `project.dimensions`, `settings.physicsSafety` | `React.lazy` модаль з Меню / Інспектора | Тест зміни пресету та масштабу |
| Експорт Паспорта сцени (PDF / Друк / SVG / PNG + QR + нотатки) | `ScenePassportModal.tsx` | `project`, `currentScene`, `onUpdateScene` | `React.lazy` модаль з кнопки «Експорт» / «Паспорт» | `sceneNotes.test.ts` + перевірка експорту |
| Партитура та Технічний райдер + JSON Імпорт / Експорт проєкту | `TechnicalRiderModal.tsx` | `project` JSON | `React.lazy` модаль з Меню | Тест JSON import/export roundtrip |
| Локальне збереження, IndexedDB, Crash Recovery та серверна синхронізація | `persistenceManager.ts`, `indexedDbStore.ts`, `useCrashRecovery.ts`, `RecoveryPromptModal.tsx`, `remoteWorkspaceSync.ts`, `syncStatus.ts`, `apiV1Router.ts` | `stagecraft_production_v2`, `.data/projects.json`, `/api/v1/*` | Без змін форматів даних; статус синхронізації у Top Header | `persistenceAndRecovery.test.ts`, `syncStatus.test.ts`, `apiV1Router.test.ts` |
| Режим максимального робочого простору (`F` / `Z` + Edge Peek) | `App.tsx`, `useWorkspaceLayout.ts`, `QuickSceneSwitcher.tsx`, `LeftToolbar.tsx`, `TimelineCueManager.tsx` | `isMaximizedWorkspace` (`localStorage`) | Єдина кнопка у `LeftToolbar` (без дублювання у `TimelineCueManager`) + `F` / `Esc` | Тест входу/виходу та edge-peek |
| Довідник гарячих клавіш (`?`) | `KeyboardShortcutsModal.tsx`, `commandRegistry.ts` | `COMMAND_REGISTRY` | Генерація списку автоматично з `COMMAND_REGISTRY` + тема `light`/`dark` | `commandRegistry.test.ts` |
