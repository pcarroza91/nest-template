import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/create-test-app';
import { body, ResourceData, seedResource } from '../../support/envelope';

describe('Resource remove (e2e) · caso de uso', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  // E16
  it('hace soft delete: 204, luego GET por id da 404 y sale del listado', async () => {
    const created = await seedResource(app, { code: 'E16-001', name: 'Borrar' });

    await request(app.getHttpServer()).delete(`/api/v1/resources/${created.id}`).expect(204);

    await request(app.getHttpServer()).get(`/api/v1/resources/${created.id}`).expect(404);
    const list = await request(app.getHttpServer()).get('/api/v1/resources').expect(200);
    expect(body<ResourceData[]>(list).data).toHaveLength(0);
  });
});
