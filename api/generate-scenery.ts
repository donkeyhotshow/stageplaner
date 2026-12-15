import type { IncomingMessage, ServerResponse } from 'node:http';
import { parseSemanticScenery } from '../src/utils/aiSceneryParser.js';

interface VercelRequest extends IncomingMessage {
  body?: unknown;
}

interface VercelResponse extends ServerResponse {
  status(code: number): VercelResponse;
  json(payload: unknown): VercelResponse;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const rateLimitByClient = new Map<string, RateLimitEntry>();

function getClientKey(req: VercelRequest): string {
  const forwardedFor = req.headers['x-forwarded-for'];
  const forwardedIp = Array.isArray(forwardedFor)
    ? forwardedFor[0]
    : forwardedFor?.split(',')[0]?.trim();

  return forwardedIp || req.socket.remoteAddress || 'unknown';
}

function isRateLimited(clientKey: string, now: number): boolean {
  const current = rateLimitByClient.get(clientKey);
  if (!current || current.resetAt <= now) {
    rateLimitByClient.set(clientKey, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  if (current.count >= RATE_LIMIT_MAX_REQUESTS) {
    return true;
  }

  current.count += 1;
  return false;
}

export default function handler(req: VercelRequest, res: VercelResponse): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Метод не підтримується. Використовуйте POST.' });
    return;
  }

  const now = Date.now();
  if (rateLimitByClient.size > 10_000) {
    for (const [key, entry] of rateLimitByClient) {
      if (entry.resetAt <= now) rateLimitByClient.delete(key);
    }
  }

  if (isRateLimited(getClientKey(req), now)) {
    res.setHeader('Retry-After', '60');
    res.status(429).json({ error: 'Забагато запитів. Спробуйте пізніше.' });
    return;
  }

  const body = req.body && typeof req.body === 'object'
    ? req.body as { prompt?: unknown }
    : {};
  const prompt = body.prompt;

  if (typeof prompt !== 'string' || prompt.trim().length === 0) {
    res.status(400).json({ error: 'Промпт не може бути порожнім. Введіть опис декорації.' });
    return;
  }

  const cleanPrompt = prompt.trim();
  if (cleanPrompt.length > 500) {
    res.status(400).json({ error: 'Опис декорації занадто довгий (максимум 500 символів).' });
    return;
  }

  const lettersOnly = cleanPrompt.replace(/[^a-zA-Zа-яА-ЯіІїЇєЄґҐ]/g, '');
  if (lettersOnly.length < 2) {
    res.status(400).json({ error: 'Запит повинен містити осмислений текстовий опис предмета сцени.' });
    return;
  }

  res.status(200).json({ items: parseSemanticScenery(cleanPrompt) });
}
