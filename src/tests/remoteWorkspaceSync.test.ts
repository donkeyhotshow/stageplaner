import test from 'node:test';
import assert from 'node:assert/strict';
import { pushProjectToServer } from '../storage/remoteWorkspaceSync';
import type { ProductionProject } from '../types';

function sampleProject(): ProductionProject {
  return {
    version: '1.0.0',
    schemaVersion: 1,
    id: 'sync-project',
    title: 'Sync test',
    author: 'Test author',
    director: 'Test director',
    dimensions: {
      width: 10,
      depth: 8,
      apronDepth: 2,
      wingsWidth: 2,
      rearDepth: 1,
      prosceniumWidth: 8,
      gridStep: 0.5,
      snapToGrid: true,
    },
    catalog: [],
    actorsRoster: [],
    pictures: [],
    scenes: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  };
}

test('first sync refuses to overwrite an existing server project', async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = (async () => {
    calls += 1;
    return new Response(JSON.stringify({
      project: { ...sampleProject(), title: 'Remote version', updatedAt: '2026-02-01T00:00:00.000Z' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const result = await pushProjectToServer(sampleProject());
    assert.equal(calls, 1);
    assert.equal(result.ok, false);
    assert.equal(result.conflict, true);
    assert.equal(result.serverProject?.title, 'Remote version');
    assert.equal(result.serverUpdatedAt, '2026-02-01T00:00:00.000Z');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('first sync creates a project only when the server confirms it is absent', async () => {
  const originalFetch = globalThis.fetch;
  const methods: string[] = [];
  globalThis.fetch = (async (_input: RequestInfo | URL, init?: RequestInit) => {
    methods.push(init?.method ?? 'GET');
    if (init?.method === 'GET') return new Response(null, { status: 404 });
    return new Response(JSON.stringify({
      project: { ...sampleProject(), updatedAt: '2026-02-01T00:00:00.000Z' },
    }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  try {
    const result = await pushProjectToServer(sampleProject());
    assert.deepEqual(methods, ['GET', 'PUT']);
    assert.equal(result.ok, true);
    assert.equal(result.serverUpdatedAt, '2026-02-01T00:00:00.000Z');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
