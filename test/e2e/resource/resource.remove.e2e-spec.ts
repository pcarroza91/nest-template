import { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../support/create-test-app';
import { body } from '../../support/envelope';
import { http, TestHttpClient } from '../../support/http';
import { ResourceData, RESOURCES, seedResource } from './resource.e2e-support';

describe('Resource remove (e2e) · caso de uso', () => {
  let app: INestApplication;
  let api: TestHttpClient;

  beforeAll(async () => {
    app = await createTestApp();
    api = http(app);
  });

  afterAll(async () => {
    await app?.close();
  });

  // E16
  it('hace soft delete: 204, luego GET por id da 404 y sale del listado', async () => {
    const created = await seedResource(api, { code: 'E16-001', name: 'Borrar' });

    await api.delete(`${RESOURCES}/${created.id}`, 204);

    await api.get(`${RESOURCES}/${created.id}`, 404);
    const list = await api.get(RESOURCES, 200);
    expect(body<ResourceData[]>(list).data).toHaveLength(0);
  });
});
