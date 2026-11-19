import { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../support/create-test-app';
import { body } from '../../support/envelope';
import { http, HttpResponse, TestHttpClient } from '../../support/http';
import { RESOURCES, seedResource } from './resource.e2e-support';

interface CalculationData {
  baseAmount: number;
  adjustments: number;
  total: number;
  appliedRules: string[];
}

describe('Resource calculation (e2e) · caso de uso y partición inválida', () => {
  let app: INestApplication;
  let api: TestHttpClient;

  const calculate = (id: string, status: number): Promise<HttpResponse> =>
    api.get(`${RESOURCES}/${id}/calculation`, status);

  beforeAll(async () => {
    app = await createTestApp();
    api = http(app);
  });

  afterAll(async () => {
    await app?.close();
  });

  // E13
  it('calcula DRAFT de 2 000 000 con penalización y descuento por volumen', async () => {
    const created = await seedResource(api, { code: 'E13-001', name: 'Grande', amount: 2000000 });

    const response = await calculate(created.id, 200);

    const data = body<CalculationData>(response).data;
    expect(data).toMatchObject({ baseAmount: 2000000, adjustments: -140000, total: 1860000 });
    expect(data.appliedRules).toHaveLength(2);
  });

  // E14
  it('redondea la mitad negativa hacia +infinito (DRAFT 2,5 da -0.12)', async () => {
    const created = await seedResource(api, { code: 'E14-001', name: 'Chico', amount: 2.5 });

    const response = await calculate(created.id, 200);

    // Defecto caracterizado (deuda de ref-resource-align): Math.round de -12.5 da -12 y no -13.
    const adjustments = body<CalculationData>(response).data.adjustments;
    expect(adjustments).toBeGreaterThanOrEqual(-0.121);
    expect(adjustments).toBeLessThanOrEqual(-0.119);
  });

  // E15
  it('rechaza el cálculo de un recurso CLOSED con 422', async () => {
    const created = await seedResource(api, { code: 'E15-001', name: 'Cerrado', status: 'CLOSED' });

    const response = await calculate(created.id, 422);

    expect(body(response).errors?.[0].code).toBe('BUSINESS_RULE_VIOLATION');
  });
});
