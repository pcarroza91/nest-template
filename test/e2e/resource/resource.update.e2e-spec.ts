import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { createTestApp } from '../../support/create-test-app';
import { body, ResourceData, seedResource } from '../../support/envelope';

describe('Resource update (e2e) · caso de uso, bordes y transición de estados', () => {
  let app: INestApplication;

  const patch = (id: string, payload: Record<string, unknown>): request.Test =>
    request(app.getHttpServer()).patch(`/api/v1/resources/${id}`).send(payload);

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  // E7
  it('actualiza nombre y estado de DRAFT a ACTIVE', async () => {
    const created = await seedResource(app, { code: 'E7-001', name: 'Original' });

    const response = await patch(created.id, { name: 'Actualizado', status: 'ACTIVE' }).expect(200);

    expect(body<ResourceData>(response).data).toMatchObject({
      name: 'Actualizado',
      status: 'ACTIVE',
    });
  });

  // E8
  it.each([[0], [1500.5]])('acepta amount %p como valor válido', async (amount) => {
    const created = await seedResource(app, {
      code: `E8-${String(amount).replace('.', '_')}`,
      name: 'Monto',
      amount: 10,
    });

    const response = await patch(created.id, { amount }).expect(200);

    expect(body<ResourceData>(response).data.amount).toBe(amount);
  });

  // E9
  it('rechaza amount negativo con 400 antes de llegar al business', async () => {
    const created = await seedResource(app, { code: 'E9-001', name: 'Negativo' });

    await patch(created.id, { amount: -1 }).expect(400);
  });

  // E10
  it('rechaza la transición ACTIVE a DRAFT con 422 BUSINESS_RULE_VIOLATION', async () => {
    const created = await seedResource(app, { code: 'E10-001', name: 'Activo', status: 'ACTIVE' });

    const response = await patch(created.id, { status: 'DRAFT' }).expect(422);

    expect(body(response).errors?.[0].code).toBe('BUSINESS_RULE_VIOLATION');
  });

  // E11
  it('rechaza cualquier PATCH sobre un recurso SUSPENDED con 422, incluso reactivarlo', async () => {
    const created = await seedResource(app, {
      code: 'E11-001',
      name: 'Suspendido',
      status: 'SUSPENDED',
    });

    // TODO(caracterización): defecto, reactivar un SUSPENDED es inalcanzable
    const response = await patch(created.id, { status: 'ACTIVE' }).expect(422);

    expect(body(response).errors?.[0].code).toBe('BUSINESS_RULE_VIOLATION');
  });

  // E12
  it('responde 404 ENTITY_NOT_FOUND con un id inexistente', async () => {
    const response = await patch('3f1a2b4c-0000-4000-8000-0000000000ff', { name: 'Nada' }).expect(
      404,
    );

    expect(body(response).errors?.[0].code).toBe('ENTITY_NOT_FOUND');
  });

  // E12
  it('responde 400 con un id que no es UUID', async () => {
    await patch('no-es-uuid', { name: 'Nada' }).expect(400);
  });
});
