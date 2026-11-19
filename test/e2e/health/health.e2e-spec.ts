import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/create-test-app';

describe('Health (e2e) · caso de uso', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  // E17
  it('responde liveness 200 fuera del prefijo y sin versión', () => {
    return request(app.getHttpServer()).get('/health/liveness').expect(200);
  });

  // E17
  it('no expone liveness bajo el prefijo /api/v1', () => {
    return request(app.getHttpServer()).get('/api/v1/health/liveness').expect(404);
  });
});
