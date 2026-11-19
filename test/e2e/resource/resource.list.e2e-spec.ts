import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/create-test-app';
import { body, ResourceData, seedResource } from '../../support/envelope';

describe('Resource list (e2e) · colección 0/1/n y robustez', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  // E5
  it('con 3 recursos y limit=2 la página 2 trae 1 y marca hasPreviousPage', async () => {
    await seedResource(app, { code: 'E5-001', name: 'Uno' });
    await seedResource(app, { code: 'E5-002', name: 'Dos' });
    await seedResource(app, { code: 'E5-003', name: 'Tres' });

    const response = await request(app.getHttpServer())
      .get('/api/v1/resources?page=2&limit=2')
      .expect(200);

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
    await request(app.getHttpServer()).get('/api/v1/resources?limit=999').expect(400);
  });

  // E6
  it('rechaza query params no declarados con 400', async () => {
    await request(app.getHttpServer()).get('/api/v1/resources?unknown=1').expect(400);
  });
});
