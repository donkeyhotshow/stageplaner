import express, { Router } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { ProductionProject, SceneryItem } from '../types';
import { DEFAULT_STAGECRAFT_SETTINGS, mergeSettingsWithDefaults } from '../types/settings';
import { computeStageSafetyReport } from '../utils/PhysicsSafetyEngine';
import {
  applySecurityHeaders,
  createRateLimiter,
  isValidProjectId,
} from './securityMiddleware';

export const CURRENT_API_SCHEMA_VERSION = 1;

export interface ApiV1RouterOptions {
  storageFilePath?: string;
  initialProjects?: ProductionProject[];
  rateLimitMax?: number;
  rateLimitWindowMs?: number;
}

function validateProjectPayload(payload: unknown): { valid: boolean; reason?: string } {
  if (!payload || typeof payload !== 'object') {
    return { valid: false, reason: 'Тіло запиту повинно містити об’єкт ProductionProject.' };
  }
  const p = payload as Partial<ProductionProject>;
  if (!p.id || typeof p.id !== 'string' || !isValidProjectId(p.id)) {
    return { valid: false, reason: 'Поле id є обов’язковим коректним рядком.' };
  }
  if (!p.title || typeof p.title !== 'string') {
    return { valid: false, reason: 'Поле title є обов’язковим рядком.' };
  }
  if (!p.dimensions || typeof p.dimensions.width !== 'number' || typeof p.dimensions.depth !== 'number') {
    return { valid: false, reason: 'Поле dimensions (width, depth) є обов’язковим.' };
  }
  if (!Array.isArray(p.scenes)) {
    return { valid: false, reason: 'Поле scenes повинно бути масивом.' };
  }
  return { valid: true };
}

export function createApiV1Router(options: ApiV1RouterOptions = {}): Router {
  const router = Router();
  const projectMap = new Map<string, ProductionProject>();

  if (options.initialProjects) {
    for (const proj of options.initialProjects) {
      projectMap.set(proj.id, proj);
    }
  }

  let loadedFromDisk = false;
  const storageFilePath = options.storageFilePath;

  const rateLimiter = createRateLimiter({
    windowMs: options.rateLimitWindowMs ?? 60_000,
    maxRequests: options.rateLimitMax ?? 180,
    keyPrefix: 'apiv1',
  });

  router.use(applySecurityHeaders);
  router.use(rateLimiter);

  async function ensureLoaded(): Promise<void> {
    if (loadedFromDisk || !storageFilePath) {
      loadedFromDisk = true;
      return;
    }
    loadedFromDisk = true;
    try {
      const raw = await fs.readFile(storageFilePath, 'utf-8');
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        for (const p of parsed) {
          if (p && typeof p.id === 'string') {
            projectMap.set(p.id, p as ProductionProject);
          }
        }
      }
    } catch {
      // File may not exist yet — start cleanly with in-memory store
    }
  }

  async function persistToDisk(): Promise<void> {
    if (!storageFilePath) return;
    try {
      await fs.mkdir(path.dirname(storageFilePath), { recursive: true });
      const tmpPath = `${storageFilePath}.tmp`;
      const data = JSON.stringify(Array.from(projectMap.values()), null, 2);
      await fs.writeFile(tmpPath, data, 'utf-8');
      await fs.rename(tmpPath, storageFilePath);
    } catch (err) {
      console.warn('[api/v1] Failed to persist workspace projects JSON:', err);
    }
  }

  // GET /api/v1/health
  router.get('/health', (_req, res) => {
    res.json({
      status: 'ok',
      apiVersion: 'v1',
      schemaVersion: CURRENT_API_SCHEMA_VERSION,
      capabilities: ['projects', 'safety-report', 'generate-scenery'],
      timestamp: new Date().toISOString(),
    });
  });

  // GET /api/v1/projects
  router.get('/projects', async (_req, res) => {
    await ensureLoaded();
    const summaries = Array.from(projectMap.values()).map((p) => ({
      id: p.id,
      title: p.title,
      author: p.author,
      director: p.director,
      schemaVersion: p.schemaVersion ?? CURRENT_API_SCHEMA_VERSION,
      scenesCount: p.scenes.length,
      dimensions: { width: p.dimensions.width, depth: p.dimensions.depth },
      updatedAt: p.updatedAt,
    }));
    res.json({ projects: summaries, count: summaries.length });
  });

  // GET /api/v1/projects/:id
  router.get('/projects/:id', async (req, res) => {
    if (!isValidProjectId(req.params.id)) {
      return res.status(400).json({ error: 'Некоректний ідентифікатор проєкту.' });
    }
    await ensureLoaded();
    const project = projectMap.get(req.params.id);
    if (!project) {
      return res.status(404).json({ error: `Проєкт '${req.params.id}' не знайдено.` });
    }
    if (project.updatedAt) {
      res.setHeader('ETag', `"${project.updatedAt}"`);
    }
    return res.json({ project });
  });

  // PUT /api/v1/projects/:id
  router.put('/projects/:id', async (req, res) => {
    if (!isValidProjectId(req.params.id)) {
      return res.status(400).json({ error: 'Некоректний ідентифікатор проєкту.' });
    }
    await ensureLoaded();
    const body = req.body?.project ?? req.body;
    const validation = validateProjectPayload(body);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.reason });
    }

    const incoming = body as ProductionProject;
    if (incoming.id !== req.params.id) {
      return res.status(400).json({ error: 'ID у шляху та у тілі проєкту не збігаються.' });
    }

    const schemaVer = incoming.schemaVersion ?? CURRENT_API_SCHEMA_VERSION;
    if (schemaVer > CURRENT_API_SCHEMA_VERSION) {
      return res.status(409).json({
        error: `Непідтримувана версія схеми (${schemaVer}). Сервер підтримує до v${CURRENT_API_SCHEMA_VERSION}.`,
        supportedSchemaVersion: CURRENT_API_SCHEMA_VERSION,
      });
    }

    // Optimistic concurrency conflict guard (ISS-08) when caller passes If-Match or expectedUpdatedAt
    const ifMatchRaw = req.headers['if-match'];
    const ifMatch = typeof ifMatchRaw === 'string' ? ifMatchRaw.replace(/^"|"$/g, '').trim() : undefined;
    const expectedUpdatedAt =
      (typeof req.body?.expectedUpdatedAt === 'string' ? req.body.expectedUpdatedAt : undefined) || ifMatch;
    const existing = projectMap.get(req.params.id);

    if (existing && !expectedUpdatedAt) {
      return res.status(409).json({
        error: 'Для оновлення наявного проєкту потрібна очікувана серверна версія.',
        conflict: true,
        serverUpdatedAt: existing.updatedAt,
        serverProject: existing,
      });
    }

    if (existing && expectedUpdatedAt && existing.updatedAt && existing.updatedAt !== expectedUpdatedAt) {
      return res.status(409).json({
        error: 'Конфлікт версій проєкту: на сервері вже є новіші зміни.',
        conflict: true,
        serverUpdatedAt: existing.updatedAt,
        serverProject: existing,
      });
    }

    const savedAt = new Date().toISOString();
    const normalized: ProductionProject = {
      ...incoming,
      schemaVersion: schemaVer,
      settings: mergeSettingsWithDefaults(incoming.settings),
      updatedAt: savedAt,
    };

    projectMap.set(req.params.id, normalized);
    await persistToDisk();

    res.setHeader('ETag', `"${savedAt}"`);
    return res.status(200).json({ project: normalized, savedAt });
  });

  // DELETE /api/v1/projects/:id
  router.delete('/projects/:id', async (req, res) => {
    if (!isValidProjectId(req.params.id)) {
      return res.status(400).json({ error: 'Некоректний ідентифікатор проєкту.' });
    }
    await ensureLoaded();
    if (!projectMap.has(req.params.id)) {
      return res.status(404).json({ error: `Проєкт '${req.params.id}' не знайдено.` });
    }
    projectMap.delete(req.params.id);
    await persistToDisk();
    return res.status(200).json({ deleted: true, id: req.params.id });
  });

  // POST /api/v1/projects/:id/safety-report
  // Evaluates either a stored project by :id or an inline { project, sceneId?, settings? } payload.
  router.post('/projects/:id/safety-report', async (req, res) => {
    if (!isValidProjectId(req.params.id)) {
      return res.status(400).json({ error: 'Некоректний ідентифікатор проєкту.' });
    }
    await ensureLoaded();
    const { sceneId, settings: settingsOverride, project: inlineProject } = req.body || {};

    const targetProject: ProductionProject | undefined =
      inlineProject && typeof inlineProject === 'object'
        ? (inlineProject as ProductionProject)
        : projectMap.get(req.params.id);

    if (!targetProject) {
      return res.status(404).json({ error: `Проєкт '${req.params.id}' не знайдено.` });
    }

    const targetScene =
      (sceneId ? targetProject.scenes.find((s) => s.id === sceneId) : targetProject.scenes[0]) ??
      targetProject.scenes[0];

    if (!targetScene) {
      return res.status(400).json({ error: 'Проєкт не містить жодної сцени для перевірки.' });
    }

    const masterList = targetProject.masterScenery || [];
    const masterIds = new Set(masterList.map((m) => m.instanceId));
    const combinedPlacements = [
      ...masterList,
      ...targetScene.sceneryProps.filter((p) => !masterIds.has(p.instanceId)),
    ];

    const catalogMap = new Map<string, SceneryItem>(
      (targetProject.catalog || []).map((item) => [item.id, item])
    );

    const effectiveSafety = {
      ...DEFAULT_STAGECRAFT_SETTINGS.physicsSafety,
      ...(targetProject.settings?.physicsSafety ?? {}),
      ...(settingsOverride ?? {}),
    };

    const report = computeStageSafetyReport(
      combinedPlacements,
      catalogMap,
      targetProject.dimensions,
      effectiveSafety
    );

    return res.json({
      projectId: targetProject.id,
      sceneId: targetScene.id,
      report,
    });
  });

  return router;
}

export function createStandaloneApiV1App(options: ApiV1RouterOptions = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(applySecurityHeaders);
  app.use(express.json({ limit: '10mb' }));
  app.use('/api/v1', createApiV1Router(options));
  return app;
}
