import { body } from '../../support/envelope';
import { TestHttpClient } from '../../support/http';

/** Soporte de los e2e de resource: lo específico del recurso no va en test/support/ (guía §13.4). */
export interface ResourceData {
  id: string;
  code: string;
  name: string;
  description: string | null;
  amount: number;
  status: string;
}

export const RESOURCES = '/api/v1/resources';

/** Crea un recurso vía HTTP y devuelve su data. */
export async function seedResource(
  api: TestHttpClient,
  payload: Record<string, unknown>,
): Promise<ResourceData> {
  const response = await api.post(RESOURCES, payload, 201);
  return body<ResourceData>(response).data;
}
