---
name: nest-code-review
description: >
  Use when hay que revisar cambios en un backend NestJS modular (ms- o mm-) buscando errores de
  corrección: validación de entrada incompleta, DTOs mal derivados, promesas sin await, excepciones
  mal elegidas, transacciones y compensaciones, consultas inseguras o N+1, estado compartido en
  providers, nulos, fechas, decimales, códigos HTTP, contrato OpenAPI (openapi/openapi.yaml) desalineado
  y fugas de datos en logs o
  respuestas. Entrega hallazgos con severidad, archivo:línea y un escenario concreto de falla.
---

# SK-N03 — Nest Code Review

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Encontrar los defectos que harán fallar el cambio en producción, con evidencia suficiente para que
quien lo lea pueda reproducirlos. La conformidad estructural la mide `nest-architecture-validation`.

## Directrices normativas

### NEST_CODE_REVIEW-01

Cada hallazgo describe un **escenario concreto**: entrada o estado → resultado incorrecto. Si no se
puede escribir el escenario, no es un hallazgo.

### NEST_CODE_REVIEW-02

Severidad: **bloqueante** (pérdida o corrupción de datos, fuga de información, error 500 alcanzable
con una entrada válida, test que no compila), **importante** (comportamiento incorrecto en un caso de
borde realista, contrato HTTP distinto del documentado), **menor** (mejora con efecto real pero
acotado).

### NEST_CODE_REVIEW-03

Se revisa el diff y el código que el diff llama o modifica. No se revisa estilo: Prettier y ESLint
ya lo cubren.

## Lista de verificación

| Área           | Qué buscar                                                                                                                                                                                                                                                                         |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entrada        | Campos sin validador; números de query o path sin `@Type(() => Number)` (la conversión implícita está apagada); `@IsOptional()` en campos que el negocio exige; ids sin `ParseUUIDPipe`; `sortBy` o filtros que llegan crudos a un query builder                                   |
| DTOs derivados | `PartialType`/`OmitType` con campos redeclarados (MS-R12): anula lo opcional o deja tipos `undefined`                                                                                                                                                                              |
| Asincronía     | `async` sin `await` en una llamada que puede fallar; `forEach` con callbacks `async`; promesas que nadie espera; llamadas en serie dentro de un ciclo que deberían ir por lote (MS-R19)                                                                                            |
| Errores        | Excepción equivocada para el caso (MS §7.3: 404, 409, 422, 502); `catch` que traga el error o lo convierte en éxito; mensajes que exponen datos internos                                                                                                                           |
| Persistencia   | Repository que devuelve `null` en vez de lanzar (MS-R09); `save` de una entidad parcial que pisa campos; borrado físico donde el modelo usa soft delete; falta de índice único para una regla de unicidad; condiciones de carrera entre `exists` y `save` sin restricción en la BD |
| Transacciones  | Varias escrituras que deben ser atómicas fuera de una transacción; llamadas remotas o publicación de eventos dentro de la transacción (MS-R21, AR-12); compensación ausente o que no se prueba                                                                                     |
| Estado         | Providers singleton con estado mutable por petición; un business que no es `Scope.TRANSIENT` o cuyo `init()` no resetea todo                                                                                                                                                       |
| Datos          | Decimales sin transformer (llegan como string); fechas sin zona o comparadas como string; `Number()` sobre valores que pueden ser `null`                                                                                                                                           |
| HTTP           | Código de estado distinto del documentado (`@HttpCode`); `DELETE` con 204 que intenta devolver cuerpo; respuesta u operación que no coincide con `openapi/openapi.yaml` (sobre, esquema o errores)                                                                                 |
| Seguridad      | Endpoints sin guard o con `@Public()` no justificado; datos de otro tenant u organización accesibles por id; secretos o datos personales en logs; detalle interno en respuestas de `prod`                                                                                          |
| Integraciones  | Sin timeout; reintento de escrituras; error externo sin traducir (MS-R20); identidad o `x-request-id` no propagados                                                                                                                                                                |
| Tests          | Specs que no compilan; asserts que no verifican lo que el nombre dice; dobles que esconden el comportamiento bajo prueba                                                                                                                                                           |

## Procedimiento operativo

1. `git diff main...HEAD` y cambios sin commitear; leer el plan si existe.
2. Para cada archivo cambiado, recorrer la lista de verificación del área que le corresponde.
3. Seguir las llamadas hacia fuera del diff solo hasta confirmar o descartar el escenario.
4. Correr el spec relacionado si ayuda a confirmar.

## Salida

```markdown
| #   | Severidad  | Archivo:línea                              | Defecto                           | Escenario de falla                                                  |
| --- | ---------- | ------------------------------------------ | --------------------------------- | ------------------------------------------------------------------- |
| 1   | Bloqueante | src/modules/x/models/dto/update-x.dto.ts:4 | Redeclara campos tras PartialType | PATCH con { amount: 10 } no compila / amount queda tipado undefined |
```

## Criterios de aceptación

- Cada hallazgo tiene escenario reproducible y archivo:línea.
- No hay hallazgos de estilo ni duplicados de `nest-architecture-validation`.

## Política de autonomía y verificación

Solo lectura salvo que se pida aplicar correcciones. Un hallazgo dudoso se marca como "plausible" con
lo que faltaría para confirmarlo.

## Antipatrones que deben evitarse

- Listar todo lo que "podría mejorarse" sin escenario.
- Pedir abstracciones o patrones que el problema no exige.
- Repetir lo que el linter ya reporta.

## Relación con otras skills

- `nest-pipeline` la usa en la etapa 6; la ejecuta `nest-reviewer`.
- Complementa a `nest-architecture-validation`.
