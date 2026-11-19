import { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../support/create-test-app';
import { body } from '../../support/envelope';
import { http, TestHttpClient } from '../../support/http';
import { ResourceData, RESOURCES } from './resource.e2e-support';

describe('Resource list (e2e) · colección vacía', () => {
  let app: INestApplication;
  let api: TestHttpClient;

  beforeAll(async () => {
    app = await createTestApp();
    api = http(app);
  });

  afterAll(async () => {
    await app?.close();
  });

  // E5 · en su propio archivo: la app arranca con la base vacía y el caso no depende del orden (TD-R17)
  it('devuelve data vacía y totalItems 0 cuando no hay recursos', async () => {
    const response = await api.get(RESOURCES, 200);

    const envelope = body<ResourceData[]>(response);
    expect(envelope.data).toEqual([]);
    expect(envelope.meta.pagination).toMatchObject({ totalItems: 0, hasNextPage: false });
  });
});
