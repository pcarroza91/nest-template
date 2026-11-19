import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/create-test-app';
import { body, ResourceData, seedResource } from '../../support/envelope';

describe('Resource create (e2e) · caso de uso y partición inválida', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  // E1
  it('crea un recurso, queda en DRAFT por defecto y responde con el sobre estándar', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/resources')
      .send({ code: 'E1-001', name: 'Recurso e2e', amount: 2000000 })
      .expect(201);

    const envelope = body<ResourceData>(response);
    expect(envelope).toMatchObject({
      success: true,
      statusCode: 201,
      message: 'Recurso creado correctamente',
      errors: null,
    });
    expect(envelope.meta.path).toBe('/api/v1/resources');
    expect(typeof envelope.meta.timestamp).toBe('string');
    expect(envelope.data).toMatchObject({ code: 'E1-001', amount: 2000000, status: 'DRAFT' });
    expect(typeof envelope.data.id).toBe('string');
  });

  // E2
  it('rechaza un código duplicado con 409 DUPLICATE_ENTITY', async () => {
    await seedResource(app, { code: 'E2-001', name: 'Original' });

    const response = await request(app.getHttpServer())
      .post('/api/v1/resources')
      .send({ code: 'E2-001', name: 'Duplicado' })
      .expect(409);

    const envelope = body(response);
    expect(envelope.success).toBe(false);
    expect(envelope.errors?.[0].code).toBe('DUPLICATE_ENTITY');
  });
});
