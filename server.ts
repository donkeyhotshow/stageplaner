import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import dotenv from 'dotenv';
import { parseSemanticScenery } from './src/utils/aiSceneryParser.js';
import { createApiV1Router } from './src/server/apiV1Router.js';
import {
  applySecurityHeaders,
  createBearerAuthMiddleware,
  createRateLimiter,
} from './src/server/securityMiddleware.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.disable('x-powered-by');
app.use(applySecurityHeaders);

const argPortIdx = process.argv.indexOf('--port');
const cliPort = argPortIdx !== -1 ? Number(process.argv[argPortIdx + 1]) : NaN;
const argHostIdx = process.argv.indexOf('--host');
const cliHost = argHostIdx !== -1 ? process.argv[argHostIdx + 1] : undefined;
const envPort = Number(process.env.PORT);
const nginxPort = Number(process.env.NGINX_PORT);
const fallbackPort = Number(process.env.DEFAULT_APP_PORT) || 3000;
const port = Number.isFinite(cliPort) && cliPort > 0
  ? cliPort
  : (Number.isFinite(envPort) && envPort > 0 && envPort !== nginxPort ? envPort : fallbackPort);
const host = cliHost || process.env.HOST || '0.0.0.0';

app.use(express.json({ limit: '10mb' }));
app.use(
  '/api/v1',
  createApiV1Router({
    storageFilePath: path.join(__dirname, '.data', 'projects.json'),
    apiToken: process.env.STAGECRAFT_API_TOKEN,
  })
);

const aiRateLimiter = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 30,
  keyPrefix: 'ai-gen',
});
const aiBearerAuth = createBearerAuthMiddleware(() => process.env.STAGECRAFT_API_TOKEN);

// Initialize Gemini API client server-side
const apiKey = process.env.GEMINI_API_KEY;
const ai = apiKey
  ? new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    })
  : null;

// POST /api/generate-scenery endpoint
app.post('/api/generate-scenery', aiRateLimiter, aiBearerAuth, async (req, res) => {
  const { prompt } = req.body || {};
  if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
    return res.status(400).json({ error: 'Промпт не може бути порожнім. Введіть опис декорації.' });
  }

  const cleanPrompt = prompt.trim();
  if (cleanPrompt.length > 500) {
    return res.status(400).json({ error: 'Опис декорації занадто довгий (максимум 500 символів).' });
  }
  // Check for nonsensical input (e.g. only numbers or punctuation with < 2 letters)
  const lettersOnly = cleanPrompt.replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐ]/g, '');
  if (lettersOnly.length < 2) {
    return res.status(400).json({ error: 'Запит повинен містити осмислений текстовий опис предмета сцени.' });
  }

  if (!ai) {
    const items = parseSemanticScenery(cleanPrompt);
    return res.status(200).json({ items });
  }

  try {
    const systemInstruction = `Ти — провідний експерт театральної сценографії та головний інженер сцени. Твоє завдання — перетворити текстовий опис декорації, меблів чи конструкції на високоточний інженерний об'єкт SceneryItem для монтировочного плану вистави в системі StageCraft.
КРИТИЧНО ВАЖЛИВІ ПРАВИЛА:
1. ВИЗНАЧЕННЯ ОБ'ЄКТА ТА КАТЕГОРІЇ:
   - Якщо в запиті описано предмет НА помості/станку (наприклад: "Стул на помосте высотой 0.8 м"):
     * Об'єкт — це стілець! category: 'furniture', isPlatform: false.
     * zElevation: 0.8 (висота над планшетом, на якій стоїть предмет).
     * notes: "Для встановлення на помості 0.8м".
   - Якщо описано сам станок/поміст (наприклад: "Помост 3×2 м высотой 0.8 м для хора"):
     * category: 'structure', isPlatform: true, platformHeight: 0.8, zElevation: 0.
   - Текстиль (куліси, завіса, задник):
     * category: 'textile', зазвичай висота від 3 до 8м, глибина тонка (0.1-0.4м).
2. РОЗМІРИ (width, depth, height) у метрах:
   - Точно зчитуй розміри з тексту (2.2 × 1 м => width: 2.2, depth: 1.0).
   - Обмежуй: width [0.2 - 12], depth [0.2 - 12], height [0.1 - 10].
3. МАТЕРІАЛ ТА ВАГА:
   - material: рядок (наприклад: "дуб", "камінь", "метал", "оксамит", "дерево/сталь").
   - weight: вага в кг [2 - 400]. Враховуй вагу матеріалу (камінь/дуб/метал важкі: 50-220кг; фанера/текстиль легкі: 8-25кг).
4. КОЛІР (color):
   - Естетичний сценографічний HEX:
     * Темне дерево/дуб: #451a03 або #78350f
     * Камінь/мармур/сірий: #475569 або #334155
     * Червоний/багряний оксамит: #991b1b або #b91c1c
     * Золото: #d97706
     * Сценічний станок: #334155
5. shape: 'rectangle' | 'circle' | 'line'.`;

    // Timeout safety wrapper (10 seconds timeout)
    const timeoutPromise = new Promise<never>((_, reject) =>
      setTimeout(() => reject(new Error('AI_TIMEOUT')), 10000)
    );

    const generatePromise = ai.models.generateContent({
      model: 'gemini-3.8-flash',
      contents: cleanPrompt,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            items: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  name: { type: Type.STRING, description: "Назва декорації українською" },
                  category: { 
                    type: Type.STRING, 
                    enum: ["furniture", "structure", "textile", "scenery"],
                    description: "Категорія об'єкта" 
                  },
                  width: { type: Type.NUMBER, description: "Ширина в метрах" },
                  depth: { type: Type.NUMBER, description: "Глибина в метрах" },
                  height: { type: Type.NUMBER, description: "Висота в метрах" },
                  shape: {
                    type: Type.STRING,
                    enum: ["rectangle", "circle", "line"],
                    description: "Форма об'єкта"
                  },
                  isPlatform: { type: Type.BOOLEAN, description: "Чи є помостом/станком для акторів" },
                  platformHeight: { type: Type.NUMBER, description: "Висота помосту/станка над підлогою" },
                  zElevation: { type: Type.NUMBER, description: "Висота встановлення предмета над підлогою сцени" },
                  material: { type: Type.STRING, description: "Матеріал декорації (дуб, камінь, метал, оксамит тощо)" },
                  weight: { type: Type.NUMBER, description: "Вага в кг" },
                  color: { type: Type.STRING, description: "Hex колір (наприклад #451a03)" },
                  notes: { type: Type.STRING, description: "Технічний або сценографічний коментар" },
                },
                required: ["name", "category", "width", "depth", "height", "weight", "color"]
              }
            }
          },
          required: ["items"]
        }
      }
    });

    const response = await Promise.race([generatePromise, timeoutPromise]);

    const rawText = response.text || '{}';
    // Clean any accidental markdown code fences
    const sanitizedText = rawText.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(sanitizedText);
    const rawItems = Array.isArray(parsed.items) ? parsed.items : [parsed];

    if (!rawItems || rawItems.length === 0) {
      const fallbackItems = parseSemanticScenery(cleanPrompt);
      return res.json({ items: fallbackItems });
    }

    const items = rawItems.map((it: any, idx: number) => ({
      id: `ai-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      name: it.name || cleanPrompt.slice(0, 35),
      category: ['furniture', 'structure', 'textile', 'scenery'].includes(it.category) ? it.category : 'scenery',
      width: Math.max(0.2, Math.min(12, Number(it.width) || 1.5)),
      depth: Math.max(0.2, Math.min(12, Number(it.depth) || 1.0)),
      height: Math.max(0.1, Math.min(10, Number(it.height) || 1.0)),
      shape: ['rectangle', 'circle', 'line'].includes(it.shape) ? it.shape : 'rectangle',
      isPlatform: Boolean(it.isPlatform),
      platformHeight: it.isPlatform ? Number(it.platformHeight) || Number(it.height) || 0.8 : undefined,
      zElevation: Number(it.zElevation) || 0,
      material: it.material || 'дерево',
      weight: Math.max(1, Math.min(500, Math.round(Number(it.weight) || 20))),
      color: it.color?.startsWith('#') ? it.color : '#d97706',
      notes: it.notes || '',
      generatedByAI: true,
      sourcePrompt: cleanPrompt,
    }));

    return res.json({ items });
  } catch (err: any) {
    console.warn('Gemini API call failed or timed out, using architectural semantic fallback:', err?.message || err);
    // Seamless graceful fallback: Never crash or leave the user empty-handed!
    const fallbackItems = parseSemanticScenery(cleanPrompt);
    return res.status(200).json({ items: fallbackItems });
  }
});

// Mount Vite in dev / serve static files in production
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, 'dist')));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(__dirname, 'dist', 'index.html'));
    });
  }

  app.listen(port, host, () => {
    console.log(`StageCraft Full-Stack server running at http://${host}:${port}`);
  });
}

startServer();
