# 04. Аудит моделей даних та керування станом

## 1. Ключові інтерфейси (`src/types.ts`, `src/types/*.ts`)
- **`ProductionProject` (`src/types.ts:267-287`):** включає `version`, `schemaVersion`, `dimensions: StageDimensions`, `catalog: SceneryItem[]`, `actorsRoster: ActorProfile[]`, `pictures: PictureGroup[]`, `scenes: StageScene[]`, `masterScenery?: StagePlacement[]`, `settings?: StageCraftSettings`, `objectChangeLogs?: Record<string, PlacementChangeLogEntry[]>`, `planUnderlay?: PlanUnderlayConfig`.
- **`SceneryItem` (`src/types.ts:12-33`):** базовий елемент каталогу (`width`, `depth`, `height`, `weight`, `isPlatform`, `platformHeight`, `zElevation`, `isLoadBearing`, `maxLoadKg`, `shape: 'rectangle' | 'circle' | 'line'`, `customSvgPath`, `generatedByAI`, `isImported`).
- **`StagePlacement` (`src/types.ts:63-96`):** екземпляр на планшеті (`x`, `y`, `z`, `rotation`, `scaleX`, `scaleY`, `customWidth`, `customDepth`, `zOrder`, `visible`, `dropShadow`, `isMaster`, `layer`, `sceneOverrides`, `colorLabel`, `tag`, `ignoredSafetyFlags`).
- **`StageCraftSettings` (`src/types/settings.ts:29-65`):** явно версіоновані налаштування (`schemaVersion: 1`, `settingsVersion: 1`) з 4 секціями: `physicsSafety`, `performance`, `mobile`, `persistence`.

## 2. Критичні дефекти в моделях даних та стані

### 2.1. Фрагментація прапорців блокування (`lock` / `locked` / `isLocked`)
У `StagePlacement` (`src/types.ts:74-76`) одночасно співіснують **три** булеві поля блокування. Хоча в коментарі зазначено `isLocked?: boolean; // Primary lock flag`, код по проєкту перевіряє їх непослідовно:
- **Ігнорують `isLocked` (перевіряють лише `p.lock || p.locked`):**
  - `src/App.tsx:1537` та `1592` (видалення об’єктів);
  - `src/utils/geometry.ts:736, 774` (`rotatePlacementsGroup` — групове обертання дозволяє повертати об’єкт, заблокований через `isLocked: true`!);
  - `src/utils/geometry.ts:567` (`computeSceneDifference`);
  - `src/components/StageCanvas.tsx:3329` (перетягування / виділення);
  - `src/components/ScenePassportModal.tsx:342`;
  - `src/components/MobileBottomNav.tsx` (мертвий файл).
- Наслідок: заблокований через панель властивостей (`isLocked: true`) об’єкт може бути помилково повернутий груповим гизмо або видалений.

### 2.2. Пошкодження Master Layer під час Undo/Redo (`src/App.tsx:837-887`)
У `App.tsx` історія (`useHistory`) зберігає знімки активної сцени `StageScene` та окремо синхронізує Master-об’єкти. Під час виконання `handleUndo` / `handleRedo`:
- Властивості відновлених `isMaster`-елементів розпаковуються назад у кореневий масив `project.masterScenery`, але **втрачаються локальні `sceneOverrides` для інших сцен** і не узгоджуються інші сцени, якщо об’єкт був перенесений між `scene` та `master`.
- Крім того, при перемиканні активної сцени (`src/App.tsx:540-544`) викликається `resetHistory(...)`, що **повністю стирає стек Undo/Redo** попередньої сцени.

### 2.3. Конфлікти та пропуски в ChangeLog (`src/utils/changeLog.ts`, `src/App.tsx`)
- У `App.tsx:1818-1832` (`handleRotateSelected`) оновлення проєкту передає новий кут `rotation`, але **відкидає перерахований `z`**, якщо об’єкт обертали чи змінювали поверх помосту.
- Логування в `objectChangeLogs` (`src/utils/changeLog.ts`) працює вибірково: групові операції (`rotate`, `align`, `distribute`, `duplicate`, `delete`, `lock`) та переміщення стрілками клавіатури (`nudge`) **не записуються** до `objectChangeLogs`, через що кнопка відкату конкретного об’єкта в `PropertyInspector` дає неповну історію.

### 2.4. Дублювання та локалізаційна неузгодженість дефолтного каталогу (`src/data/defaultCatalog.ts`)
- У `STANDARD_CATALOG` присутні дублікатні позиції з однаковими назвами, але різними ID (наприклад, `'Трон'` під `item-throne` і `sc-throne`).
- Назви предметів та сцен змішані російською та українською мовами: у `STANDARD_CATALOG` трапляються `'Дубовый стол'`, `'Ковёр (красный)'`; `SCENE_1..3` описано російською, тоді як `SCENE_4..5` — українською.
- Помилка початкових координат у `THRONE_HALL_PROPS` (`src/data/defaultCatalog.ts:1274`): об’єкт `inst-table-oak` розміщений на підлозі планшета, але має `z: 0.78` (завищений у повітрі на рівні своєї висоти).
- `InventorySidebar.tsx:70, 80` ініціалізує `stagecraft_favorites` та `stagecraft_recent_items` у `localStorage` неіснуючими ID (`item-table-wood-1`, `item-chair-wood-1`, `item-platform-2x1`), тоді як у `STANDARD_CATALOG` вони мають префікс `sc-*`.

### 2.5. Відсутність режиму Read-Only у UI
У `ProductionProject` є поле `readOnly?: boolean` (`src/types.ts:281`), однак UI `App.tsx`, `StageCanvas.tsx` та `PropertyInspector.tsx` не блокують мутації при `project.readOnly === true` глобально на рівні інтерфейсу.
