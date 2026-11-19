import { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../support/create-test-app';
import { body } from '../../support/envelope';
import { http, TestHttpClient } from '../../support/http';
import { RESOURCES } from './resource.e2e-support';

describe('Resource validation (e2e) · robustez de la entrada', () => {
  let app: INestApplication;
  let api: TestHttpClient;

  beforeAll(async () => {
    app = await createTestApp();
    api = http(app);
  });

  afterAll(async () => {
    await app?.close();
  });

  // E3
  it('rechaza un payload inválido con 400, data null y errores', async () => {
    const response = await api.post(RESOURCES, { code: 'x', name: 'a' }, 400);

    const envelope = body(response);
    expect(envelope.success).toBe(false);
    expect(envelope.data).toBeNull();
    expect(envelope.errors?.length).toBeGreaterThan(0);
  });

  // E3 · robustez: amount y status pueden faltar, pero no ser null
  it.each([['amount'], ['status']])('rechaza %s null al crear con 400', async (field) => {
    await api.post(RESOURCES, { code: `E3-NULL-${field}`, name: 'Nulo', [field]: null }, 400);
  });

  // E4
  it('rechaza un campo no declarado con 400 (forbidNonWhitelisted)', async () => {
    await api.post(RESOURCES, { code: 'E4-001', name: 'Extra', extra: 'x' }, 400);
  });

  // E4
  it('amount como string numérico: caracteriza la respuesta actual (@Type(() => Number))', async () => {
    const response = await api.post(RESOURCES, {
      code: 'E4-002',
      name: 'Monto texto',
      amount: '10',
    });

    // Caracterización: lo observado está registrado en 04-caracterizacion.md.
    expect(response.status).toBe(201);
    expect(body<{ amount: number }>(response).data.amount).toBe(10);
  });
});
