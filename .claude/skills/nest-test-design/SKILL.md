---
name: nest-test-design
description: >
  Use when hay que decidir qué pruebas escribir para una HU, un cambio, un refactor o una pieza de un
  backend NestJS modular (ms- o mm-), antes de escribir código o tests: deriva los casos desde los
  criterios de aceptación y las reglas con las técnicas de su guía references/guide.md (partición,
  valores límite, tablas de decisión, transición de estados, casos de uso, robustez, inyección de
  fallos, contratos, propiedades, dominio, sintaxis, exploratorias y ataques), los ubica en la pieza más baja que
  puede verificarlos y entrega la
  matriz caso ↔ técnica ↔ CA ↔ regla TD-Rnn, con qué incrementos van en TDD. Solo diseña: no escribe
  tests ni código.
---

# SK-N14 — Nest Test Design

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Fijar qué significa "correcto" antes de que exista el código: un conjunto de casos derivados con
técnicas, trazables a los criterios de aceptación y aprobables en el plan, para que los tests
verifiquen la especificación y no la implementación.

## Fuente de verdad

[`references/guide.md`](references/guide.md) (reglas `TD-R01…TD-R20`). Esta skill es el procedimiento; si difieren,
manda la guía. La pieza y el tipo de test de cada caso los fija la guía de arquitectura y
`nest-testing`.

## Directrices normativas

### NEST_TEST_DESIGN-01

Cada caso nace de una técnica de la guía o de su lista de predicción de errores (TD-R01) y se anota
con ella. Un caso sin técnica ni defecto que pueda detectar no entra en la matriz.

### NEST_TEST_DESIGN-02

La técnica se elige por la forma del requisito (guía §10.1):

- rangos → partición + límites;
- variables que se restringen entre sí → dominio;
- condiciones combinadas → tabla de decisión (y MC/DC si es compuesta);
- estados → transición de estados;
- flujo de usuario → caso de uso;
- cálculo con una ley general → propiedad;
- formato que analiza un parser propio → sintaxis;
- dependencia externa → inyección de fallos + contrato;
- repetición o concurrencia → idempotencia o concurrencia;
- identidad, permisos o entrada manipulable → ataques;
- riesgo que la especificación no describe → sesión exploratoria.

### NEST_TEST_DESIGN-03

Las obligaciones mínimas no se negocian por tamaño: cada constante de negocio con sus límites
(TD-R03), cada enum de estado con su tabla completa (TD-R04), cada `throw` alcanzable (TD-R10), cada
client con su tabla de errores (TD-R13) y cada `CA-n` con un escenario (TD-R06).

### NEST_TEST_DESIGN-04

Cada caso se ubica en la **pieza más baja** que puede verificarlo (TD-R08): reglas y límites en el
business, cálculos en el lib, forma de salida en el mapper, coordinación en el service, validación de
entrada y sobre en el e2e, errores externos en el client.

### NEST_TEST_DESIGN-05

Los casos se derivan de la especificación (HU, `CA-n`, contrato, guía), nunca del código que se va a
escribir. En un refactor, la especificación es el comportamiento observable actual: los casos de
caracterización se diseñan sobre él, incluidos sus defectos.

### NEST_TEST_DESIGN-06

Lo que la especificación no define y una técnica obliga a decidir (una auto-transición, el redondeo de
mitades negativas, el comportamiento en el borde exacto) se registra como **duda** para la parada ⛔ 1
o ⛔ 2, con una opción recomendada. Nunca se resuelve eligiendo lo que el código hará.

### NEST_TEST_DESIGN-07

La matriz marca el **modo** de cada incremento:

| Pieza                                                                       | Modo                                                                             | Por qué                                                                     |
| --------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| `business/`, `libs/`, `mappers/`, clients de `integrations/`, orquestadores | **TDD**: el spec de la matriz se escribe primero, falla, y después se implementa | Reglas precisas y casos ya diseñados                                        |
| `models/`, `entities/`, `*.module.ts`, registro                             | **Código primero**                                                               | Los verifican el compilador y los e2e; un test previo no agrega información |
| Controller                                                                  | **e2e primero** cuando el contrato HTTP ya está fijado (OpenAPI o plan)          | El e2e es la especificación del endpoint                                    |
| Refactor                                                                    | **Caracterización primero** (etapa 4)                                            | Fija el comportamiento antes de mover código                                |

### NEST_TEST_DESIGN-08

Proporcionalidad: se diseñan los casos que exige cada técnica, no todas las combinaciones posibles.
Más de tres parámetros opcionales independientes → pairwise; colecciones → 0, 1, n.

## En ms y en mm

Igual en ambos. En mm se agregan los casos de cada contrato de `public/` que el cambio implementa:
operaciones por lote, alcance por identidad (AR-11) y modelos serializables (guía §5).

## Procedimiento operativo

1. **Entradas:** `00-recepcion.md` (`CA-n`), `02-ubicacion.md` (árbol destino) y, si existen, el
   OpenAPI y el código actual (en refactor).
2. **Inventario de lo verificable:** por cada `CA-n` y cada pieza del árbol, listar reglas, constantes,
   validadores, estados, dependencias externas, colecciones y operaciones repetibles.
3. **Técnica por elemento** (directriz 02) y derivación de casos con su criterio de cobertura:
   particiones, bordes con su paso, columnas de la tabla, pares de la tabla de transiciones, flujos
   del caso de uso, fallos inyectados.
4. **Robustez y predicción de errores:** completar con la lista por tipo de dato (guía §3) y la lista
   de errores (guía §7) aplicables.
5. **Ubicación** de cada caso en su pieza y su tipo de test (directriz 04).
6. **Modo** de cada incremento (directriz 07).
7. **Dudas** que las técnicas destaparon (directriz 06).
8. **Medición prevista:** umbral de ramas por pieza (TD-R11) y, si se toca business o libs, mutación
   (TD-R12).

## Salida

Sección **"Diseño de pruebas"** de `03-plan.md` (o del plan en el chat, en tamaño S):

```markdown
### Matriz de casos

| #   | Pieza · spec           | Técnica               | Caso (entrada → resultado esperado)            | CA   | Regla  |
| --- | ---------------------- | --------------------- | ---------------------------------------------- | ---- | ------ |
| 1   | business · calculate   | Límites (3 valores)   | monto 999 999,99 → sin descuento               | CA-2 | TD-R03 |
| 2   | business · calculate   | Límites (3 valores)   | monto 1 000 000,00 → −2 %                      | CA-2 | TD-R03 |
| 3   | business · transitions | Transición de estados | CLOSED → ACTIVE → 422                          | CA-3 | TD-R04 |
| 4   | e2e · create           | Robustez              | amount "10" (string) → 400 con error en amount | CA-1 | TD-R07 |
| 5   | client · academic      | Inyección de fallos   | timeout → ExternalServiceException (502)       | CA-4 | TD-R13 |

### Tablas

(tabla de decisión y tabla de transiciones completas, cuando aplican)

### Modo por incremento

| Incremento  | Modo |
| ----------- | ---- |
| 3. business | TDD  |

### Dudas

- La auto-transición CLOSED → CLOSED se acepta hoy. ¿Es intencional? Recomendado: rechazarla.

### Medición

Ramas: business 100 %, mapper ≥ 90 %. Mutación: business ≥ 80 %.
```

## Criterios de aceptación

- Cada `CA-n` aparece en al menos un caso.
- Cada constante de negocio, enum de estado, `throw` y client del alcance tiene los casos que exigen
  TD-R03, TD-R04, TD-R10 y TD-R13.
- Cada caso tiene técnica, pieza, entrada, resultado esperado y regla.
- Ningún caso está en una pieza más alta de lo necesario.
- Las dudas tienen opción recomendada.

## Política de autonomía y verificación

Solo diseña: no escribe specs ni código. Los resultados esperados salen de la especificación; si no
están, son dudas. La matriz se aprueba en la parada ⛔ 2 junto con el plan.

## Antipatrones que deben evitarse

- Diseñar los casos mirando la implementación ("el código hace X, entonces el test espera X").
- Un e2e por cada fila de una tabla de decisión.
- Casos "felices" solamente; ningún borde ni clase inválida.
- Combinatoria completa donde basta pairwise.
- Dejar sin decidir lo que la técnica destapó.

## Relación con otras skills

- `nest-pipeline` la invoca en la etapa 3; corre en la sesión principal, nunca en un subagente: es una
  decisión que se aprueba.
- `nest-testing` escribe los specs de la matriz; `nest-implementer` sigue el modo de cada incremento.
- `nest-reviewer` contrasta en la etapa 6 los specs con la matriz y las reglas `TD-Rnn`.
