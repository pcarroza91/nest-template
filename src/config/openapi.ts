import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

/**
 * Contrato de la API: openapi/openapi.yaml en la raíz del repo es la fuente de verdad de la
 * documentación. Funciona igual desde src/ (desarrollo) y desde dist/ (build e imagen).
 */
export const OPENAPI_FILE = join(__dirname, '..', '..', 'openapi', 'openapi.yaml');

export function loadOpenApiDocument(file = OPENAPI_FILE): Record<string, unknown> {
  return parse(readFileSync(file, 'utf8')) as Record<string, unknown>;
}
