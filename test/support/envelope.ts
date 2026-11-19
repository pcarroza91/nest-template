import { HttpResponse } from './http';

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

export function body<T = unknown>(response: HttpResponse): Envelope<T> {
  return response.body as Envelope<T>;
}
