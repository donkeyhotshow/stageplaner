import { ProductionProject } from '../types';
import { INITIAL_PRODUCTION, STANDARD_CATALOG } from '../data/defaultCatalog';
import { indexedDbBackend } from './indexedDbStore';
import { fetchServerProject } from './remoteWorkspaceSync';
import { normalizeProjectMasterScenery } from '../utils/migration';

export const PROJECT_LIBRARY_STORAGE_KEY = 'stagecraft_projects_library_v1';

export interface ProjectSummary {
  id: string;
  title: string;
  director?: string;
  sceneCount: number;
  width: number;
  depth: number;
  updatedAt: string;
  source: 'local' | 'demo' | 'server';
}

function normalizeLoadedProject(raw: ProductionProject): ProductionProject {
  const existingIds = new Set((raw.catalog || []).map((c) => c.id));
  const mergedCatalog = [
    ...(raw.catalog || []),
    ...STANDARD_CATALOG.filter((item) => !existingIds.has(item.id)),
  ];
  return normalizeProjectMasterScenery({
    ...raw,
    catalog: mergedCatalog,
  });
}

function readLocalLibraryMap(): Record<string, ProductionProject> {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(PROJECT_LIBRARY_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, ProductionProject>;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed;
  } catch {
    return {};
  }
}

function writeLocalLibraryMap(map: Record<string, ProductionProject>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(PROJECT_LIBRARY_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore localStorage quota overflow; IndexedDB holds full copies
  }
}

export function upsertProjectInLocalLibrary(project: ProductionProject): void {
  const map = readLocalLibraryMap();
  map[project.id] = project;
  // Keep up to 12 most recently updated projects in localStorage mirror
  const entries = Object.values(map).sort((a, b) =>
    (b.updatedAt || '').localeCompare(a.updatedAt || '')
  );
  const trimmed: Record<string, ProductionProject> = {};
  for (const item of entries.slice(0, 12)) {
    trimmed[item.id] = item;
  }
  writeLocalLibraryMap(trimmed);
}

export async function listAvailableProjects(
  activeProject: ProductionProject
): Promise<ProjectSummary[]> {
  const byId = new Map<string, ProjectSummary>();

  const register = (p: ProductionProject, source: ProjectSummary['source']) => {
    const prev = byId.get(p.id);
    if (prev && (prev.updatedAt || '') > (p.updatedAt || '')) return;
    byId.set(p.id, {
      id: p.id,
      title: p.title || 'Без назви',
      director: p.director,
      sceneCount: Array.isArray(p.scenes) ? p.scenes.length : 0,
      width: p.dimensions?.width ?? 12,
      depth: p.dimensions?.depth ?? 8,
      updatedAt: p.updatedAt || p.createdAt || new Date().toISOString(),
      source,
    });
  };

  register(activeProject, 'local');
  register(INITIAL_PRODUCTION, 'demo');

  const localMap = readLocalLibraryMap();
  for (const p of Object.values(localMap)) {
    if (p && p.id) register(p, 'local');
  }

  if (indexedDbBackend.isAvailable() && indexedDbBackend.listProjects) {
    try {
      const idbProjects = await indexedDbBackend.listProjects();
      for (const p of idbProjects) {
        if (p && p.id) register(p, 'local');
      }
    } catch {
      // Ignore IndexedDB error
    }
  }

  if (typeof fetch === 'function' && (typeof navigator === 'undefined' || navigator.onLine !== false)) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const res = await fetch('/api/v1/projects', {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as {
          projects?: Array<{
            id: string;
            title: string;
            director?: string;
            sceneCount?: number;
            dimensions?: { width?: number; depth?: number };
            updatedAt?: string;
          }>;
        };
        if (Array.isArray(data.projects)) {
          for (const srv of data.projects) {
            if (!srv?.id) continue;
            const prev = byId.get(srv.id);
            if (!prev || (srv.updatedAt || '') > (prev.updatedAt || '')) {
              byId.set(srv.id, {
                id: srv.id,
                title: srv.title || 'Без назви',
                director: srv.director,
                sceneCount: srv.sceneCount ?? 0,
                width: srv.dimensions?.width ?? 12,
                depth: srv.dimensions?.depth ?? 8,
                updatedAt: srv.updatedAt || new Date().toISOString(),
                source: 'server',
              });
            }
          }
        }
      }
    } catch {
      // Server optional / offline
    }
  }

  return Array.from(byId.values()).sort((a, b) => {
    if (a.id === activeProject.id) return -1;
    if (b.id === activeProject.id) return 1;
    return (b.updatedAt || '').localeCompare(a.updatedAt || '');
  });
}

export async function loadProjectById(projectId: string): Promise<ProductionProject | null> {
  if (indexedDbBackend.isAvailable()) {
    try {
      const fromIdb = await indexedDbBackend.getProject(projectId);
      if (fromIdb) return normalizeLoadedProject(fromIdb);
    } catch {
      // Ignore
    }
  }

  const localMap = readLocalLibraryMap();
  if (localMap[projectId]) {
    return normalizeLoadedProject(localMap[projectId]);
  }

  const remote = await fetchServerProject(projectId);
  if (remote.ok && remote.project) {
    return normalizeLoadedProject(remote.project);
  }

  if (projectId === INITIAL_PRODUCTION.id) {
    return normalizeLoadedProject(INITIAL_PRODUCTION);
  }

  return null;
}
