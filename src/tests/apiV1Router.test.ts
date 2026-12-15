import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { AddressInfo } from 'node:net';
import { ApiV1RouterOptions, createStandaloneApiV1App } from '../server/apiV1Router';
import { ProductionProject } from '../types';

function createSampleProject(overrides: Partial<ProductionProject> = {}): ProductionProject {
  return {
    version: '1.0.0',
    schemaVersion: 1,
    id: 'proj-api-1',
    title: 'Ревізор (API Test)',
    author: 'М. Гоголь',
    director: 'Т. Шевченко',
    dimensions: {
      width: 12,
      depth: 8,
      apronDepth: 2,
      wingsWidth: 3,
      rearDepth: 1.5,
      prosceniumWidth: 10,
      gridStep: 0.5,
      snapToGrid: true,
      maxTotalWeightKg: 200,
    },
    catalog: [
      {
        id: 'plat-1',
        name: 'Станок',
        category: 'structure',
        width: 2,
        depth: 2,
        height: 0.4,
        isPlatform: true,
        isLoadBearing: true,
        maxLoadKg: 100,
        weight: 40,
        color: '#334155',
      },
      {
        id: 'prop-heavy',
        name: 'Колона мармурова',
        category: 'scenery',
        width: 1,
        depth: 1,
        height: 3,
        weight: 180,
        color: '#94A3B8',
      },
    ],
    actorsRoster: [],
    pictures: [{ id: 'pic-1', number: 'Картина 1', title: 'Дія 1', sceneIds: ['scene-1'] }],
    scenes: [
      {
        id: 'scene-1',
        pictureId: 'pic-1',
        number: 'Сцена 1',
        title: 'Сцена 1',
        description: '',
        durationSec: 10,
        sceneryProps: [
          {
            instanceId: 'p-plat',
            elementId: 'plat-1',
            x: 0,
            y: 2,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            z: 0,
            opacity: 1,
            visible: true,
            zOrder: 1,
          },
          {
            instanceId: 'p-col',
            elementId: 'prop-heavy',
            x: 0,
            y: 2,
            rotation: 0,
            scaleX: 1,
            scaleY: 1,
            z: 0.4,
            opacity: 1,
            visible: true,
            zOrder: 2,
          },
        ],
        actors: [],
      },
    ],
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

async function withTestServer(
  run: (baseUrl: string) => Promise<void>,
  options: ApiV1RouterOptions = {}
) {
  const app = createStandaloneApiV1App(options);
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const addr = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${addr.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('API v1: health, PUT/GET/DELETE project lifecycle, and 409 schemaVersion guard', async () => {
  await withTestServer(async (baseUrl) => {
    const healthRes = await fetch(`${baseUrl}/api/v1/health`);
    assert.equal(healthRes.status, 200);
    const health = (await healthRes.json()) as { status: string; schemaVersion: number };
    assert.equal(health.status, 'ok');
    assert.equal(health.schemaVersion, 1);

    const proj = createSampleProject();
    const putRes = await fetch(`${baseUrl}/api/v1/projects/${proj.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(proj),
    });
    assert.equal(putRes.status, 200);

    const listRes = await fetch(`${baseUrl}/api/v1/projects`);
    const listData = (await listRes.json()) as { count: number };
    assert.equal(listData.count, 1);

    const getRes = await fetch(`${baseUrl}/api/v1/projects/${proj.id}`);
    assert.equal(getRes.status, 200);

    // Reject unsupported future schemaVersion
    const futureRes = await fetch(`${baseUrl}/api/v1/projects/${proj.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...proj, schemaVersion: 99 }),
    });
    assert.equal(futureRes.status, 409);

    const delRes = await fetch(`${baseUrl}/api/v1/projects/${proj.id}`, { method: 'DELETE' });
    assert.equal(delRes.status, 200);

    const afterDel = await fetch(`${baseUrl}/api/v1/projects/${proj.id}`);
    assert.equal(afterDel.status, 404);
  });
});

test('API v1: POST /api/v1/projects/:id/safety-report computes server-side platform overload & stage weight', async () => {
  await withTestServer(async (baseUrl) => {
    const proj = createSampleProject();
    await fetch(`${baseUrl}/api/v1/projects/${proj.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(proj),
    });

    const safetyRes = await fetch(`${baseUrl}/api/v1/projects/${proj.id}/safety-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ sceneId: 'scene-1' }),
    });
    assert.equal(safetyRes.status, 200);
    const body = (await safetyRes.json()) as {
      report: {
        totalStageWeightKg: number;
        weightLimitExceeded: boolean;
        overloadedPlatforms: Array<{ isOverloaded: boolean; currentLoadKg: number }>;
        platformLoadsById: Record<string, { isOverloaded: boolean; currentLoadKg: number }>;
      };
    };

    assert.equal(body.report.totalStageWeightKg, 220);
    assert.equal(body.report.weightLimitExceeded, true);
    assert.equal(body.report.platformLoadsById['p-plat'].currentLoadKg, 180);
    assert.equal(body.report.platformLoadsById['p-plat'].isOverloaded, true);
    assert.equal(body.report.overloadedPlatforms.length, 1);
  });
});

test('API v1: sets security headers, enforces Bearer token when configured, rate limits, and detects 409 sync conflicts', async () => {
  await withTestServer(
    async (baseUrl) => {
      // 1. /health remains open and emits security headers without x-powered-by
      const healthRes = await fetch(`${baseUrl}/api/v1/health`);
      assert.equal(healthRes.status, 200);
      assert.equal(healthRes.headers.get('x-powered-by'), null);
      assert.equal(healthRes.headers.get('x-content-type-options'), 'nosniff');

      // 2. Unauthenticated request is rejected (401); bad token is rejected (403)
      const unauthRes = await fetch(`${baseUrl}/api/v1/projects`);
      assert.equal(unauthRes.status, 401);

      const badAuthRes = await fetch(`${baseUrl}/api/v1/projects`, {
        headers: { Authorization: 'Bearer wrong-token' },
      });
      assert.equal(badAuthRes.status, 403);

      // 3. Valid token succeeds and returns ETag / savedAt
      const proj = createSampleProject();
      const authHeaders = {
        'Content-Type': 'application/json',
        Authorization: 'Bearer secret-test-token',
      };
      const put1 = await fetch(`${baseUrl}/api/v1/projects/${proj.id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify(proj),
      });
      assert.equal(put1.status, 200);
      const put1Body = (await put1.json()) as { savedAt: string };
      assert.ok(put1Body.savedAt);

      // 4. Stale expectedUpdatedAt triggers 409 Conflict
      const conflictRes = await fetch(`${baseUrl}/api/v1/projects/${proj.id}`, {
        method: 'PUT',
        headers: authHeaders,
        body: JSON.stringify({
          project: proj,
          expectedUpdatedAt: '2020-01-01T00:00:00.000Z',
        }),
      });
      assert.equal(conflictRes.status, 409);
      const conflictBody = (await conflictRes.json()) as { conflict: boolean };
      assert.equal(conflictBody.conflict, true);

      // 5. Rate limiter triggers 429 once limit exceeded
      const overLimit = await fetch(`${baseUrl}/api/v1/projects`, {
        headers: { Authorization: 'Bearer secret-test-token' },
      });
      assert.equal(overLimit.status, 429);
    },
    { apiToken: 'secret-test-token', rateLimitMax: 5 }
  );
});
