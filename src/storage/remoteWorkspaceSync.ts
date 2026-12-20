import { ProductionProject } from '../types';

export interface ServerSyncResult {
  ok: boolean;
  offline?: boolean;
  conflict?: boolean;
  status?: number;
  project?: ProductionProject;
  serverUpdatedAt?: string;
  serverProject?: ProductionProject;
  error?: string;
}

const SYNC_TIMEOUT_MS = 5000;

async function fetchWithTimeout(
  url: string,
  init?: RequestInit,
  timeoutMs = SYNC_TIMEOUT_MS
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, {
      ...init,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

export async function fetchServerProject(projectId: string): Promise<ServerSyncResult> {
  if (typeof fetch !== 'function') {
    return { ok: false, offline: true };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, offline: true };
  }

  try {
    const res = await fetchWithTimeout(`/api/v1/projects/${encodeURIComponent(projectId)}`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (res.status === 404) {
      return { ok: false, status: 404 };
    }
    if (!res.ok) {
      return { ok: false, status: res.status, error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as { project?: ProductionProject };
    return {
      ok: Boolean(data.project),
      status: res.status,
      project: data.project,
      serverUpdatedAt: data.project?.updatedAt,
    };
  } catch {
    return { ok: false, offline: true };
  }
}

export async function pushProjectToServer(
  project: ProductionProject,
  expectedUpdatedAt?: string | null
): Promise<ServerSyncResult> {
  if (typeof fetch !== 'function') {
    return { ok: false, offline: true };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { ok: false, offline: true };
  }

  try {
    // A first push has no known server revision. Never blindly overwrite an
    // existing remote project: fetch it and surface a conflict for resolution.
    if (!expectedUpdatedAt) {
      const remote = await fetchWithTimeout(`/api/v1/projects/${encodeURIComponent(project.id)}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
      });
      if (remote.ok) {
        const body = (await remote.json()) as { project?: ProductionProject };
        return {
          ok: false,
          status: 409,
          conflict: true,
          serverUpdatedAt: body.project?.updatedAt,
          serverProject: body.project,
          error: 'На сервері вже існує проєкт. Автоматичне перезаписування заблоковано.',
        };
      }
      if (remote.status !== 404) {
        return {
          ok: false,
          status: remote.status,
          error: `Не вдалося перевірити серверну версію проєкту (HTTP ${remote.status})`,
        };
      }
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (expectedUpdatedAt) {
      headers['If-Match'] = `"${expectedUpdatedAt}"`;
    }

    const res = await fetchWithTimeout(`/api/v1/projects/${encodeURIComponent(project.id)}`, {
      method: 'PUT',
      headers,
      body: JSON.stringify({
        project,
        ...(expectedUpdatedAt ? { expectedUpdatedAt } : {}),
      }),
    });

    if (res.status === 409) {
      const body = (await res.json().catch(() => ({}))) as {
        conflict?: boolean;
        serverUpdatedAt?: string;
        serverProject?: ProductionProject;
        error?: string;
      };
      return {
        ok: false,
        status: 409,
        conflict: Boolean(body.conflict ?? true),
        serverUpdatedAt: body.serverUpdatedAt,
        serverProject: body.serverProject,
        error: body.error || 'Виявлено конфлікт версій на сервері',
      };
    }

    if (!res.ok) {
      const body = (await res.json().catch(() => ({}))) as { error?: string };
      return {
        ok: false,
        status: res.status,
        error: body.error || `Помилка синхронізації (${res.status})`,
      };
    }

    const body = (await res.json()) as { project?: ProductionProject; savedAt?: string };
    return {
      ok: true,
      status: res.status,
      project: body.project,
      serverUpdatedAt: body.project?.updatedAt ?? body.savedAt,
    };
  } catch {
    return { ok: false, offline: true };
  }
}
