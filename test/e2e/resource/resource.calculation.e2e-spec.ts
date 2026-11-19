import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/create-test-app';
import { body, seedResource } from '../../support/envelope';

interface CalculationData {
  baseAmount: number;
  adjustments: number;
  total: number;
  appliedRules: string[];
}

describe('Resource calculation (e2e) · caso de uso y partición inválida', () => {
  let app: INestApplication;

  const calculate = (id: string): request.Test =>
    request(app.getHttpServer()).get(`/api/v1/resources/${id}/calculation`);

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  // E13
  it('calcula DRAFT de 2 000 000 con penalización y descuento por volumen', async () => {
    const created = await seedResource(app, { code: 'E13-001', name: 'Grande', amount: 2000000 });

    const response = await calculate(created.id).expect(200);

    const data = body<CalculationData>(response).data;
    expect(data).toMatchObject({ baseAmount: 2000000, adjustments: -140000, total: 1860000 });
    expect(data.appliedRules).toHaveLength(2);
  });

  // E14
  it('redondea la mitad negativa hacia +infinito (DRAFT 2,5 da -0.12)', async () => {
    const created = await seedResource(app, { code: 'E14-001', name: 'Chico', amount: 2.5 });

    const response = await calculate(created.id).expect(200);

    // TODO(caracterización): defecto, Math.round de -12.5 da -12 y no -13
    expect(body<CalculationData>(response).data.adjustments).toBe(-0.12);
  });

  // E15
  it('rechaza el cálculo de un recurso CLOSED con 422', async () => {
    const created = await seedResource(app, { code: 'E15-001', name: 'Cerrado', status: 'CLOSED' });

    const response = await calculate(created.id).expect(422);

    expect(body(response).errors?.[0].code).toBe('BUSINESS_RULE_VIOLATION');
  });
});
