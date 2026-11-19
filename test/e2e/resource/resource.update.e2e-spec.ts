import { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../support/create-test-app';
import { body } from '../../support/envelope';
import { http, HttpResponse, TestHttpClient } from '../../support/http';
import { ResourceData, RESOURCES, seedResource } from './resource.e2e-support';

describe('Resource update (e2e) · caso de uso, bordes y transición de estados', () => {
  let app: INestApplication;
  let api: TestHttpClient;

  const patch = (
    id: string,
    payload: Record<string, unknown>,
    status: number,
  ): Promise<HttpResponse> => api.patch(`${RESOURCES}/${id}`, payload, status);

  beforeAll(async () => {
    app = await createTestApp();
    api = http(app);
  });

  afterAll(async () => {
    await app?.close();
  });

  // E7
  it('actualiza nombre y estado de DRAFT a ACTIVE', async () => {
    const created = await seedResource(api, { code: 'E7-001', name: 'Original' });

    const response = await patch(created.id, { name: 'Actualizado', status: 'ACTIVE' }, 200);

    expect(body<ResourceData>(response).data).toMatchObject({
      name: 'Actualizado',
      status: 'ACTIVE',
    });
  });

  // E8
  it.each([[0], [1500.5]])('acepta amount %p como valor válido', async (amount) => {
    const created = await seedResource(api, {
      code: `E8-${String(amount).replaceAll('.', '_')}`,
      name: 'Monto',
      amount: 10,
    });

    const response = await patch(created.id, { amount }, 200);

    expect(body<ResourceData>(response).data.amount).toBe(amount);
  });

  // E8 · description admite null y la borra (contrato: type [string, null])
  it('acepta description null y la deja en null', async () => {
    const created = await seedResource(api, {
      code: 'E8-NULL',
      name: 'Con descripción',
      description: 'algo',
    });

    const response = await patch(created.id, { description: null }, 200);

    expect(body<ResourceData>(response).data.description).toBeNull();
  });

  // E9 · robustez: null solo se admite donde el contrato lo declara (description)
  it.each([['name'], ['amount'], ['status']])('rechaza %s null con 400', async (field) => {
    const created = await seedResource(api, { code: `E9-NULL-${field}`, name: 'Nulo' });

    await patch(created.id, { [field]: null }, 400);
  });

  // E9
  it('rechaza amount negativo con 400 antes de llegar al business', async () => {
    const created = await seedResource(api, { code: 'E9-001', name: 'Negativo' });

    await patch(created.id, { amount: -1 }, 400);
  });

  // E10
  it('rechaza la transición ACTIVE a DRAFT con 422 BUSINESS_RULE_VIOLATION', async () => {
    const created = await seedResource(api, { code: 'E10-001', name: 'Activo', status: 'ACTIVE' });

    const response = await patch(created.id, { status: 'DRAFT' }, 422);

    expect(body(response).errors?.[0].code).toBe('BUSINESS_RULE_VIOLATION');
  });

  // E11
  it('rechaza cualquier PATCH sobre un recurso SUSPENDED con 422, incluso reactivarlo', async () => {
    const created = await seedResource(api, {
      code: 'E11-001',
      name: 'Suspendido',
      status: 'SUSPENDED',
    });

    // Defecto caracterizado (deuda de ref-resource-align): reactivar un SUSPENDED es inalcanzable.
    const response = await patch(created.id, { status: 'ACTIVE' }, 422);

    expect(body(response).errors?.[0].code).toBe('BUSINESS_RULE_VIOLATION');
  });

  // E12
  it('responde 404 ENTITY_NOT_FOUND con un id inexistente', async () => {
    const response = await patch('3f1a2b4c-0000-4000-8000-0000000000ff', { name: 'Nada' }, 404);

    expect(body(response).errors?.[0].code).toBe('ENTITY_NOT_FOUND');
  });

  // E12
  it('responde 400 con un id que no es UUID', async () => {
    await patch('no-es-uuid', { name: 'Nada' }, 400);
  });
});
