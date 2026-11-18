---
name: nest-integrations
description: >
  Use when un backend NestJS modular (ms- o mm-) necesita un dato o una acción de otro servicio, o en
  un monolito modular de otro dominio: crea integrations/<origen>/ con su módulo, client por
  capacidad, mapper y tipos propios, la base HTTP común (timeout, x-request-id, identidad,
  traducción de errores), las variables de entorno validadas y los tests con HTTP simulado; en mm,
  también el módulo que reexporta el contrato del otro dominio y su index.ts.
---

# SK-N09 — Nest Integrations

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Que todo lo que el servicio consume de afuera entre por una sola puerta, con tipos propios, errores
de dominio y un costo de cambio acotado a esa puerta.

## Directrices normativas

### NEST_INTEGRATIONS-01

Solo `integrations/` llama a otros servicios (MS-R17). Un módulo de integración por **dominio
externo**, no por host ni por URL; sus módulos no se importan entre sí salvo `common/` (MS-R18).

### NEST_INTEGRATIONS-02

El client expone métodos por **capacidad que este servicio necesita** (`getCourse`, `getCourses`),
no un espejo de los endpoints del otro. Devuelve tipos propios de `models/`; la forma cruda vive en
`models/responses/` y solo la conoce el mapper.

### NEST_INTEGRATIONS-03

Cada llamada (MS-R19): timeout; URL y timeout en el contrato de entorno (`<DOMINIO>_URL`,
`<DOMINIO>_TIMEOUT_MS`) validados al arrancar y documentados en `.env.example`; `x-request-id` e
identidad propagados por `common/` (desde el contexto de la petición); solo lecturas idempotentes se
reintentan, una vez; varios recursos se piden por lote.

### NEST_INTEGRATIONS-04

Los errores externos se traducen en `common/external-error.mapper.ts` según la tabla de la MS §8.4
(MS-R20): 404 → `EntityNotFoundException`; 400/422 → `BusinessRuleViolationException`; 401/403 →
`ForbiddenOperationException`; 5xx, timeout o red → `ExternalServiceException`.

### NEST_INTEGRATIONS-05

Una integración no tiene controllers, entidades, base de datos ni reglas de negocio, y nunca importa
`modules/` ni `orchestrator/`. Lo que **entra** de otros servicios usa la API normal de los módulos.

### NEST_INTEGRATIONS-06

Escrituras remotas: después de confirmar lo local; si fallan, lo local se deshace o queda marcado
como pendiente (MS-R21). Lo que solo necesita enterarse va por evento.

## En ms y en mm

| Aspecto                            | ms                            | mm                                                                                                                                                                                                                   |
| ---------------------------------- | ----------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ubicación                          | `src/integrations/<dominio>/` | `src/domains/<consumidor>/integrations/<origen>/`                                                                                                                                                                    |
| Origen = servicio externo          | Estructura completa (abajo)   | Igual, dentro del dominio consumidor                                                                                                                                                                                 |
| Origen = otro dominio del monolito | —                             | Forma mínima: un module que importa y reexporta `<Origen>PublicModule`, más `index.ts` que reexporta contratos, modelos y eventos usados. **Sin clases** salvo que traduzca, combine o salga por HTTP (MM §6, AR-07) |
| Dependencia declarada              | —                             | El origen figura en `calls` o `subscribes` del consumidor en `architecture/domains.json` (AR-04)                                                                                                                     |

## Estructura (servicio externo)

```
integrations/
├── common/
│   ├── http-client.factory.ts       # baseUrl · timeout · x-request-id · identidad
│   ├── request-context.ts           # AsyncLocalStorage con requestId e identidad de la petición
│   └── external-error.mapper.ts     # respuesta externa → excepción de dominio
└── academic/
    ├── academic-integration.module.ts
    ├── academic.client.ts
    ├── __tests__/                    # academic.client.<capacidad>.spec.ts · academic.client.errors.spec.ts
    ├── testing/                      # fixtures/ del contrato del proveedor · academic.nock.ts
    ├── mappers/academic.mapper.ts
    └── models/
        ├── course.ts                # público
        └── responses/course.response.ts   # privado
```

```ts
// academic-integration.module.ts
@Module({
  imports: [
    HttpModule.registerAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        baseURL: config.getOrThrow<string>('integrations.academic.url'),
        timeout: config.getOrThrow<number>('integrations.academic.timeoutMs'),
      }),
    }),
  ],
  providers: [AcademicClient, AcademicMapper],
  exports: [AcademicClient],
})
export class AcademicIntegrationModule {}
```

```ts
// mm: domains/enrollment/integrations/academic/
@Module({ imports: [AcademicPublicModule], exports: [AcademicPublicModule] })
export class AcademicIntegrationModule {}

// index.ts
export { AcademicIntegrationModule } from './academic-integration.module';
export { CoursesContract, type CourseSummary } from '@domains/academic/public';
```

## Procedimiento operativo

1. Verificar el contrato real del otro servicio (OpenAPI, ejemplos) y listar solo las capacidades que
   el pedido usa.
2. **Primera integración del proyecto:** agregar `@nestjs/axios` y `nock` (dev), crear
   `integrations/common/` y el middleware o interceptor que llena `request-context`. Anotarlo en el
   plan.
3. Agregar `<DOMINIO>_URL` y `<DOMINIO>_TIMEOUT_MS` a `src/config/env.validation.ts` (con tipo
   explícito y `@Type(() => Number)` en el timeout), a `src/config/configuration.ts` (bajo
   `integrations.<dominio>`) y a `.env.example`.
4. Crear models (públicos y `responses/`), mapper, client y module.
5. Spec del client con `nock`: ruta, cabeceras, tipo propio y una prueba por fila de la tabla de
   errores (`nest-testing`).
6. Importar el `<Dominio>IntegrationModule` en el módulo que lo usa; el service llama al client
   **antes** de `init()` del business.

## Criterios de aceptación

- Ningún módulo importa `HttpModule`, `HttpService` ni un cliente HTTP.
- Cada client tiene timeout y sus variables están validadas y documentadas.
- El spec del client cubre la tabla completa de errores.
- Los tipos de `responses/` y el mapper no se importan fuera de la integración.
- En mm, el origen está declarado en el manifiesto y la integración hacia otro dominio no tiene
  clases que solo reenvían.

## Política de autonomía y verificación

No se asume la forma de la respuesta externa: sale del contrato o de ejemplos reales. Un endpoint
externo que no está documentado es una duda bloqueante.

## Antipatrones que deben evitarse

- Un client que replica todos los endpoints del otro servicio.
- Pasar cabeceras de identidad a mano desde el módulo.
- Reintentar escrituras o llamar en un ciclo por elemento.
- Importar `public/` de otro dominio fuera de `integrations/` (mm).
- Separar `integrations/internal/` y `integrations/external/` (mm).

## Relación con otras skills

- `nest-pipeline` la usa en las etapas 3 y 5; la ejecuta `nest-implementer`.
- `nest-domain-contracts` define el `public/` que las integraciones de mm reexportan.
- `nest-testing` cubre el spec con `nock`.
