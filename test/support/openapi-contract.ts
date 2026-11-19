import Ajv2020, { ValidateFunction } from 'ajv/dist/2020';
import addFormats from 'ajv-formats';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parse } from 'yaml';

/**
 * Contrato OpenAPI de la API (openapi/openapi.yaml) como oráculo de los e2e: dado método, URL real,
 * status y cuerpo, valida el cuerpo contra el esquema de esa respuesta. Se compila una vez por proceso.
 */

export const OPENAPI_PATH = join(__dirname, '..', '..', 'openapi', 'openapi.yaml');
export const HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'] as const;

const ROOT_ID = 'https://contract.local/openapi.json';
const ERROR_SCHEMA = '#/components/schemas/ApiError';

interface ResponseObject {
  $ref?: string;
  content?: Record<string, { schema?: unknown }>;
}
type Operation = { responses?: Record<string, ResponseObject> };
export interface OpenApiDocument {
  openapi: string;
  paths: Record<string, Record<string, Operation>>;
  components: Record<string, Record<string, unknown>>;
}

interface PathTemplate {
  template: string;
  regex: RegExp;
}

let document: OpenApiDocument | undefined;
let ajv: Ajv2020 | undefined;
let templates: PathTemplate[] | undefined;
const compiled = new Map<string, ValidateFunction>();

export function loadContract(): OpenApiDocument {
  if (!document) {
    document = parse(readFileSync(OPENAPI_PATH, 'utf8')) as OpenApiDocument;
  }
  return document;
}

function getAjv(): Ajv2020 {
  if (!ajv) {
    ajv = new Ajv2020({ strict: false, allErrors: true });
    addFormats(ajv);
    ajv.addSchema({ $id: ROOT_ID, ...loadContract() });
  }
  return ajv;
}

function pathTemplates(): PathTemplate[] {
  templates ??= Object.keys(loadContract().paths).map((template) => ({
    template,
    regex: new RegExp(`^${template.replaceAll(/\{[^}]+\}/g, '[^/]+')}$`),
  }));
  return templates;
}

function resolveRef(ref: string): ResponseObject {
  const pointer = ref.replace(/^#\//, '').split('/');
  return pointer.reduce<unknown>(
    (node, key) => (node as Record<string, unknown>)[key],
    loadContract(),
  ) as ResponseObject;
}

function validator(pointer: string): ValidateFunction {
  let validate = compiled.get(pointer);
  if (!validate) {
    validate = getAjv().getSchema(`${ROOT_ID}#${pointer}`);
    if (!validate) {
      throw new Error(`El contrato no tiene el esquema ${pointer}`);
    }
    compiled.set(pointer, validate);
  }
  return validate;
}

function escapePointer(segment: string): string {
  return segment.replaceAll('~', '~0').replaceAll('/', '~1');
}

function check(label: string, pointer: string, body: unknown): void {
  const validate = validator(pointer);
  if (!validate(body)) {
    const errors = (validate.errors ?? [])
      .map((e) => `  ${e.instancePath || '/'} ${e.message} ${JSON.stringify(e.params)}`)
      .join('\n');
    throw new Error(`${label}: el cuerpo no cumple el contrato\n${errors}`);
  }
}

/** Path del contrato (`/api/v1/resources/{id}`) que corresponde a una URL real, o undefined. */
export function matchPath(url: string): string | undefined {
  const pathname = url.split('?')[0];
  return pathTemplates().find(({ regex }) => regex.test(pathname))?.template;
}

/**
 * Valida el cuerpo de una respuesta contra el contrato. Lanza si no hay operación para el método y
 * la URL, si el status no está documentado o si el cuerpo no cumple el esquema.
 * Una ruta sin entrada en `paths` que responde 404 (ruta inexistente) se valida contra `ApiError`.
 */
export function validateResponse(
  method: string,
  url: string,
  status: number,
  body: unknown,
  hasContent = true,
): void {
  const label = `${method.toUpperCase()} ${url} -> ${status}`;
  const template = matchPath(url);

  if (!template) {
    if (status === 404) {
      check(label, ERROR_SCHEMA.slice(1), body);
      return;
    }
    throw new Error(`${label}: el contrato no documenta la ruta`);
  }

  const operation = loadContract().paths[template][method.toLowerCase()];
  if (!operation) {
    throw new Error(`${label}: el contrato no documenta ${method.toUpperCase()} ${template}`);
  }

  const declared = operation.responses?.[String(status)];
  if (!declared) {
    throw new Error(
      `${label}: status no documentado en ${method.toUpperCase()} ${template} (documentados: ${Object.keys(operation.responses ?? {}).join(', ')})`,
    );
  }

  const response = declared.$ref ? resolveRef(declared.$ref) : declared;
  const schema = response.content?.['application/json']?.schema;

  if (!schema) {
    if (hasContent) {
      throw new Error(`${label}: el contrato no documenta cuerpo y la respuesta lo trae`);
    }
    return;
  }

  const refOrInline = declared.$ref
    ? `/${declared.$ref.slice(2)}/content/application~1json/schema`
    : `/paths/${escapePointer(template)}/${method.toLowerCase()}/responses/${status}/content/application~1json/schema`;
  check(label, refOrInline, body);
}

/** Valida un cuerpo contra un esquema nombrado de `components.schemas`. */
export function validateSchema(name: string, body: unknown): void {
  check(`schema ${name}`, `/components/schemas/${name}`, body);
}
