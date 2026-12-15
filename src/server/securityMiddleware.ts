import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';

/**
 * Sets baseline HTTP security headers without breaking AI Studio cross-origin iframe preview.
 */
export function applySecurityHeaders(_req: Request, res: Response, next: NextFunction): void {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
  next();
}

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  keyPrefix?: string;
}

/**
 * Lightweight in-memory sliding-window rate limiter per client IP.
 */
export function createRateLimiter(options: RateLimiterOptions) {
  const { windowMs, maxRequests, keyPrefix = 'rl' } = options;
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return function rateLimitMiddleware(req: Request, res: Response, next: NextFunction): void {
    const now = Date.now();
    const ip = req.ip || req.socket?.remoteAddress || 'unknown';
    const key = `${keyPrefix}:${ip}`;
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      // Periodic prune to avoid unbounded growth in long-running processes
      if (buckets.size > 1000) {
        for (const [k, v] of buckets.entries()) {
          if (now >= v.resetAt) buckets.delete(k);
        }
      }
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > maxRequests) {
      const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      res.status(429).json({
        error: 'Забагато запитів. Спробуйте повторити пізніше.',
        retryAfterSec,
      });
      return;
    }

    next();
  };
}

/**
 * Validates project identifier parameters against safe alphanumeric/dash/underscore format.
 */
export function isValidProjectId(id: string | undefined): id is string {
  return typeof id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(id);
}

/**
 * Timing-safe Bearer token verification when STAGECRAFT_API_TOKEN is configured.
 * Leaves `/health` open for readiness checks and leaves dev/preview open when no token is configured.
 */
export function createBearerAuthMiddleware(getExpectedToken: () => string | undefined) {
  return function bearerAuthMiddleware(req: Request, res: Response, next: NextFunction): void {
    if (req.path === '/health') {
      next();
      return;
    }

    const expected = getExpectedToken()?.trim();
    if (!expected) {
      next();
      return;
    }

    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(401).json({
        error: 'Потрібна авторизація (Authorization: Bearer <token>).',
      });
      return;
    }

    const provided = authHeader.slice('Bearer '.length).trim();
    const expectedBuf = Buffer.from(expected, 'utf-8');
    const providedBuf = Buffer.from(provided, 'utf-8');

    if (
      expectedBuf.length !== providedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, providedBuf)
    ) {
      res.status(403).json({
        error: 'Недійсний токен доступу API.',
      });
      return;
    }

    next();
  };
}
