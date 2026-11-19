import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { validateResponse } from './openapi-contract';

export type HttpResponse = request.Response;

/**
 * Cliente HTTP de los e2e. Cada llamada verifica el código esperado y devuelve una `Promise` real:
 * supertest devuelve un `Test` que solo es *thenable*, y esperarlo con `await` es un code smell
 * (Sonar S4123). Cada respuesta se valida además contra openapi/openapi.yaml. Sin `status`, la llamada no verifica el código (caracterización).
 */
export interface TestHttpClient {
  get(url: string, status: number): Promise<HttpResponse>;
  post(url: string, payload: object, status?: number): Promise<HttpResponse>;
  patch(url: string, payload: object, status: number): Promise<HttpResponse>;
  delete(url: string, status: number): Promise<HttpResponse>;
}

function settle(test: request.Test, status?: number): Promise<HttpResponse> {
  const checked = status === undefined ? test : test.expect(status);
  return new Promise((resolve, reject) => {
    checked.end((error: Error | null, response: HttpResponse) => {
      if (error) {
        reject(error);
        return;
      }
      try {
        validateResponse(
          test.method,
          new URL(test.url).pathname,
          response.status,
          response.body,
          response.text.length > 0,
        );
      } catch (violation) {
        reject(violation as Error);
        return;
      }
      resolve(response);
    });
  });
}

export function http(app: INestApplication): TestHttpClient {
  const agent = () => request(app.getHttpServer());
  return {
    get: (url, status) => settle(agent().get(url), status),
    post: (url, payload, status) => settle(agent().post(url).send(payload), status),
    patch: (url, payload, status) => settle(agent().patch(url).send(payload), status),
    delete: (url, status) => settle(agent().delete(url), status),
  };
}
