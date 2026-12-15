# 09. Аудит безпеки, надійності та захищеності

## 1. Критичні та високі знахідки безпеки

### 1.1. [P1] Вразливість обходу SVG-санітайзера (XSS при вбудовуванні/перегляді SVG)
- **Файл:** `src/import/svgPlanParser.ts:220-226` (`sanitizeSvgMarkup`).
- **Суть:** Санітизація виконується набором 4 примітивних регулярних виразів (`<script>`, `<foreignObject>`, `on\w+=`, `javascript:`).
- **Ризик:** Регулярні вирази легко обходяться через `<animate attributeName="href" to="javascript:...">`, `<set>`, `<use href="data:text/html;base64,...">`, `<iframe/object/embed>` та HTML-ентіті.
- **Рекомендація:** Замінити regex-фільтр на DOMParser-санітайзер за суворим білим списком дозволених тегів (`svg, g, rect, circle, ellipse, line, polyline, polygon, path, defs`) та безпечних геометричних атрибутів.

### 1.2. [P1] Повна відсутність автентифікації, авторизації та захисту HTTP-сервера
- **Файли:** `server.ts`, `src/server/apiV1Router.ts`.
- **Фактичні спостереження (підтверджено живими HTTP-запитами):**
  - Будь-хто з мережевим доступом до порту `3000` може без токена/логіна читати, перезаписувати та видаляти всі проєкти (`/api/v1/projects/*`), а також спамити платним `/api/generate-scenery` (AI-генерація без rate limiting!).
  - Відсутні базові заголовки безпеки у відповідях Express: немає `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `X-Frame-Options`, `Referrer-Policy`. Натомість присутній заголовок `x-powered-by: Express`.
  - `express.json({ limit: '10mb' })` дозволяє передавати 10-мегабайтні JSON-тіла без обмеження частоти запитів.
  - Профіль `director` vs `technician` не має розмежування прав доступу (RBAC) — це виключно UI-перемикач.

### 1.3. [P2] CSV / Formula Injection у монтировочному експорті
- **Файл:** `src/components/ChangeoverScheduleModal.tsx:65-81`.
- **Суть:** Експорт TSV та CSV підставляє користувацькі поля (`sceneTitle`, `notes`, `groupedDiff.summaryText`) напряму без екранування внутрішніх лапок `"` та без префіксування небезпечних формульних символів (`=`, `+`, `-`, `@`, `\t`, `\r`). При відкритті файлу в Excel чи LibreOffice Calc можливе виконання довільних формул/макросів (DDE/CSV Injection).

### 1.4. [P2] Незахищена валідація імпорту проєктів + відсутність санітайзингу полів на сервері
- `TechnicalRiderModal.tsx:73`: при імпорті JSON перевіряє лише `Array.isArray(parsed.scenes) && Array.isArray(parsed.catalog)`.
- `apiV1Router.ts:15-33`: `validateProjectPayload` не перевіряє типи елементів усередині `scenes`, числові межі `dimensions` (`<= 0`, `NaN`, `Infinity`) або розмір масивів.

## 2. Аудит надійності та відмовостійкості

| Аспект надійності | Поточний стан | Ризик / Доказ |
|---|---|---|
| **Crash Recovery (`beforeunload`)** | **ДЕФЕКТ [P1]** | `src/hooks/useCrashRecovery.ts:108` викликає `markSessionClean` безумовно до завершення 240 мс debounce-запису — ризик втрати останніх правок і приховування крэшу. |
| **Блокування викликів iFrame** | **ДЕФЕКТ [P2]** | `src/App.tsx:1542, 1593` використовує нативний `window.confirm(...)`, який блокується в sandboxed `<iframe>` середовищах. |
| **Захист від падіння React** | **ВІДСУТНІЙ [P2]** | У `src/main.tsx:7` відсутній React `ErrorBoundary` навколо `StageCanvas` або `App` — будь-який непередбачений виняток у рендері SVG призведе до «білого екрана» (WSOD). |
| **Безпека AI-fallback** | **ДОБРЕ** | `server.ts:85-87, 167-172` має таймаут 10 с та гарантований fallback на `parseSemanticScenery` без падіння UI. |
| **Атомарність запису сервера** | **ЗАДОВІЛЬНО** | `apiV1Router.ts:73-76` пише у `.tmp` + `fs.rename`, але без м’ютекса/блокування черги при одночасних запитах. |
| **Залежності та аудит вразливостей** | **ЧАСТКОВО** | Репозиторій використовує `bun.lock` без `package-lock.json` (`npm audit` не працює без генерації lockfile; автоматичного CVE-сканування в CI немає). |
