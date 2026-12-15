# StageCraft Pro — REST API Reference

Локальный и серверный HTTP API (`Express`, порт `3000` по умолчанию) для синхронизации проектов, серверной проверки физики/безопасности и AI-генерации декораций.

Базовый префикс: `/api/v1` (плюс существующий `/api/generate-scenery`).

---

## 1. Системная проверка (Health)

### `GET /api/v1/health`
Возвращает статус сервера, версию API и поддерживаемую `schemaVersion`.

**Ответ `200 OK`:**
```json
{
  "status": "ok",
  "apiVersion": "v1",
  "schemaVersion": 1,
  "capabilities": ["projects", "safety-report", "generate-scenery"],
  "timestamp": "2026-11-14T05:35:00.000Z"
}
```

---

## 2. Проекты (`ProductionProject`)

Сервер хранит проекты локально в `.data/projects.json` (атомарная запись через `.tmp` + rename).

### `GET /api/v1/projects`
Возвращает список сводок всех сохранённых проектов.

**Ответ `200 OK`:**
```json
{
  "projects": [
    {
      "id": "proj-1",
      "title": "Гамлет",
      "author": "В. Шекспір",
      "director": "І. Петренко",
      "schemaVersion": 1,
      "scenesCount": 6,
      "dimensions": { "width": 12, "depth": 8 },
      "updatedAt": "2026-11-14T05:35:00.000Z"
    }
  ],
  "count": 1
}
```

### `GET /api/v1/projects/:id`
Возвращает полный JSON объекта `ProductionProject`.

- **`200 OK`**: `{ "project": { ... } }`
- **`404 Not Found`**: `{ "error": "Проєкт '...' не знайдено." }`

### `PUT /api/v1/projects/:id`
Сохраняет или обновляет проект на сервере. Тело может передавать `ProductionProject` напрямую или как `{ "project": ... }`.

**Валидация и контроль версий:**
- **`400 Bad Request`**: отсутствуют обязательные поля (`id`, `title`, `dimensions`, `scenes`) или несовпадение `id` в URL и теле.
- **`409 Conflict`**: `schemaVersion` проекта выше поддерживаемой сервером (`supportedSchemaVersion: 1`).
- **`200 OK`**: `{ "project": { ... }, "savedAt": "..." }`

### `DELETE /api/v1/projects/:id`
Удаляет проект с сервера.

- **`200 OK`**: `{ "deleted": true, "id": "..." }`
- **`404 Not Found`**

---

## 3. Серверный аудит безопасности сцены

### `POST /api/v1/projects/:id/safety-report`
Выполняет `PhysicsSafetyEngine` (`computeStageSafetyReport`) на стороне сервера для указанной сцены сохранённого проекта или переданного inline-объекта `project`.

**Тело запроса (опционально):**
```json
{
  "sceneId": "scene-1",
  "settings": {
    "clearanceCheckEnabled": true,
    "minClearanceMeters": 0.9
  },
  "project": null
}
```

**Ответ `200 OK`:**
```json
{
  "projectId": "proj-1",
  "sceneId": "scene-1",
  "report": {
    "cacheKey": "...",
    "computedAt": 1763098500000,
    "totalStageWeightKg": 640,
    "maxTotalWeightKg": 1500,
    "maxStageElevationZ": 3.2,
    "maxHeightZ": 5.0,
    "weightLimitExceeded": false,
    "heightLimitExceeded": false,
    "overloadedPlatforms": [],
    "platformLoadsById": {},
    "boundaryViolations": [],
    "clearanceCorridors": [],
    "hasBlockingViolation": false
  }
}
```

---

## 4. AI-генерация декораций

### `POST /api/generate-scenery`
Генерирует объекты `SceneryItem` по текстовому описанию (через Gemini API при наличии `GEMINI_API_KEY` или локальный семантический парсер fallback).

**Запрос:**
```json
{ "prompt": "Дубовый стол 2.2 × 1 м" }
```

**Ответ `200 OK`:**
```json
{ "items": [ { "id": "...", "name": "...", "width": 2.2, "depth": 1, "height": 0.8, "weight": 65, "color": "#451a03" } ] }
```

---

## Пример использования (`curl`)

```bash
curl -s http://localhost:3000/api/v1/health

curl -X PUT http://localhost:3000/api/v1/projects/demo-1 \
  -H "Content-Type: application/json" \
  -d @project.json

curl -X POST http://localhost:3000/api/v1/projects/demo-1/safety-report \
  -H "Content-Type: application/json" \
  -d '{"settings":{"clearanceCheckEnabled":true}}'
```
