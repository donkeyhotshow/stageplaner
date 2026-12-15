# 03. Аудит архітектури та зв’язків

## 1. Архітектурний профіль системи
StageCraft Pro реалізований як **монолітний React SPA + тонкий локальний Express-сервер**:
- **Клієнтська частина (`src/`):** виконує практично всю бізнес-логіку — рендеринг SVG-холста, обчислення OBB/AABB колізій, фізичні розрахунки `PhysicsSafetyEngine`, парсинг імпорту SVG/DXF/PDF, керування станом Undo/Redo, історією змін (`objectChangeLogs`) та збереженням у `localStorage` + `IndexedDB`.
- **Серверна частина (`server.ts`, `src/server/apiV1Router.ts`):** у dev-режимі монтує `vite.middlewares`, надає API-маршрути `/api/generate-scenery` та `/api/v1/*` із записом у локальний JSON-файл `.data/projects.json`.
- **Критична архітектурна розірваність:** фронтенд **жодного разу не звертається до `/api/v1/*`** (перевірено `grep` по всьому `src/`). Реальна інтеграція клієнт↔сервер існує лише для єдиного ендпойнта `POST /api/generate-scenery` (`src/components/AiSceneryPromptModal.tsx`). Статус-бейдж у шапці `#header-sync-status-badge` (`src/utils/syncStatus.ts`) відображає виключно стан запису в локальний `localStorage`, а не мережеву синхронізацію.

## 2. Антипатерни та структурні вузькі місця
1. **God Components (`App.tsx` — 3 295 рядків, `StageCanvas.tsx` — 5 434 рядки, `PropertyInspector.tsx` — 1 892 рядки):**
   - `App.tsx` утримує одночасно понад 30 `useState`/`useRef`, усю бізнес-логіку мутацій, експорт, Undo/Redo, crash recovery та рендеринг модальних вікон.
   - `StageCanvas.tsx` поєднує SVG-рендеринг сцени, логіку pointer-подій (pan/zoom, drag, marquee, resize, rotate, group transform), алгоритми smart-snap, малювання мінікарти, контекстного меню та тулбарів.
2. **Мертвий та дубльований код (підтверджено пошуком імпортів по `src/`):**
   - Невикористані компоненти (1 176 рядків): `src/components/MobileBottomNav.tsx` (590 LOC), `src/components/LayersPanel.tsx` (353 LOC), `src/components/LibrarySidebar.tsx` (230 LOC).
   - Недосяжні модальні стани в `App.tsx`: `isWizardOpen` (`ProductionWizardModal`, рядок 3052), `isResetConfirmOpen` (рядок 3118), `isMobileCreateSceneryOpen` (рядок 3165) не мають жодного UI-тригера для встановлення в `true`.
   - Мертві функції експорту: `handleExportStageSvg` (`App.tsx:2152`) та `handleExportStagePng` (`App.tsx:2172`) ніде не викликаються.
   - Дублювання бізнес-логіки між клієнтом та сервером: `computeStageSafetyReport` викликається локально в клієнті та дублюється як серверний endpoint `/api/v1/projects/:id/safety-report`.
3. **Застарілі приховані залежності та протікання абстракцій:**
   - `StageCanvas.tsx` експортує чисті математичні функції `computeSmartSnap`, `computeGroupSmartSnap` та `getPlacementBounds` прямо з UI-компонента, через що UI-файл імпортується навіть у headless-тестах (`smartAlignment.test.ts:1`).
   - У `StageCanvas.tsx:1346` та `1362` функція `computeGroupSmartSnap` викликається двічі на один рух миші, причому результат першого виклику на рядку 1346 перезаписується/ігнорується.

---

## 3. Архітектурні діаграми (Mermaid)

### Діаграма 1: Системний контекст (System Context)
```mermaid
flowchart LR
    Director["Режисер / Сценограф\n(Браузер Desktop / Mobile)"] -->|"Планування, мізансцени,\nанімація, експорт"| SPA["StageCraft Pro SPA\n(React 19 + SVG StageCanvas)"]
    Technician["Технік / Монтувальник\n(Профіль 'Технік')"] -->|"Райдер, навантаження,\nгабарити, проходи"| SPA
    SPA -->|"Синхронний запис (240 мс)"| LS["localStorage\n(stagecraft_production_v2 + DirtySession)"]
    SPA -->|"Асинхронні знімки (90 с / критичні дії)"| IDB["IndexedDB\n(StageCraftProDB: snapshots, dirtySessions)"]
    SPA -->|"POST /api/generate-scenery\n(Тільки AI-модалка)"| Server["Express Server\n(server.ts :3000)"]
    Server -->|"За наявності GEMINI_API_KEY"| Gemini["Google Gemini API\n(gemini-3.8-flash)"]
    Server -->|"Таймаут 10с / помилка / без ключа"| Fallback["parseSemanticScenery\n(Локальний семантичний парсер)"]
    ExtClient["Зовнішні клієнти / Скрипти\n(НЕ фронтенд StageCraft)"] -->|"/api/v1/projects, /safety-report"| Server
    Server -->|"Атомарний запис (.tmp + rename)"| DiskJSON[".data/projects.json"]
```

### Діаграма 2: Внутрішня архітектура модулів (`src/` + `server.ts`)
```mermaid
flowchart TD
    App["src/App.tsx (3295 LOC)\nКореневий стан, Undo/Redo, сценарії, модалки"]
    App --> StageCanvas["StageCanvas.tsx (5434 LOC)\nSVG-холст, гизмо, SmartSnap, ContextMenu"]
    App --> Inspector["PropertyInspector.tsx (1892 LOC)\nКоординати, ColorTagOrganizerCard, Safety"]
    App --> Inventory["InventorySidebar.tsx (808 LOC)\nКаталог + localStorage обране"]
    App --> Timeline["TimelineCueManager.tsx (521 LOC)\nКартини, сцени, Diff/Playback"]
    App --> LayerMgr["LayerManagementPanel.tsx (476 LOC)\nZ-Order drag&drop, Master/Scene"]
    App --> Modals["Модальні вікна\nRider / Passport / Import / AI / Changeover / Resize"]
    App --> MobileUI["BottomSheetDrawer.tsx (817 LOC)\nМобільний інспектор та меню"]

    StageCanvas --> Geo["utils/geometry.ts (2014 LOC)"]
    StageCanvas --> Coll["utils/CollisionEngine.ts (298 LOC)"]
    App --> Safety["utils/PhysicsSafetyEngine.ts (571 LOC)"]
    App --> Persist["storage/persistenceManager.ts (315 LOC)\n+ indexedDbStore.ts (159 LOC)"]
    App --> Hist["hooks/useHistory.ts (247 LOC)"]
    App --> Crash["hooks/useCrashRecovery.ts (165 LOC)"]
    App --> Mig["utils/migration.ts (223 LOC)"]
    App --> CLog["utils/changeLog.ts (272 LOC)"]
    Modals --> Importers["import/* (svgPlanParser, dxfPlanParser, pdfPlanRenderer)"]

    ServerTs["server.ts (196 LOC)"] --> ApiV1["server/apiV1Router.ts (228 LOC)"]
    ServerTs --> AiParser["utils/aiSceneryParser.ts (176 LOC)"]
    ApiV1 --> Safety

    Dead["Мертві модулі (не імпортуються):\nMobileBottomNav (590), LayersPanel (353), LibrarySidebar (230)"]
    style Dead fill:#fee2e2,stroke:#ef4444,color:#7f1d1d
```

### Діаграма 3: Потоки даних та збереження (Data Flow & Persistence)
```mermaid
flowchart TD
    Edit["Будь-яка мутація проєкту\n(setProject)"] --> ReactState["React state: project\n+ Undo/Redo useHistory"]
    ReactState -->|"Негайно в useEffect"| DirtyFlag["pendingSave = true\nSyncBadge -> 'Є зміни'"]
    DirtyFlag -->|"Debounce 240 мс"| LSWrite["localStorage.setItem('stagecraft_production_v2')"]
    LSWrite -->|"Успіх"| Synced["SyncBadge -> 'Синхронізовано'"]
    LSWrite -->|"QuotaExceeded / Помилка"| ErrorState["SyncBadge -> 'Є зміни'"]

    ReactState -->|"Кожні 90 с або критичні дії"| PM["PersistenceManager.saveDirtySession\n+ saveSnapshot (max 8-10 знімків)"]
    PM -->|"Timeout 3000 мс"| IDBStore["IndexedDB (dirtySessions / snapshots)"]
    IDBStore -->|"Таймаут або недоступність"| LSFallback["localStorage fallback\n(stagecraft_dirty_*, stagecraft_snapshots_*)"]

    Unload["Подія window 'beforeunload'"] -->|"БАГ: викликається безумовно"| CleanMark["markSessionClean(id)\n(Ризик втрати незбереженого 240мс буфера!)"]
    style Unload fill:#fef3c7,stroke:#d97706
```

### Діаграма 4: Конвеєр взаємодії на холсті (Drag → Snap → Collision → Physics → Render)
```mermaid
sequenceDiagram
    participant User as Користувач (Pointer)
    participant Canvas as StageCanvas.tsx
    participant Snap as computeSmartSnap / GroupSnap
    participant Coll as CollisionEngine (OBB/SAT)
    participant App as App.tsx State
    participant Phys as PhysicsSafetyEngine

    User->>Canvas: pointerdown (виділення / перетягування)
    loop На кожен pointermove
        Canvas->>Snap: computeSmartSnap або computeGroupSmartSnap (у групі — двічі!)
        Snap-->>Canvas: snapped X/Y + SmartGuides + AdjacentDistanceGuides
        Canvas->>Canvas: Локальний previewPlacements + autoDimTechnical (<= 20%)
        Canvas-->>User: SVG перемальовка + HUD-бейдж координат
    end
    User->>Canvas: pointerup (onInteractionEnd)
    Canvas->>Coll: detectSoftCollisions / findNearestFreePosition (якщо увімкнено)
    Canvas->>App: Коміт у scene.sceneryProps або masterScenery (+ History + ChangeLog вибірково)
    App->>Phys: computeStageSafetyReport (кеш за позиціями та налаштуваннями)
    Phys-->>App: PlatformLoad + Boundary + Clearance + StageTotalWeight
```

### Діаграма 5: Життєвий цикл стану, історії та аварійного відновлення
```mermaid
stateDiagram-v2
    [*] --> Boot: Старт додатку
    Boot --> Migrate: Завантаження localStorage ('stagecraft_production_v2')\n+ migrateProjectToLatest()
    Migrate --> CheckRecovery: useCrashRecovery перевіряє dirtySessions (IDB/LS)
    CheckRecovery --> RecoveryModal: Знайдено isDirty === true (останнє фото сесії)
    CheckRecovery --> Ready: Сесія чиста або відновлення пропущено
    RecoveryModal --> Ready: Відновити чернетку / Ігнорувати
    Ready --> Editing: Мутація проєкту (pushState у useHistory)
    Editing --> UndoRedo: Ctrl+Z / Ctrl+Y\n(БАГ: при зміні сцени історія скидається resetHistory!)
    UndoRedo --> Ready
    Editing --> SceneSwitch: Перехід на іншу сцену / Timeline playback
    SceneSwitch --> Ready: resetHistory(newScene)\n(Попередній стек Undo втрачається)
```
