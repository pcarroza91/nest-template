import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/create-test-app';
import { body } from '../../support/envelope';

describe('Resource validation (e2e) · robustez de la entrada', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  // E3
  it('rechaza un payload inválido con 400, data null y errores', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/resources')
      .send({ code: 'x', name: 'a' })
      .expect(400);

    const envelope = body(response);
    expect(envelope.success).toBe(false);
    expect(envelope.data).toBeNull();
    expect(envelope.errors?.length).toBeGreaterThan(0);
  });

  // E4
  it('rechaza un campo no declarado con 400 (forbidNonWhitelisted)', async () => {
    await request(app.getHttpServer())
      .post('/api/v1/resources')
      .send({ code: 'E4-001', name: 'Extra', extra: 'x' })
      .expect(400);
  });

  // E4
  it('amount como string numérico: caracteriza la respuesta actual (@Type(() => Number))', async () => {
    const response = await request(app.getHttpServer())
      .post('/api/v1/resources')
      .send({ code: 'E4-002', name: 'Monto texto', amount: '10' });

    // TODO(caracterización): se registra lo observado en 04-caracterizacion.md
    expect(response.status).toBe(201);
    expect(body<{ amount: number }>(response).data.amount).toBe(10);
  });
});
