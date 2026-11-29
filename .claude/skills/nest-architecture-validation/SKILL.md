---
name: nest-architecture-validation
description: >
  Use when hay que comprobar que un backend NestJS modular (ms- o mm-) cumple su guía de arquitectura:
  dirección de capas, contrato público de los módulos, ciclos, forwardRef, acceso al ORM fuera del
  repository, HTTP fuera de integrations/, process.env en módulos, piezas fuera de su rol y, en mm,
  dependencias entre dominios contra el manifiesto. Entrega hallazgos con regla (MS-Rnn / AR-nn),
  severidad y archivo:línea. Sirve como diagnóstico antes de un refactor y como compuerta después de
  un cambio. Solo analiza.
---

# SK-N02 — Nest Architecture Validation

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Medir la distancia entre el código y la guía con hallazgos verificables, para decidir un refactor o
aprobar un cambio, sin opiniones que la guía no respalde.

## Directrices normativas

### NEST_ARCH_VALIDATION-01

Todo hallazgo cita una regla (`MS-Rnn` de la MS §12 o `AR-nn` de la MM §11), un archivo:línea y la
evidencia (el import, la llamada o la carpeta). Sin regla no hay hallazgo; a lo sumo una observación.

### NEST_ARCH_VALIDATION-02

Si el proyecto tiene `pnpm arch:check`, se corre primero y sus fallos son hallazgos bloqueantes. La
revisión manual cubre lo que la herramienta no ve: roles (un service que decide, un business con E/S),
contratos y consistencia.

### NEST_ARCH_VALIDATION-03

Severidad:

| Severidad      | Criterio                                                                                                                                     |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| **Bloqueante** | Rompe una dependencia o privacidad (MS-R02, R04, R05, R08, R17, R18; AR-03, AR-05), expone la entidad, o una regla que `arch:check` verifica |
| **Importante** | Pieza fuera de su rol (MS-R06, R07, R13, R15), DTO que viola MS-R12, falta un spec obligatorio                                               |
| **Menor**      | Estructura o nombre fuera de la anatomía (MS-R01, R11) sin efecto en dependencias                                                            |

### NEST_ARCH_VALIDATION-04

En modo compuerta se valida el diff y lo que el diff toca; en modo diagnóstico, el alcance pedido.
Las desviaciones preexistentes fuera del alcance se informan aparte como deuda, no bloquean.

## Chequeos

| Regla       | Cómo detectarlo                                                                                                                                                                                                                                                                                                                   |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| MS-R02      | `grep -rn "from 'src/modules" src/common src/config src/integrations` · `grep -rn "from 'src/orchestrator" src/modules`                                                                                                                                                                                                           |
| MS-R03      | `grep -rn "process\.env" src --include=*.ts \| grep -v "^src/config/\|^src/main.ts"`                                                                                                                                                                                                                                              |
| MS-R04      | En cada `*.module.ts`, `exports:` contiene solo el service. Imports de otro módulo que no apuntan a su service, `models/dto` o `models/enums`: `grep -rn "from 'src/modules/[^']*/\(repositories\|business\|mappers\|entities\|libs\|models/\(interfaces\|types\|constants\)\)" src/modules` y comparar con el módulo del archivo |
| MS-R05      | `grep -rn "forwardRef" src` · ciclos: armar el grafo `módulo → módulos importados` desde los `imports:` de cada `*.module.ts`                                                                                                                                                                                                     |
| MS-R06      | Controller que inyecta algo distinto del service de su módulo; `try/catch` o armado de `{ success, data }` en controllers                                                                                                                                                                                                         |
| MS-R07      | `if` de negocio, cálculos o `Repository`/query builder dentro de `*.service.ts`                                                                                                                                                                                                                                                   |
| MS-R08      | `grep -rln "InjectRepository\|DataSource\|EntityManager" src --include=*.ts \| grep -v "/repositories/\|^src/config/\|^src/health/"`                                                                                                                                                                                              |
| MS-R09      | Métodos de repository que devuelven `T \| null` o arrays sueltos en listados                                                                                                                                                                                                                                                      |
| MS-R10      | Entidades importadas fuera de su módulo; controllers o services que devuelven la entidad; `jsonb`, `enum` nativo o tipos propietarios en `@Column`                                                                                                                                                                                |
| MS-R11      | Imports desde `models/` hacia otras piezas del módulo                                                                                                                                                                                                                                                                             |
| MS-R12      | DTOs `PartialType`/`OmitType` con cuerpo; query DTOs que no extienden `PaginationQueryDto`                                                                                                                                                                                                                                        |
| MS-R13      | `async`, `await`, inyección de repositories o clients en `business/`; business sin spec                                                                                                                                                                                                                                           |
| MS-R14      | `@Injectable` en `libs/`; libs con E/S o excepciones de dominio                                                                                                                                                                                                                                                                   |
| MS-R15      | `grep -rn "throw new .*\(HttpException\|BadRequest\|NotFound\|Conflict\|Unprocessable\)" src/modules src/orchestrator src/integrations`                                                                                                                                                                                           |
| MS-R17      | `grep -rn "HttpModule\|HttpService\|axios\|fetch(" src/modules src/orchestrator`                                                                                                                                                                                                                                                  |
| MS-R18      | Imports entre orígenes (`integrations/{domains,internal,external}/<origen>/`) distintos, salvo `common/`; imports de `responses/` o `mappers/` de una integración desde fuera de ella; orígenes sueltos en la raíz de `integrations/`                                                                                             |
| MS-R19, R20 | Clients sin timeout; variables `<ORIGEN>_URL`/`<ORIGEN>_TIMEOUT_MS` ausentes en `env.validation.ts`; clients de `external/` que envían el token o la identidad del usuario; spec del client sin la tabla de errores                                                                                                               |
| MS-R22      | Orquestadores importados por módulos; `if` de negocio en el orquestador; orquestador que llama a otro                                                                                                                                                                                                                             |
| MS-R23      | Variables leídas en `config/` que no están declaradas en `env.validation.ts` ni en `.env.example`                                                                                                                                                                                                                                 |

### En mm, además

| Regla        | Cómo detectarlo                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AR-03        | `grep -rn "domains/[^/']*/public" src/domains` y verificar que todos los archivos están en `integrations/domains/` del dominio consumidor                |
| AR-04, AR-05 | Cada `integrations/domains/<origen>/` corresponde a un dominio en `calls` o `subscribes` del consumidor en `architecture/domains.json`; `calls` acíclico |
| AR-07        | Clases en `integrations/domains/<origen>/` que solo reenvían métodos                                                                                     |
| AR-08        | Orquestador registrado como provider de un contrato                                                                                                      |
| AR-09        | `grep -rn "import" src/domains/*/public` que no apunte a `public/`                                                                                       |
| AR-12        | Transacciones que envuelven llamadas a contratos de otro dominio; eventos publicados dentro de la transacción                                            |
| AR-13        | Clients HTTP cuya URL apunta al propio monolito                                                                                                          |
| MM §9        | Relaciones de TypeORM o FKs hacia entidades de otro dominio                                                                                              |

## Procedimiento operativo

1. Topología (`src/domains/` → mm) y alcance (diff, módulo o proyecto).
2. `pnpm arch:check` si existe.
3. Recorrer la tabla de chequeos sobre el alcance.
4. Confirmar cada coincidencia leyendo el archivo: un `grep` es un candidato, no un hallazgo.
5. Clasificar por severidad y agrupar por regla.

## Salida

```markdown
| #   | Severidad  | Regla  | Archivo:línea                 | Evidencia            | Corrección sugerida             |
| --- | ---------- | ------ | ----------------------------- | -------------------- | ------------------------------- |
| 1   | Bloqueante | MS-R08 | src/modules/x/x.service.ts:14 | @InjectRepository(X) | mover la consulta a XRepository |

Resumen: N bloqueantes · N importantes · N menores · deuda preexistente: N
```

## Criterios de aceptación

- Cada hallazgo tiene regla, archivo:línea y evidencia confirmada leyendo el código.
- La compuerta no aprueba con hallazgos bloqueantes dentro del alcance.
- Lo preexistente fuera del alcance aparece como deuda y no bloquea.

## Política de autonomía y verificación

Solo lectura. No corrige: la corrección la decide el plan. Si una regla de la guía parece no aplicar
al caso, se informa como observación con el motivo, no se omite en silencio.

## Antipatrones que deben evitarse

- Reportar coincidencias de `grep` sin leer el archivo.
- Hallazgos de estilo sin regla de la guía.
- Bloquear un cambio por deuda que el cambio no tocó.

## Relación con otras skills

- `nest-pipeline` la usa en la etapa 1 (diagnóstico de refactor) y en la 6 (compuerta).
- La ejecuta `nest-reviewer` junto con `nest-code-review`.
- `arch:check` automatiza las reglas marcadas así en la MS §12 y la MM §11.
