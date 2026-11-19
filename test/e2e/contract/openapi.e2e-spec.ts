import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { INestApplication } from '@nestjs/common';
import { createTestApp } from '../../support/create-test-app';
import {
  HTTP_METHODS,
  loadContract,
  OPENAPI_PATH,
  validateSchema,
} from '../../support/openapi-contract';

const run = promisify(execFile);

/**
 * swagger-parser es ESM puro y el transform de jest es CommonJS: se ejecuta en un proceso de Node
 * aparte, que falla (exit != 0) si el documento no es un OpenAPI válido.
 */
async function validateWithSwaggerParser(file: string): Promise<void> {
  const script = `import SwaggerParser from '@apidevtools/swagger-parser'; await SwaggerParser.validate(process.argv[1]);`;
  await run(process.execPath, ['--input-type=module', '-e', script, file], { cwd: process.cwd() });
}

interface ExpressLayer {
  route?: { path: string; methods: Record<string, boolean> };
}

/** Pares `MÉTODO /ruta` registrados en el router de Express, con `:id` normalizado a `{id}`. */
function registeredRoutes(app: INestApplication): string[] {
  const instance = app.getHttpAdapter().getInstance() as { router: { stack: ExpressLayer[] } };
  return (
    instance.router.stack
      // Nest registra cada handler con un solo método; las rutas con todos los métodos son su middleware interno.
      .filter((layer) => layer.route && Object.keys(layer.route.methods).length === 1)
      .flatMap(({ route }) =>
        Object.keys(route!.methods).map(
          (method) => `${method.toUpperCase()} ${route!.path.replaceAll(/:(\w+)/g, '{$1}')}`,
        ),
      )
      .sort()
  );
}

function documentedRoutes(): string[] {
  return Object.entries(loadContract().paths)
    .flatMap(([path, item]) =>
      HTTP_METHODS.filter((method) => item[method]).map(
        (method) => `${method.toUpperCase()} ${path}`,
      ),
    )
    .sort();
}

const VALID_RESOURCE = {
  id: '3f1a2b4c-0000-4000-8000-0000000000aa',
  code: 'RES-001',
  name: 'Recurso',
  description: null,
  amount: 10,
  status: 'DRAFT',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

describe('Contrato OpenAPI (e2e) · el YAML es la fuente de verdad', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await createTestApp();
  });

  afterAll(async () => {
    await app?.close();
  });

  // C1
  it('es un documento OpenAPI 3.1 válido', async () => {
    await expect(validateWithSwaggerParser(OPENAPI_PATH)).resolves.toBeUndefined();
    expect(loadContract().openapi).toBe('3.1.0');
  });

  // C2
  it('toda ruta registrada en Nest está documentada en paths con su método', () => {
    const missing = registeredRoutes(app).filter((route) => !documentedRoutes().includes(route));

    expect(missing).toEqual([]);
  });

  // C3
  it('todo path y método del YAML existe en Nest', () => {
    const missing = documentedRoutes().filter((route) => !registeredRoutes(app).includes(route));

    expect(missing).toEqual([]);
  });

  // C5
  it('acepta un ResourceResponse válido', () => {
    expect(() => validateSchema('ResourceResponse', VALID_RESOURCE)).not.toThrow();
  });

  // C5
  it('rechaza un ResourceResponse con un campo no declarado', () => {
    expect(() => validateSchema('ResourceResponse', { ...VALID_RESOURCE, password: 'x' })).toThrow(
      /no cumple el contrato/,
    );
  });

  // C5
  it('rechaza un ResourceResponse sin un campo requerido', () => {
    const withoutName: Partial<typeof VALID_RESOURCE> = { ...VALID_RESOURCE };
    delete withoutName.name;

    expect(() => validateSchema('ResourceResponse', withoutName)).toThrow(/no cumple el contrato/);
  });
});
