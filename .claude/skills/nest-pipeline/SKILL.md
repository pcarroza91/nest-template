---
name: nest-pipeline
description: >
  Use when se pide trabajo sobre un backend NestJS con arquitectura modular, ya sea un microservicio
  (ms-) o un monolito modular (mm-): implementar una HU de Jira, refactorizar o alinear con la guía de
  arquitectura, crear un recurso, módulo, endpoint, integración u orquestador, o crear un proyecto
  nuevo. Detecta la topología y el modo, recorre las etapas (recepción, reconocimiento, ubicación,
  plan, caracterización, implementación, verificación y cierre), invoca las skills nest-* de cada
  etapa, delega en subagentes según el tamaño y se detiene en las paradas de aprobación.
argument-hint: '[<ID-Jira>] <HU, objetivo de refactor o instrucción>'
---

# SK-N00 — Nest Pipeline

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Llevar un pedido de punta a punta (HU, refactor, creación o proyecto nuevo) por etapas verificables,
con la guía de arquitectura como única fuente de reglas, cargando en cada etapa solo las skills que
hacen falta y delegando en subagentes lo que no requiere criterio.

## Fuente de verdad

| Documento                                                  | Abreviatura   | Qué fija                                                                                       |
| ---------------------------------------------------------- | ------------- | ---------------------------------------------------------------------------------------------- |
| `docs/architecture/modular-microservice.md`                | MS §x, MS-Rnn | Capas, anatomía de un módulo, integraciones, orquestación, eventos y las reglas MS-R01…MS-R25  |
| `docs/architecture/modular-monolith.md`                    | MM §x, AR-nn  | Lo que ocurre entre dominios: `public/`, integraciones entre dominios, manifiesto, AR-01…AR-14 |
| `docs/architecture.md`                                     | —             | Cómo se concreta la guía en este repositorio                                                   |
| `.claude/skills/nest-test-design/references/guide.md`      | TD-Rnn        | Qué casos de prueba se escriben y cuándo son suficientes: técnicas, cobertura y mutación       |
| `docs/spec/contracts/nest-pipeline-contract.md` (opcional) | —             | Ajustes del equipo a este procedimiento                                                        |

Esta skill es el procedimiento; la guía es la regla. Si difieren, **manda la guía**, y si existe el
contrato opcional, manda sobre esta skill. Ninguna skill nest-* copia reglas: las cita por su ID.

## Antes de empezar

1. Leer la §12 de la guía MS (tabla de reglas) y, si el proyecto es mm, la §11 de la guía MM.
2. **Detectar la topología:** `src/domains/` → **mm**; `src/modules/` → **ms**. El prefijo del
   `name` de `package.json` (`ms-`/`mm-`) confirma. Si ambas señales se contradicen, preguntar.
3. En mm, fijar el **dominio** sobre el que se trabaja (del pedido o preguntando).
4. **Detectar el modo:**

   | Modo         | Señal                                                                            | Identificador `<id>` |
   | ------------ | -------------------------------------------------------------------------------- | -------------------- |
   | **HU**       | Trae un ID de Jira o el texto de una historia con criterios                      | El ID de Jira        |
   | **Refactor** | "refactoriza", "reorganiza", "alinea con la guía", "migra"; sin cambio funcional | `ref-<slug>`         |
   | **Crear**    | Instrucción directa: "crea el módulo X", "agrega un endpoint", "integra con Y"   | `new-<slug>`         |
   | **Proyecto** | "crea un ms-…", "crea un mm-…", "nuevo microservicio / monolito"                 | `prj-<nombre>`       |

5. Revisar `git status`. Si hay cambios ajenos sin commitear, avisar y no mezclarlos.
6. Crear la carpeta de traspaso `docs/spec/temp/<id>/` (ver [Traspaso](#traspaso-entre-etapas)).

## Tamaño

| Tamaño | Criterio (basta cumplir uno de la fila)                                                                       |
| ------ | ------------------------------------------------------------------------------------------------------------- |
| **S**  | Un módulo, hasta ~5 archivos, sin integración, sin orquestador y sin cambiar el contrato público              |
| **M**  | Hasta 3 módulos, una integración nueva, un cambio de contrato público o un módulo que sube de etapa (MS §4.9) |
| **L**  | Más de 3 módulos, un orquestador, contratos entre dominios (mm), migración de datos o cambio de manifiesto    |

El tamaño decide las paradas, dónde va el plan y cuánto se delega.

## Etapas

Para cada etapa: **invocar con la herramienta `Skill`** las skills de la tabla (nombrarlas no basta),
hacer el trabajo o delegarlo, escribir la salida en la carpeta de traspaso, mostrar un resumen corto y
cerrar con la [tabla de avance](#tabla-de-avance).

| Etapa                 | Qué se hace                                                                                                                                                                                                                                                   | Skills                                                                                                                                                                          | Salida                                                    | Parada                        |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------- | ----------------------------- |
| **0 Recepción**       | Modo, topología, dominio, tamaño, criterios `CA-n` verificables, supuestos y dudas                                                                                                                                                                            | — ([principios](#principios-de-trabajo))                                                                                                                                        | `00-recepcion.md`                                         | ⛔ 1 si hay dudas bloqueantes |
| **1 Reconocimiento**  | Qué existe, en qué etapa está cada módulo, contratos reales (OpenAPI, otros servicios, `public/`), estado de tests. En refactor: diagnóstico con hallazgos por regla                                                                                          | `nest-blueprint`, `nest-architecture-validation` (refactor)                                                                                                                     | `01-reconocimiento.md`                                    | —                             |
| **2 Ubicación**       | Árbol destino con la pieza y la regla de cada archivo (MS §10). En mm: dominio dueño, `public/`, `integrations/{domains,services,external}/<origen>/`, cambio de manifiesto                                                                                   | `nest-blueprint`                                                                                                                                                                | `02-ubicacion.md`                                         | —                             |
| **3 Diseño y plan**   | Solo las skills de diseño que el árbol necesita. Plan con código parcial e incrementos numerados; en refactor, por bloques. Incluye el diseño de pruebas: matriz de casos y modo de cada incremento                                                           | `nest-test-design` (siempre) + según el plan: `nest-models`, `nest-persistence`, `nest-business`, `nest-api`, `nest-integrations`, `nest-orchestrator`, `nest-domain-contracts` | `03-plan.md` desde [templates/plan.md](templates/plan.md) | ⛔ 2 aprobación del plan      |
| **4 Caracterización** | Si se toca código existente: tests que fijan el comportamiento actual, en verde **antes** de cambiar                                                                                                                                                          | `nest-testing`                                                                                                                                                                  | Specs en verde · `04-caracterizacion.md`                  | —                             |
| **5 Implementación**  | Un incremento por vez, en el orden de crecimiento (MS §4.9): models → entidad, repository, mapper → business, libs → service → controller → integraciones, orquestador. Cada incremento con su test, en el modo que fija la matriz (TDD en piezas con lógica) | `nest-module-generator` + la skill de la pieza + `nest-testing`                                                                                                                 | Código · `05-incremento-NN.md`                            | ⛔ solo si el plan lo marca   |
| **6 Verificación**    | Compuerta automática y revisión; cada `CA-n` con evidencia                                                                                                                                                                                                    | `nest-architecture-validation`, `nest-code-review`, `nest-testing`                                                                                                              | `06-verificacion.md`                                      | —                             |
| **7 Cierre**          | Documentación, diagramas, deuda y plan actualizado                                                                                                                                                                                                            | `mermaid-diagram-style`                                                                                                                                                         | `07-cierre.md`                                            | ⛔ 3 revisión final           |

### Etapas por modo

| Etapa | HU                              | Refactor                                                               | Crear                                | Proyecto                                     |
| ----- | ------------------------------- | ---------------------------------------------------------------------- | ------------------------------------ | -------------------------------------------- |
| 0     | Completa                        | Objetivo y alcance; `CA-n` = "mismo comportamiento" + reglas a cumplir | Breve                                | Nombre, topología, dominios                  |
| 1     | Completa                        | **Diagnóstico**: hallazgos con su regla (`MS-Rnn`/`AR-nn`) y severidad | Breve: solo el módulo afectado       | —                                            |
| 2     | Completa                        | Árbol destino con movimientos                                          | Completa                             | Estructura inicial (`nest-project-scaffold`) |
| 3     | Plan en archivo (S: en el chat) | Plan **por bloques**, cada bloque deja el sistema en verde             | Plan en el chat; archivo si es M o L | Breve                                        |
| 4     | Si toca código existente        | **Siempre**                                                            | Solo si toca código existente        | —                                            |
| 5     | Incrementos                     | Movimientos sin cambiar comportamiento, un bloque por vez              | Incrementos                          | `nest-project-scaffold`                      |
| 6     | Completa                        | Completa + los tests de la etapa 4 siguen iguales                      | Completa                             | Completa                                     |
| 7     | Completa                        | Completa + deuda que quedó fuera                                       | Breve                                | Completa                                     |

### Paradas

| Parada | Cuándo                                                                        | Qué se muestra                                        |
| ------ | ----------------------------------------------------------------------------- | ----------------------------------------------------- |
| ⛔ 1   | Hay dudas que cambian el diseño (contrato, dueño, reglas de negocio ambiguas) | Las dudas, cada una con una opción recomendada        |
| ⛔ 2   | Siempre en M y L; en S solo si cambia un contrato público                     | El plan: árbol, incrementos, riesgos, `CA-n` ↔ test   |
| ⛔ 3   | Siempre en M y L; en S se reemplaza por el resumen final                      | Compuerta, `CA-n` con evidencia, deuda, diff resumido |

Las paradas siempre las resuelve la sesión principal: un subagente no puede preguntar al usuario.

## Delegación en subagentes

Si el entorno ofrece subagentes (en Claude Code, las definiciones de `.claude/agents/nest-*.md`), las
etapas se delegan según el tamaño. Si no los ofrece, la sesión principal ejecuta cada etapa con la
misma skill; el resultado es el mismo, sin el ahorro.

| Etapa                                                                         | Agente             | Modelo                                                | S           | M       | L                                                                         |
| ----------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------- | ----------- | ------- | ------------------------------------------------------------------------- |
| 0 Recepción                                                                   | sesión principal   | —                                                     | ✔           | ✔       | ✔                                                                         |
| 1 Reconocimiento                                                              | `nest-explorer`    | haiku (inventario) · sonnet (diagnóstico de refactor) | principal   | delegar | delegar, uno por módulo o dominio en paralelo                             |
| 2 Ubicación                                                                   | sesión principal   | —                                                     | ✔           | ✔       | ✔                                                                         |
| 3 Plan                                                                        | sesión principal   | —                                                     | ✔           | ✔       | ✔                                                                         |
| 4 Caracterización                                                             | `nest-implementer` | sonnet                                                | principal   | delegar | delegar                                                                   |
| 5 Piezas mecánicas (models, entidad, mapper, `*.module.ts`)                   | `nest-scaffolder`  | haiku                                                 | principal   | delegar | delegar                                                                   |
| 5 Piezas con lógica (business, service, controller, integración, orquestador) | `nest-implementer` | sonnet                                                | principal   | delegar | delegar; en paralelo con `isolation: worktree` si los módulos no se tocan |
| 6a Compuerta automática                                                       | `nest-verifier`    | haiku                                                 | **delegar** | delegar | delegar                                                                   |
| 6b Arquitectura y revisión                                                    | `nest-reviewer`    | sonnet (opus en L)                                    | principal   | delegar | delegar                                                                   |
| 7 Cierre                                                                      | `nest-documenter`  | haiku                                                 | principal   | delegar | delegar                                                                   |

**Encargo a un subagente.** Corto y autocontenido; el subagente no ve esta conversación:

```text
Ejecuta <etapa / incremento N> de docs/spec/temp/<id>/03-plan.md.
Topología: <ms|mm> · dominio: <d> · skill: <nest-…>.
Archivos permitidos: <lista>. No toques nada fuera de ella.
Escribe tu salida en docs/spec/temp/<id>/<archivo>.md y responde con un resumen de 5 líneas máximo y la ruta.
```

**Fallos.** Si la compuerta 6a falla, el reporte vuelve a `nest-implementer` con el incremento que la
rompió, como máximo dos veces; después decide la sesión principal. Un subagente que necesita salirse
de su lista de archivos se detiene y lo informa en vez de hacerlo.

## Traspaso entre etapas

Cada etapa deja su salida en `docs/spec/temp/<id>/` y la siguiente parte de ahí, no de la
conversación:

```
docs/spec/temp/<id>/
├── 00-recepcion.md
├── 01-reconocimiento.md
├── 02-ubicacion.md
├── 03-plan.md
├── 04-caracterizacion.md
├── 05-incremento-NN.md
├── 06-verificacion.md
└── 07-cierre.md
```

En S, las salidas de 0 a 3 pueden ir solo en el chat; 06 siempre se escribe.

## Compuerta (etapa 6)

```bash
pnpm exec tsc --noEmit -p tsconfig.json
pnpm exec eslint "{src,test}/**/*.ts"      # sin --fix: verificar no corrige
pnpm test
pnpm test:int
pnpm test:e2e
pnpm arch:check                             # si el proyecto lo tiene; si no, nest-architecture-validation lo cubre por revisión
```

Pasa si todo termina en cero, cada `CA-n` tiene evidencia (test, salida o archivo:línea) y la revisión
no deja hallazgos bloqueantes. Un comando que no se pudo correr se informa como **no verificado**,
nunca como aprobado.

## Tabla de avance

Al cerrar cada etapa:

| Etapa       | Estado           | Salida         |
| ----------- | ---------------- | -------------- |
| 0 Recepción | ✅ / ⏳ / ⛔ / — | ruta o resumen |
| …           |                  |                |

## Principios de trabajo

Aplican en todas las etapas y en todas las skills nest-*.

- **Proporcionalidad.** La solución más simple que cumple los `CA-n` y la guía. Una abstracción,
  patrón o carpeta nueva se justifica por un problema presente, no por uno imaginado.
- **Criterios verificables.** Cada `CA-n` se puede comprobar con un test o un comando; "funciona
  bien" no es un criterio. Si la HU no permite escribirlos, es una duda de la parada ⛔ 1.
- **Supuestos explícitos.** Lo que no está en la HU, el contrato o el código se escribe como supuesto
  y se valida en la parada correspondiente.
- **Código.** Nombres en el lenguaje del dominio, funciones cortas con una responsabilidad, tipos
  estrictos sin `any` ni `as` para silenciar al compilador, sin código muerto ni comentarios que
  repiten el código. Se siguen el formato (Prettier) y el lint del repo.
- **Dependencias.** Antes de agregar un import entre módulos o dominios, comprobar su dirección
  (MS-R02, MS-R05; en mm AR-05). Una librería nueva se justifica en el plan.
- **Documentación.** Se actualiza lo que el cambio vuelve falso, en el mismo PR: `docs/architecture.md`
  si cambió la estructura, el README si cambió el uso. La guía (`docs/architecture/*.md`) solo se
  modifica con aprobación explícita.
- **Resultados honestos.** Lo que no se pudo verificar se dice; nunca se informa como aprobado.

## Criterios de aceptación

- Topología, modo y tamaño quedaron declarados en la etapa 0.
- Cada archivo nuevo o movido tiene su pieza y su regla en la etapa 2.
- Ningún cambio de código ocurrió antes de la parada ⛔ 2 cuando aplica.
- En refactor, los tests de caracterización pasaron antes y después sin modificarse.
- La compuerta corrió completa o informa qué quedó sin verificar.
- Cada `CA-n` tiene evidencia.
- El plan trae la matriz de casos de `nest-test-design` y los specs la cumplen.

## Política de autonomía y verificación

- No inventar contratos: endpoints, DTOs y formas de otros servicios se verifican en el OpenAPI, el
  código o se preguntan.
- No ampliar el alcance: lo que se detecta fuera del pedido va a la deuda de la etapa 7.
- No commitear ni hacer push salvo que se pida; al terminar se propone el mensaje de commit.

## Antipatrones que deben evitarse

- Saltar a implementar sin ubicación ni plan aprobado.
- Delegar etapas de decisión (2, 3) o paradas en un subagente.
- Delegar una tarea S completa: el arranque del subagente cuesta más de lo que ahorra.
- Copiar reglas de la guía dentro de las skills o del plan en vez de citarlas por ID.
- Mezclar refactor y cambio funcional en el mismo bloque.

## Relación con otras skills

| Skill                                                                                   | Etapas                                    |
| --------------------------------------------------------------------------------------- | ----------------------------------------- |
| `nest-blueprint`                                                                        | 1, 2                                      |
| `nest-architecture-validation`                                                          | 1 (refactor), 6                           |
| `nest-code-review`                                                                      | 6                                         |
| `nest-module-generator`, `nest-models`, `nest-persistence`, `nest-business`, `nest-api` | 3, 5                                      |
| `nest-integrations`, `nest-orchestrator`, `nest-domain-contracts` (mm)                  | 3, 5                                      |
| `nest-test-design`                                                                      | 3                                         |
| `nest-testing`                                                                          | 4, 5, 6                                   |
| `nest-project-scaffold`                                                                 | Modo proyecto                             |
| `mermaid-diagram-style`                                                                 | 7 y todo diagrama que se cree o modifique |
