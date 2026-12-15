# 15. Поетапна дорожня карта розвитку (Development Roadmap)

Нижче наведено 7-етапний інженерний план розвитку StageCraft Pro, прив’язаний безпосередньо до ідентифікаторів проблем із реєстру `13_ISSUE_REGISTER.md` (`ISS-01`..`ISS-30`).

---

## Етап 1. Критичні виправлення безпеки та збереження даних (1–2 тижні)
**Мета:** усунути ризики втрати змін користувача, XSS-вектори та базові прогалини безпеки сервера.
1. **Фікс `beforeunload` і буфера збереження (`ISS-03`):** винести синхронний `flushToLocalStorage()` при закритті вкладки, прибрати безумовний виклик `markSessionClean()` до підтвердження запису.
2. **Безпечний DOM-санітайзер SVG (`ISS-01`):** замінити regex-санітайзер у `src/import/svgPlanParser.ts:220-226` на DOMParser за білим списком тегів та атрибутів (блокування `<animate>`, `<set>`, `<use href="data:...">`, `<iframe>`).
3. **Захист CSV/TSV-експорту (`ISS-10`):** впровадити RFC-4180 екранування лапок та префіксування формул (`=`, `+`, `-`, `@`, `\t`, `\r`) у `ChangeoverScheduleModal.tsx`.
4. **Захист Express-сервера (`ISS-02`):** додати `helmet`, rate-limiting на `/api/generate-scenery`, прибрати `x-powered-by`, додати Bearer-автентифікацію для `/api/v1/*` при роботі поза localhost.
5. **ErrorBoundary + Заміна `window.confirm` (`ISS-19`):** обгорнути `<App />` і `<StageCanvas />` у React `ErrorBoundary`, замінити `window.confirm` (`App.tsx:1542, 1593`) на кастомний `<ConfirmDialog>`.

## Етап 2. Стабілізація ядра стану, Undo/Redo та геометричної математики (2 тижні)
1. **Єдина модель блокування (`ISS-05`):** уніфікувати `lock` / `locked` / `isLocked` до одного канонічного поля `isLocked` (з міграцією в `migration.ts`) і helper `isPlacementLocked()`.
2. **Надійний Undo/Redo + Master Layer (`ISS-04`, `ISS-20`, `ISS-30`):** припинити виклик `resetHistory()` при зміні сцени (`App.tsx:540`); зберігати історію по сценах/глобально зі збереженням `sceneOverrides` для `masterScenery`; виправити втрату `z` у `handleRotateSelected` та розширити `ChangeLog`.
3. **Канонічна геометрія та кутова математика (`ISS-11`, `ISS-12`):** ввести `getEffectiveDimensions(placement, item)` і виправити `lerpAngle` та `computeSceneDifference` у `geometry.ts:430, 604` для переходу через `0°/360°`.
4. **Очищення каталогу, мови та відновлення активної сцени (`ISS-17`, `ISS-21`, `ISS-24`, `ISS-25`):** видалити дублікат `#menu-btn-duplicate` (`StageCanvas.tsx:5039`), відновити збереження `currentSceneId`, виправити `z: 0` для `inst-table-oak` та уніфікувати українську локалізацію.

## Етап 3. Адаптивний UI/UX та планшет/мобільний сценарій за кулісами (2 тижні)
1. **Адаптивна шапка та док (`ISS-06`, `ISS-07`):** на `<1024px` перенести `QuickSceneSwitcher` у компактний 2-й рядок або dropdown-pill (`0` перекриттів); додати горизонтальний скрол/пакування для `#stage-canvas-hud-toolbar`.
2. **Доступність і touch-цілі (`ISS-14`, `ISS-15`, `ISS-26`, `ISS-28`):** спільний `<ModalShell>` з `Escape`, touch-кнопки `>=44×44 px`, прибрати `user-scalable=no` з `index.html`, перенести шрифти локально та перевіряти `userActivation` перед `navigator.vibrate`.
3. **Робочий режим `readOnly` («Планшет монтувальника»):** глобальна блокування мутацій у UI при `project.readOnly === true`.

## Етап 4. Поглиблення інженерної фізики та друкованої документації (2–3 тижні)
1. **Багатоярусна фізика та Z-обізнаний `ClearanceCheck` (`ISS-13`):** рекурсивний розподіл ваги (`станок на станку`), пропорційний поділ на 2+ опори, catalog hash у кеш-ключі, фільтр `z < 2.2 м` та пошук шляху A*.
2. **Реальний QR-код, повний райдер і експорт SVG/PNG (`ISS-09`, `ISS-18`, `ISS-23`):** замінити муляж QR у `ScenePassportModal` на ISO/IEC 18004 QR-генератор; включити `masterScenery` до `TechnicalRiderModal`; підключити `handleExportStageSvg`/`Png`.

## Етап 5. Продуктивність великих сцен і модульна декомпозиція (3 тижні)
1. **Spatial Hash Grid + прибрання зайвого ре-рендера (`ISS-16`):** $O(N)$ просторова хеш-сітка у `CollisionEngine`, видалення подвійного виклику `computeGroupSmartSnap` (`StageCanvas.tsx:1346`), оптимізація `drop-shadow()`.
2. **Декомпозиція God Components та lazy loading (`ISS-22`, `ISS-23`, `ISS-27`):** винесення математики з `StageCanvas.tsx`, Zustand-стор, видалення 1 176 LOC мертвого коду, `React.lazy` для зменшення бандла з `1.14 MB` до `<450 kB`, `"strict": true` у `tsconfig.json`.

## Етап 6. Повна клієнт-серверна інтеграція та командна робота (3–4 тижні)
1. Підключення SPA до `/api/v1/projects` з `ETag` та обробкою 409 Conflict (`ISS-08`).
2. Заміна `.data/projects.json` на SQLite/PostgreSQL і реал-тайм синхронізація репетицій через WebSockets.

## Етап 7. Індустріальне розширення (6+ тижнів)
1. Шар колосників / штанкетів (Rigging & Fly-Bar Load Calculator).
2. Експорт у DXF / MVR / GDTF + розширений імпорт `INSERT`/тексту з DXF.
3. Повний CI/CD із реальними супертестами Express, Playwright E2E на 8 роздільностях і CVE-скануванням залежностей.
