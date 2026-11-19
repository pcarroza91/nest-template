import { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../support/create-test-app';
import { http, TestHttpClient } from '../../support/http';

describe('Health (e2e) · caso de uso', () => {
  let app: INestApplication;
  let api: TestHttpClient;

  beforeAll(async () => {
    app = await createTestApp();
    api = http(app);
  });

  afterAll(async () => {
    await app?.close();
  });

  // E17 · el cuerpo se valida contra HealthCheckResult del contrato
  it('responde /health 200 con el estado de la base y la memoria', async () => {
    await api.get('/health', 200);
  });

  // E17
  it('responde liveness 200 fuera del prefijo y sin versión', async () => {
    await api.get('/health/liveness', 200);
  });

  // E17
  it('no expone liveness bajo el prefijo /api/v1', async () => {
    await api.get('/api/v1/health/liveness', 404);
  });
});
