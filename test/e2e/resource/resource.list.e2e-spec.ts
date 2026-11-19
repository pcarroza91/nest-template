import { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../support/create-test-app';
import { body } from '../../support/envelope';
import { http, TestHttpClient } from '../../support/http';
import { ResourceData, RESOURCES, seedResource } from './resource.e2e-support';

describe('Resource list (e2e) · colección 0/1/n y robustez', () => {
  let app: INestApplication;
  let api: TestHttpClient;

  beforeAll(async () => {
    app = await createTestApp();
    api = http(app);
  });

  afterAll(async () => {
    await app?.close();
  });

  // E5
  it('con 3 recursos y limit=2 la página 2 trae 1 y marca hasPreviousPage', async () => {
    await seedResource(api, { code: 'E5-001', name: 'Uno' });
    await seedResource(api, { code: 'E5-002', name: 'Dos' });
    await seedResource(api, { code: 'E5-003', name: 'Tres' });

    const response = await api.get(`${RESOURCES}?page=2&limit=2`, 200);

    const envelope = body<ResourceData[]>(response);
    expect(envelope.data).toHaveLength(1);
    expect(envelope.meta.pagination).toMatchObject({
      page: 2,
      limit: 2,
      totalItems: 3,
      totalPages: 2,
      hasNextPage: false,
      hasPreviousPage: true,
    });
  });

  // E6
  it('rechaza limit fuera de rango con 400', async () => {
    await api.get(`${RESOURCES}?limit=999`, 400);
  });

  // E6
  it('rechaza query params no declarados con 400', async () => {
    await api.get(`${RESOURCES}?unknown=1`, 400);
  });
});
