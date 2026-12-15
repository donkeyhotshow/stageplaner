# 07. Аудит збереження даних, міграцій та REST API

## 1. Локальне збереження (`localStorage`, `IndexedDB`, `PersistenceManager`)

### 1.1. Поточна двоетапна схема
1. **Швидкий локальний запис (`src/App.tsx:407`, `src/utils/syncStatus.ts`):**
   - Після кожної зміни `project` запускається debounce-таймер на **240 мс**, який виконує синхронний `localStorage.setItem('stagecraft_production_v2', JSON.stringify(project))`.
   - Індикатор `#header-sync-status-badge` (`src/utils/syncStatus.ts:82-84`) відображає `Збереження...` / `Є зміни` / `Синхронізовано` **виключно на основі локального `localStorage`**, не маючи жодного відношення до серверного API.
2. **Знімки та аварійне відновлення (`src/storage/persistenceManager.ts`, `indexedDbStore.ts`, `useCrashRecovery.ts`):**
   - `PersistenceManager` записує `DirtySessionRecord` та `ProjectSnapshotRecord` (інтервал `90 с` або критичні дії) в **IndexedDB (`StageCraftProDB`)** з таймаутом `3000 мс` і fallback у `localStorage`.
   - Ліміт `maxSnapshotsPerProject` (за замовч. `8`, обмежено діапазоном `2..30` у `settings.ts:106-109`) автоматично видаляє найстаріші знімки.

### 1.2. Критичні помилки збереження та відновлення
1. **Стан гонки (Race Condition) у `beforeunload` (`src/hooks/useCrashRecovery.ts:106-111` та `src/App.tsx:454`):**
   - При закритті або перезавантаженні вкладки обробник `beforeunload` **безумовно** викликає `defaultPersistenceManager.markSessionClean(latestProjectRef.current.id)` — навіть якщо 240-мілісекундний таймер збереження в `localStorage` ще не спрацював і останні зміни НЕ записані!
   - Це призводить одразу до двох багів: (а) останні редагування за 0–240 мс перед закриттям втрачаються; (б) сесія позначається чистою (`isDirty = false`), тож `RecoveryPromptModal` не зможе відновити незбережену роботу.
   - Крім того, `markSessionClean` є асинхронним викликом до IndexedDB, який браузер має право обірвати під час `beforeunload`.
2. **Квота `localStorage` при великих сценах або растрових підкладках:**
   - Base64 `dataUrl` імпортованого плану (PDF/PNG/JPG) або великий `objectChangeLogs` зберігаються безпосередньо всередині єдиного рядка `stagecraft_production_v2` (~5 МБ ліміт браузера), що створює ризик `QuotaExceededError`.
3. **Неузгоджені ключі каталогу в `InventorySidebar.tsx:70, 80`:**
   - Початкові `stagecraft_favorites` та `stagecraft_recent_items` посилаються на застарілі ID (`item-table-wood-1`, `item-chair-wood-1`, `item-platform-2x1`), яких немає в `STANDARD_CATALOG` (`sc-*`).

---

## 2. Міграція схем (`src/utils/migration.ts`, 223 LOC)
- Реалізовано `migrateProjectToLatest()` та `normalizeProjectMasterScenery()` з підтримкою перенесення legacy `isMaster`-об’єктів зі сцен на кореневий рівень `masterScenery`, ініціалізацією `schemaVersion: 1` та `DEFAULT_STAGECRAFT_SETTINGS`.
- **Слабке місце:** відсутня формальна JSON-схема (Zod/Ajv) для валідації імпортованих файлів — `TechnicalRiderModal.tsx:73` перевіряє лише `Array.isArray(parsed.scenes) && Array.isArray(parsed.catalog)`. Пошкоджені числові поля (`NaN`, відсутній `dimensions`) можуть зламати рендер SVG.

---

## 3. REST API (`server.ts`, `src/server/apiV1Router.ts`, `API.md`)

### 3.1. Результати живого тестування ендпойнтів (16.11.2026, `http://127.0.0.1:3000`)
| Метод та шлях | Тестовий сценарій | Фактичний статус | Час відповіді | Спостереження |
|---|---|---|---|---|
| `GET /api/v1/health` | Перевірка стану та можливостей | `200 OK` | `123.21 мс` | Повертає `apiVersion: "v1"`, `schemaVersion: 1`, `capabilities` |
| `GET /api/v1/projects` | Список проєктів на старті | `200 OK` | `7.68 мс` | `{"projects":[],"count":0}` (директорія `.data/` навіть не існувала) |
| `GET /api/v1/projects/non-existent-id` | Неіснуючий ID | `404 Not Found` | `3.42 мс` | Чітке повідомлення українською |
| `PUT /api/v1/projects/audit-tmp-1` | Невалідне тіло (`{bad: true}`) | `400 Bad Request` | `21.92 мс` | Перевірка `id`, `title`, `dimensions`, `scenes` |
| `PUT /api/v1/projects/audit-tmp-1` | Розбіжність `:id` та `body.id` | `400 Bad Request` | `5.95 мс` | Відхилено коректно |
| `PUT /api/v1/projects/audit-tmp-1` | `schemaVersion: 99` | `409 Conflict` | `6.26 мс` | Повертає `supportedSchemaVersion: 1` |
| `PUT /api/v1/projects/audit-tmp-1` | Валідний `ProductionProject` | `200 OK` | `7.25 мс` | Атомарний запис у `.data/projects.json` через `.tmp` + `rename` |
| `GET /api/v1/projects/audit-tmp-1` | Зчитування збереженого проєкту | `200 OK` | `4.20 мс` | Повертає повний проєкт із застосованими defaults |
| `POST /api/v1/projects/audit-tmp-1/safety-report` | Серверний звіт `PhysicsSafetyEngine` | `200 OK` | `10.50 мс` | Коректно обчислює вагу, висоту та прохідність |
| `DELETE /api/v1/projects/audit-tmp-1` | Видалення проєкту | `200 OK` | `5.90 мс` | Видаляє з пам’яті та `.data/projects.json` |
| `POST /api/generate-scenery` | Порожній або числовий промпт (`""`, `"123!"`) | `400 Bad Request` | `5.61 / 4.46 мс` | Валідація мінімуму 2 літер працює |
| `POST /api/generate-scenery` | `"Дубовий стіл 2 × 1 м"` | `200 OK` | `3 898.13 мс` | Успішна реальна генерація через Gemini API |

### 3.2. Архітектурні дефекти бекенду
1. **Нульова інтеграція з UI:** SPA-клієнт не викликає `/api/v1/projects` для збереження чи завантаження проєктів.
2. **Один спільний JSON-файл без блокування конкурентних записів (`apiV1Router.ts:69-80`):** при паралельних `PUT`/`DELETE` можлива втрата оновлень (`last write wins`), оскільки `persistToDisk()` перезаписує весь масив без черги записів або БД.
3. **Завантаження одного разу (`loadedFromDisk`):** якщо `.data/projects.json` змінити ззовні, запущений сервер цього не побачить.
