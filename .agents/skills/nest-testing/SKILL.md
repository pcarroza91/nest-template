---
name: nest-testing
description: >
  Use when hay que escribir, completar o ejecutar pruebas en un backend NestJS modular (ms- o mm-):
  spec del business (obligatorio), service con dobles, mapper, libs, client de integración con HTTP
  simulado, orquestador (orden y compensación), contratos de dominio en mm, e2e con SQLite en memoria
  y tests de caracterización antes de un refactor. También define cómo se corre y se informa la
  compuerta de verificación.
---

# SK-N12 — Nest Testing

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Probar cada pieza por su responsabilidad, con el doble mínimo y sin red real, y dejar evidencia de que
cada criterio de aceptación se cumple.

## Fuente de verdad

Qué casos se escriben lo decide `nest-test-design` con `docs/testing/test-design.md` (reglas
`TD-Rnn`); esta skill decide cómo se escriben, dónde van y cómo se ejecutan. Si el plan trae una
matriz de casos, los specs la implementan completa.

## Directrices normativas

### NEST_TESTING-01

Cada pieza se prueba por lo que la guía le asigna, con estos límites:

| Pieza                     | Tipo                                 | Dobles                                                   | Qué se verifica                                                                                        |
| ------------------------- | ------------------------------------ | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `business`                | unitario, **obligatorio** (MS-R13)   | ninguno (el mapper real si lo usa)                       | Cada regla: caso que pasa, caso que lanza `BusinessRuleViolationException`, reseteo de `init()`        |
| `libs`                    | unitario                             | ninguno                                                  | Bordes numéricos, redondeo, valores límite                                                             |
| `mapper`                  | unitario                             | ninguno                                                  | Campos, nulos y fechas ISO                                                                             |
| `service`                 | unitario                             | repository y clients simulados; business y mapper reales | Coordinación: orden de llamadas, propagación de excepciones de dominio                                 |
| `repository`              | integración (`.int-spec.ts`), SQLite | —                                                        | Fail-fast (`EntityNotFoundException`, `DuplicateEntityException`), paginación                          |
| `controller`              | e2e                                  | —                                                        | Ruta, validación (400), sobre de respuesta, códigos HTTP                                               |
| client de `integrations/` | unitario                             | HTTP simulado (`nock`)                                   | Ruta y cabeceras enviadas, tipo propio entregado, excepción por cada fila de la tabla MS §8.4 (MS-R20) |
| orquestador               | unitario                             | services simulados                                       | Orden de los pasos y compensación de cada fallo (MS-R22)                                               |
| contrato `public/` (mm)   | unitario                             | —                                                        | El service que lo implementa aplica el alcance con la identidad del contexto (AR-11)                   |

### NEST_TESTING-02

No se simula lo que se está probando ni lo que es puro: business, mapper y libs van reales dentro del
spec del service.

### NEST_TESTING-03

Sin red, sin base de datos externa y sin reloj real: los e2e usan `better-sqlite3` en memoria con
`DB_SYNCHRONIZE=true` y `NODE_ENV=dev`; las fechas se fijan en los datos de prueba.

### NEST_TESTING-04

Los specs compilan con tipos estrictos (`ts-jest` verifica tipos): un spec que no compila es una suite
fallida, no un test pendiente.

### NEST_TESTING-05

Un test describe comportamiento con nombre en español que se lee como una regla ("rechaza montos
negativos"), no la implementación.

### NEST_TESTING-06

**Caracterización.** Antes de tocar código existente, se fija su comportamiento observable actual
(incluidos sus defectos, marcados con `// TODO(caracterización)`) y debe pasar en verde. Durante un
refactor esos tests no se modifican; si hay que cambiarlos, el cambio no es un refactor.

### NEST_TESTING-07

Modo por pieza (la matriz lo fija): en business, libs, mappers, clients y orquestadores el spec se
escribe **primero** y debe fallar por la razón esperada antes de implementar (TDD); en models,
entidades y `*.module.ts` el código va primero.

### NEST_TESTING-08

Cobertura y mutación son medidas, no objetivos: ramas según TD-R11 y, en business y libs modificados,
puntaje de mutación según TD-R12. Los huecos se cierran con casos de una técnica, nunca con tests sin
intención.

### NEST_TESTING-09

Cada `CA-n` del plan se mapea a al menos un test o comando con su resultado.

## Organización

Según `docs/testing/test-design.md` §13 (TD-R20):

| Tipo        | Archivo                                       | Ubicación                                                                         |
| ----------- | --------------------------------------------- | --------------------------------------------------------------------------------- |
| Unitario    | `<pieza>.<comportamiento>.spec.ts`            | `__tests__/` de la carpeta de la pieza (el service, en `__tests__/` del módulo)   |
| Propiedades | `<pieza>.property.spec.ts`                    | `__tests__/` de libs y mappers                                                    |
| Integración | `<x>.repository.int-spec.ts`                  | `repositories/__tests__/`, contra SQLite en memoria                               |
| e2e         | `<recurso>.<operación>.e2e-spec.ts`           | `test/e2e/<recurso>/`, con `test/support/create-test-app.ts`                      |
| Casos       | `<pieza>.<comportamiento>.cases.ts`           | `__tests__/cases/` de la pieza: las tablas de la matriz como datos para `it.each` |
| Soporte     | `<x>.builder.ts`, `<x>.mocks.ts`, `fixtures/` | `testing/` del módulo o la integración                                            |

- Un spec que supera ~300 líneas se divide por comportamiento.
- Los datos salen de builders, nunca de literales de entidad repetidos.
- Los e2e usan `http(app)` de `test/support/http.ts` (`api.get(url, 200)`): nunca `await` directo sobre
  supertest (Sonar S4123). Las semillas del recurso van en `test/e2e/<x>/<x>.e2e-support.ts`.
- El código de producción nunca importa `__tests__/` ni `testing/` (`arch:check` lo verifica).
- Si un módulo existente todavía tiene specs junto al archivo, los nuevos siguen la estructura de la
  §13 y la migración de los anteriores se registra como deuda, salvo que el pedido sea un refactor.

## En ms y en mm

| Aspecto                        | ms                                                            | mm                                                                                                         |
| ------------------------------ | ------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| e2e                            | `test/e2e/<x>/<x>.<operación>.e2e-spec.ts` contra `AppModule` | Además, rutas bajo `/api/<d>/v1/…`                                                                         |
| Dependencias de otros dominios | —                                                             | Se simula el **contrato** (`{ provide: CoursesContract, useValue: … }`), nunca el service del otro dominio |
| Arquitectura                   | `pnpm arch:check` si existe                                   | `pnpm arch:check` obligatorio (AR-14)                                                                      |

## Plantillas

```ts
// <x>.service.spec.ts — repository simulado; business y mapper reales
const moduleRef = await Test.createTestingModule({
  providers: [
    EnrollmentService,
    EnrollmentBusiness,
    EnrollmentMapper,
    { provide: EnrollmentRepository, useValue: repositoryMock },
    { provide: AcademicClient, useValue: academicMock },
  ],
}).compile();

// business/<x>.business.spec.ts — una regla, dos casos
it('rechaza la inscripción cuando no quedan cupos', () => {
  expect(() => business.init(buildEnrollment(), fullCourse).validateSeats()).toThrow(
    BusinessRuleViolationException,
  );
});
```

El e2e reproduce la configuración de `main.ts` (prefijo, versionado, `ValidationPipe`, interceptor y
filtro globales); usar `test/resource.e2e-spec.ts` como referencia.

## Compuerta

```bash
pnpm exec tsc --noEmit -p tsconfig.json
pnpm exec eslint "{src,test}/**/*.ts"
pnpm test
pnpm test:int
pnpm test:e2e
pnpm arch:check        # si existe en package.json
```

Informe, en `06-verificacion.md` o en el chat:

```markdown
| Comando | Resultado    | Detalle        |
| ------- | ------------ | -------------- |
| tsc     | ✅ 0 errores |                |
| eslint  | ❌ 2 errores | src/…:12 regla |
| test    | ✅ 41/41     |                |

| CA   | Evidencia                               | Estado |
| ---- | --------------------------------------- | ------ |
| CA-1 | enrollment.business.spec.ts › rechaza … | ✅     |
```

Un comando que no se pudo ejecutar se informa como **no verificado** con el motivo.

## Procedimiento operativo

1. Leer el plan: incremento, archivos y `CA-n` que cubre.
2. Escribir el spec de la pieza junto con la pieza (mismo incremento).
3. Correr el spec puntual (`pnpm test -- <ruta>`), después la compuerta completa al cierre del
   incremento o bloque.
4. En caracterización, correr contra el código actual **antes** de cambiarlo y guardar la salida.

## Criterios de aceptación

- Todo business tiene spec y cada regla tiene un caso positivo y uno negativo.
- Todo client de integración cubre la tabla de errores de la MS §8.4.
- Todo orquestador prueba la compensación de cada paso que puede fallar.
- La compuerta corrió completa o declara lo no verificado.

## Política de autonomía y verificación

No se debilita un test para que pase (borrar asserts, `skip`, `any`, ampliar tolerancias). Si un test
falla por un defecto real fuera del alcance, se informa y se registra como deuda.

## Antipatrones que deben evitarse

- Simular el business o el mapper en el spec del service.
- Tests que dependen del orden de ejecución o de la hora.
- Specs que no compilan y se dejan "para después".
- Verificar con `eslint --fix`: corrige en vez de informar.

## Relación con otras skills

- `nest-pipeline` la usa en las etapas 4, 5 y 6; `nest-test-design` le entrega la matriz de casos.
- `nest-verifier` ejecuta la compuerta; `nest-implementer` escribe caracterización y specs.
