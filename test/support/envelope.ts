import { INestApplication } from '@nestjs/common';
import request from 'supertest';

export interface Envelope<T = unknown> {
  success: boolean;
  statusCode: number;
  message: string;
  data: T;
  errors: Array<{ code: string; message: string }> | null;
  meta: {
    timestamp: string;
    path: string;
    pagination?: Record<string, unknown>;
  };
}

export interface ResourceData {
  id: string;
  code: string;
  name: string;
  description: string | null;
  amount: number;
  status: string;
}

export function body<T = unknown>(response: request.Response): Envelope<T> {
  return response.body as Envelope<T>;
}

/** Crea un recurso vía HTTP y devuelve su data. */
export async function seedResource(
  app: INestApplication,
  payload: Record<string, unknown>,
): Promise<ResourceData> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/resources')
    .send(payload)
    .expect(201);

  return body<ResourceData>(response).data;
}
