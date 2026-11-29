---
name: nest-integrations
description: >
  Use when un backend NestJS modular (ms- o mm-) necesita un dato o una acción de otro microservicio
  propio, de un servicio de un tercero o, en un monolito modular, de otro dominio: crea
  integrations/internal/<dominio>/ o integrations/external/<proveedor>/ con su módulo, client por
  capacidad, mapper y tipos propios, la base HTTP común (timeout, cabeceras según el origen,
  traducción de errores), las variables de entorno validadas y los tests con HTTP simulado; en mm,
  también integrations/domains/<dominio>/, que reexporta el contrato del otro dominio.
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

Solo `integrations/` llama a otros servicios (MS-R17). La carpeta dice dónde está el origen (MS §8.1,
MM §6):

| Carpeta                 | Origen                                                      | En     |
| ----------------------- | ----------------------------------------------------------- | ------ |
| `domains/<dominio>/`    | Otro dominio del mismo monolito, en memoria                 | mm     |
| `internal/<dominio>/`   | Un microservicio nuestro, desplegado aparte                 | ms, mm |
| `external/<proveedor>/` | Un servicio de un tercero, fuera de nuestra infraestructura | ms, mm |

El criterio es la propiedad, no la red ni la URL. Un módulo de integración por **origen**; sus módulos
no se importan entre sí, tampoco entre carpetas, salvo `common/` (MS-R18). Lo que ofrece otro módulo
del mismo dominio **no** es una integración: se inyecta su service exportado. `integrations/` vive en
la raíz del dominio, nunca dentro de un módulo.

### NEST_INTEGRATIONS-02

El client expone métodos por **capacidad que este servicio necesita** (`getCourse`, `getCourses`),
no un espejo de los endpoints del otro. Devuelve tipos propios de `models/`; la forma cruda vive en
`models/responses/` y solo la conoce el mapper.

### NEST_INTEGRATIONS-03

Cada llamada HTTP (MS-R19): timeout; URL y timeout en el contrato de entorno (`<ORIGEN>_URL`,
`<ORIGEN>_TIMEOUT_MS`) validados al arrancar y documentados en `.env.example`; solo lecturas
idempotentes se reintentan, una vez; varios recursos se piden por lote. Las cabeceras las pone
`common/` según el origen:

- **`internal/`:** `x-request-id` e identidad del usuario, desde el contexto de la petición (o la
  identidad propia del servicio fuera de una petición).
- **`external/`:** credenciales del proveedor, declaradas y validadas en el entorno. **Nunca** se
  reenvía el token ni la identidad del usuario.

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

| Aspecto                            | ms                                               | mm                                                                                                                                                                                                          |
| ---------------------------------- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ubicación                          | `src/integrations/{internal,external}/<origen>/` | `src/domains/<consumidor>/integrations/{domains,internal,external}/<origen>/`                                                                                                                               |
| Origen = microservicio o tercero   | Estructura completa (abajo)                      | Igual, dentro del dominio consumidor                                                                                                                                                                        |
| Origen = otro dominio del monolito | —                                                | `domains/<origen>/`: un module que importa y reexporta `<Origen>PublicModule`, más `index.ts` que reexporta contratos, modelos y eventos usados. **Sin clases** salvo que traduzca o combine (MM §6, AR-07) |
| Dominio extraído                   | —                                                | La carpeta pasa de `domains/<d>/` a `internal/<d>/`, el module implementa el mismo contrato por HTTP y los consumidores actualizan el import (MM §10)                                                       |
| Dependencia declarada              | —                                                | Todo origen de `domains/` figura en `calls` o `subscribes` del consumidor en `architecture/domains.json` (AR-04)                                                                                            |

## Estructura (servicio por HTTP)

```
integrations/
├── common/
│   ├── http-client.factory.ts       # baseUrl · timeout · cabeceras según el tipo de origen
│   ├── request-context.ts           # AsyncLocalStorage con requestId e identidad de la petición
│   └── external-error.mapper.ts     # respuesta remota → excepción de dominio
├── internal/
│   └── academic/
│       ├── academic-integration.module.ts
│       ├── academic.client.ts
│       ├── __tests__/               # academic.client.<capacidad>.spec.ts · academic.client.errors.spec.ts
│       ├── testing/                 # fixtures/ del contrato del proveedor · academic.nock.ts
│       ├── mappers/academic.mapper.ts
│       └── models/
│           ├── course.ts            # público
│           └── responses/course.response.ts   # privado
└── external/
    └── payments/                    # misma anatomía
```

```ts
// integrations/internal/academic/academic-integration.module.ts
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
// mm: domains/enrollment/integrations/domains/academic/academic-integration.module.ts
@Module({ imports: [AcademicPublicModule], exports: [AcademicPublicModule] })
export class AcademicIntegrationModule {}

// index.ts
export { AcademicIntegrationModule } from './academic-integration.module';
export { CoursesContract, type CourseSummary } from '@domains/academic/public';
```

## Procedimiento operativo

1. Ubicar el origen: otro dominio del monolito (`domains/`), microservicio nuestro (`internal/`) o
   tercero (`external/`). Si no está claro de quién es el servicio, es una duda bloqueante.
2. Para `domains/`: crear el module que reexporta y su `index.ts`, declarar el origen en el manifiesto
   y terminar en el paso 8.
3. Verificar el contrato real del otro servicio (OpenAPI, ejemplos) y listar solo las capacidades que
   el pedido usa.
4. **Primera integración por HTTP del proyecto:** agregar `@nestjs/axios` y `nock` (dev), crear
   `integrations/common/` y el middleware o interceptor que llena `request-context`. Anotarlo en el
   plan. Borrar el `.gitkeep` de la carpeta que recibe su primer archivo.
5. Agregar `<ORIGEN>_URL`, `<ORIGEN>_TIMEOUT_MS` y, en `external/`, las credenciales del proveedor a
   `src/config/env.validation.ts` (con tipo explícito y `@Type(() => Number)` en el timeout), a
   `src/config/configuration.ts` (bajo `integrations.<origen>`) y a `.env.example` (sin secretos).
6. Crear models (públicos y `responses/`), mapper, client y module.
7. Spec del client con `nock`: ruta, cabeceras (en `external/`, que **no** viaja la identidad del
   usuario), tipo propio y una prueba por fila de la tabla de errores (`nest-testing`).
8. Importar el `<Origen>IntegrationModule` en el módulo que lo usa; el service llama al client o al
   contrato **antes** de `init()` del business.

## Criterios de aceptación

- Ningún módulo importa `HttpModule`, `HttpService` ni un cliente HTTP.
- Cada origen está en una sola carpeta, la que corresponde a su propiedad.
- Ningún client de `external/` envía el token ni la identidad del usuario.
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
- Importar `public/` de otro dominio fuera de `integrations/domains/` (mm).
- Dejar un origen suelto en la raíz de `integrations/`.
- Pasar por `integrations/` para usar otro módulo del mismo dominio.

## Relación con otras skills

- `nest-pipeline` la usa en las etapas 3 y 5; la ejecuta `nest-implementer`.
- `nest-domain-contracts` define el `public/` que las integraciones de mm reexportan.
- `nest-testing` cubre el spec con `nock`.
