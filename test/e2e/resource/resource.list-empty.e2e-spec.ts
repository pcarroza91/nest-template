import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/create-test-app';
import { body, ResourceData } from '../../support/envelope';

describe('Resource list (e2e) · colección vacía', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  // E5 · en su propio archivo: la app arranca con la base vacía y el caso no depende del orden (TD-R17)
  it('devuelve data vacía y totalItems 0 cuando no hay recursos', async () => {
    const response = await request(app.getHttpServer()).get('/api/v1/resources').expect(200);

    const envelope = body<ResourceData[]>(response);
    expect(envelope.data).toEqual([]);
    expect(envelope.meta.pagination).toMatchObject({ totalItems: 0, hasNextPage: false });
  });
});
