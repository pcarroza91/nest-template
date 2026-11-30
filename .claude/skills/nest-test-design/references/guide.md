# Lineamientos de diseño de pruebas (backend)

Cómo se **diseñan** las pruebas de un backend NestJS modular (`ms-` o `mm-`) para que demuestren que
el código es correcto, y no solo que se ejecuta. Esta guía decide **qué casos** escribir y **cuándo
son suficientes**; la [guía de arquitectura](../../../../docs/architecture/modular-microservice.md) decide qué
pieza se prueba con qué tipo de test y qué dobles usa.

| Término                   | Qué es                                                                                                                                              |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Técnica**               | Procedimiento sistemático para derivar casos de prueba desde una especificación (caja negra), desde el código (caja blanca) o desde la experiencia. |
| **Criterio de cobertura** | Medida de cuánto de lo que la técnica identifica ejercitan los casos: particiones, límites, reglas, transiciones, ramas.                            |
| **Oráculo**               | Lo que decide si el resultado es correcto: un valor esperado, una excepción, una propiedad que debe cumplirse.                                      |
| **Mutante**               | Copia del código con un cambio pequeño (`<` por `<=`, `&&` por `\|\|`). Un buen conjunto de pruebas lo detecta (lo "mata").                         |

> **TD-Rnn** remite a las reglas de la [§11](#11-reglas). **MS-Rnn** y **AR-nn**, a las guías de
> arquitectura.

## 1. Selección de técnicas

De las técnicas conocidas, esta guía adopta las que cumplen los tres criterios siguientes en este
stack (NestJS, TypeScript, Jest):

1. **Aplican a una pieza concreta** de la arquitectura (business, lib, mapper, DTO, repository,
   service, controller, client, orquestador).
2. **Detectan defectos que ocurren en este tipo de sistema**: reglas de negocio mal implementadas,
   límites corridos, transiciones inválidas, entradas que llegan sin validar, errores externos mal
   traducidos, estados a medias.
3. **Tienen un costo proporcional** con las herramientas del stack o con una dependencia de
   desarrollo madura.

| Técnica                                         | Decisión                         | Dónde se aplica                                         | Sección                                           |
| ----------------------------------------------- | -------------------------------- | ------------------------------------------------------- | ------------------------------------------------- |
| Partición de clases de equivalencia             | **Núcleo**                       | DTOs, business, libs, filtros de listado                | [§2.1](#21-partición-de-equivalencia)             |
| Análisis de valores límite                      | **Núcleo**                       | Umbrales del business, validadores, paginación, tamaños | [§2.2](#22-valores-límite)                        |
| Tablas de decisión (incluye causa-efecto)       | **Núcleo**                       | Business con varias condiciones combinadas              | [§2.3](#23-tablas-de-decisión)                    |
| Transición de estados                           | **Núcleo**                       | Todo enum de estado con transiciones                    | [§2.4](#24-transición-de-estados)                 |
| Casos de uso y escenarios                       | **Núcleo**                       | e2e por `CA-n`; orquestadores                           | [§2.5](#25-casos-de-uso-y-escenarios)             |
| Análisis de dominio                             | **Condicional**                  | Reglas y filtros con variables dependientes entre sí    | [§2.8](#28-análisis-de-dominio)                   |
| Sintaxis                                        | **Condicional**                  | Parsers propios                                         | [§2.9](#29-sintaxis)                              |
| Pruebas basadas en ataques                      | **Condicional**                  | Endpoints con identidad, permisos o entradas libres     | [§3.1](#31-pruebas-basadas-en-ataques)            |
| Pruebas negativas y de robustez                 | **Núcleo**                       | DTOs, controllers (e2e), business                       | [§3](#3-robustez-y-entradas-inválidas)            |
| Inyección de fallos                             | **Núcleo**                       | Clients de integración, orquestadores                   | [§4.1](#41-inyección-de-fallos)                   |
| Pruebas basadas en contratos                    | **Núcleo**                       | Clients, DTOs HTTP, contratos `public/` (mm)            | [§5](#5-contratos)                                |
| Cobertura de ramas                              | **Núcleo** (medida)              | Todo el código; umbral por pieza                        | [§6.1](#61-cobertura-de-ramas-y-excepciones)      |
| Cobertura de excepciones                        | **Núcleo** (medida)              | Repository, business, client                            | [§6.1](#61-cobertura-de-ramas-y-excepciones)      |
| Cobertura de condiciones (MC/DC acotado)        | **Condicional**                  | Decisiones con `&&`/`\|\|` en business                  | [§6.2](#62-condiciones-compuestas-mcdc-acotado)   |
| Pruebas de bucles (0, 1, n)                     | **Condicional**                  | Business y mappers que recorren colecciones             | [§6.3](#63-bucles-y-colecciones)                  |
| Pruebas de mutación                             | **Condicional** (medida)         | Business y libs; módulos críticos                       | [§6.4](#64-pruebas-de-mutación)                   |
| Pruebas basadas en propiedades e invariantes    | **Condicional**                  | Libs, mappers, invariantes del business                 | [§2.6](#26-propiedades-e-invariantes)             |
| Pruebas por pares (pairwise)                    | **Condicional**                  | Listados con muchos filtros opcionales                  | [§2.7](#27-combinaciones-por-pares)               |
| Idempotencia                                    | **Condicional**                  | Consumidores de eventos, reintentos, `PUT`/`DELETE`     | [§4.2](#42-idempotencia)                          |
| Concurrencia y condiciones de carrera           | **Condicional**                  | Unicidad, cupos, contadores                             | [§4.3](#43-concurrencia-y-condiciones-de-carrera) |
| Determinismo                                    | **Núcleo** (higiene)             | Todos los tests                                         | [§4.4](#44-determinismo)                          |
| Predicción de errores con lista de verificación | **Núcleo**                       | Revisión del diseño de casos                            | [§7](#7-predicción-de-errores)                    |
| Pruebas exploratorias                           | **Condicional** (manual)         | Funcionalidades nuevas o con defectos recurrentes       | [§7.1](#71-pruebas-exploratorias)                 |
| Regresión selectiva                             | **Condicional**                  | Ciclo local y pipeline                                  | [§8](#8-regresión-selectiva)                      |
| Análisis estático (tipos, lint, dependencias)   | **Ya cubierto** por la compuerta | Todo el código                                          | [§9](#9-pruebas-estáticas)                        |

Las técnicas no adoptadas, y por qué, están en la [§12](#12-técnicas-no-adoptadas).

## 2. Técnicas de caja negra

Los casos se derivan de la especificación: la HU, sus `CA-n`, el contrato OpenAPI, la guía y, en un
refactor, el comportamiento observable actual.

### 2.1. Partición de equivalencia

Se divide cada entrada (y cada salida relevante) en clases donde el sistema debería comportarse igual,
y se prueba **un representante por clase**.

- Hay clases **válidas** e **inválidas**. Cada clase inválida se prueba **sola**, con el resto de las
  entradas válidas: si un caso combina dos inválidas, una puede ocultar a la otra.
- Las clases salen de la especificación, no de la implementación: "monto negativo", "monto entre 0 y
  el umbral", "monto desde el umbral".
- Los enums cerrados aportan una clase por valor cuando el comportamiento cambia según el valor.

**Criterio de cobertura:** cada clase identificada tiene al menos un caso.

### 2.2. Valores límite

Los defectos se concentran en los bordes de las clases ordenadas (`<` en vez de `<=`, `> 0` en vez de
`>= 0`). Por cada borde se prueban:

| Variante  | Valores por borde                                   | Cuándo                                                              |
| --------- | --------------------------------------------------- | ------------------------------------------------------------------- |
| 2 valores | El último de una clase y el primero de la siguiente | Validaciones de DTO, tamaños, paginación                            |
| 3 valores | El borde y sus dos vecinos                          | **Umbrales del business** (MS-R13): distingue `<` de `<=` y de `!=` |

- El **paso** es la unidad mínima del dominio: `1` para enteros, `0.01` para montos con dos
  decimales, un milisegundo o un día para fechas según lo que fije la regla.
- Cada constante de `RULES` en un business es un borde y tiene sus casos (TD-R03).
- También son bordes: largo mínimo y máximo de strings (`@Length`, `@MaxLength`), `page` y `limit` de
  `PaginationQueryDto` (`1`, `100`, `101`), colecciones vacías y de un elemento, y los límites de
  fechas (fin de mes, 29 de febrero, cambio de año).

**Criterio de cobertura:** cada borde con sus valores, según la variante.

### 2.3. Tablas de decisión

Cuando el resultado depende de **combinaciones de condiciones**, se arma una tabla: cada columna es
una regla (una combinación de condiciones con su acción esperada).

- Se listan las condiciones booleanas y las acciones; cada columna factible es un caso.
- Las combinaciones imposibles se marcan y no se prueban; las indiferentes (`—`) se colapsan.
- El grafo de causa-efecto no se usa como técnica aparte: su resultado es una tabla de decisión.
- La tabla va como comentario o en `it.each` en el spec, para que la revisión vea la cobertura.

**Criterio de cobertura:** cada columna factible tiene un caso.

### 2.4. Transición de estados

Todo enum de estado con reglas de cambio (`status`) es una máquina de estados. Se modela como tabla
`estado actual × evento o destino → resultado`.

| Criterio                            | Qué se prueba                                                                   | Cuándo                                                 |
| ----------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Todos los estados                   | Cada estado alcanzado al menos una vez                                          | Mínimo                                                 |
| **Transiciones válidas (0-switch)** | Cada transición permitida, una vez                                              | **Obligatorio** (TD-R04)                               |
| **Transiciones inválidas**          | Cada par `origen → destino` no permitido lanza `BusinessRuleViolationException` | **Obligatorio**; con `it.each` sobre la tabla completa |
| Pares de transiciones (1-switch)    | Secuencias de dos transiciones                                                  | Si una transición depende de la anterior               |

Los **auto-transiciones** (`X → X`) y los **estados finales** (`CLOSED`) son casos explícitos: el
código suele tratarlos de forma especial.

### 2.5. Casos de uso y escenarios

Cada `CA-n` de una HU se convierte en al menos un escenario de punta a punta:

- **Flujo principal:** la secuencia feliz del caso de uso, por HTTP en un e2e.
- **Flujos alternativos y de excepción:** cada `else` del caso de uso (no existe, duplicado, regla
  rota, servicio externo caído) con su código HTTP y su error en el sobre (MS §7.3).
- En un orquestador, cada paso que puede fallar es un flujo de excepción con su compensación
  (MS-R22).

Los escenarios prueban la **colaboración**; las reglas finas se prueban abajo, en el business. Un e2e
no repite cada fila de una tabla de decisión.

### 2.6. Propiedades e invariantes

En vez de valores puntuales, se declara una **propiedad** que debe cumplirse para cualquier entrada
válida, y una librería genera cientos de entradas y reduce la que falla al ejemplo mínimo.

| Patrón              | Ejemplo en este stack                                                                                 |
| ------------------- | ----------------------------------------------------------------------------------------------------- |
| Invariante          | `total >= MIN_ALLOWED_AMOUNT` para cualquier monto y estado tras `enforceMinimumAmount()`             |
| Idempotencia        | `round(round(x)) === round(x)`                                                                        |
| Ida y vuelta        | `fromIso(toIso(d))` equivale a `d`                                                                    |
| Conservación        | Un prorrateo reparte exactamente el total: `sum(partes) === total`                                    |
| Oráculo alternativo | Una implementación optimizada da lo mismo que la directa                                              |
| Paginación          | Para cualquier `page` y `limit` válidos, `items.length <= limit` y `totalPages = ceil(total / limit)` |

- Se usa en **libs** (cálculos puros, MS-R14), **mappers** y para **invariantes del business**. No
  reemplaza a las técnicas de §2.1–§2.4: las complementa.
- Herramienta: [`fast-check`](https://fast-check.dev/), con `fc.assert(fc.property(...))` dentro de
  un `it` de Jest. No requiere el conector `@fast-check/jest`.
- La semilla de un fallo se registra en el test como caso fijo de regresión.

### 2.7. Combinaciones por pares

Cuando un endpoint tiene muchos parámetros opcionales independientes (filtros de listado: `search`,
`status`, `minAmount`, `sortBy`, `sortOrder`), probar todas las combinaciones explota. La mayoría de
los defectos de interacción involucran **dos** parámetros, así que basta con que cada par de valores
aparezca en algún caso.

- Aplica a partir de **tres** parámetros con varias clases cada uno. Con dos, se prueban todas las
  combinaciones.
- Los valores de cada parámetro salen de su partición (§2.1), incluido "ausente".
- La matriz se genera con una herramienta de pairwise o a mano si es pequeña, y se versiona como
  `it.each`.
- Las pruebas de arreglos ortogonales no se usan: pairwise da la misma cobertura de pares con menos
  restricciones.

### 2.8. Análisis de dominio

Cuando la validez depende de **varias variables a la vez** (`createdFrom` ≤ `createdTo`, mínimo ≤
máximo, descuento ≤ monto), partir cada una por separado no basta: el defecto está en la relación.

- Por cada borde de la relación se prueba un punto **sobre** el borde, uno justo **dentro** y uno
  justo **fuera**, con las demás variables en un valor típico válido.
- El paso es el de §2.2.
- Se agrega el caso con una variable de la relación ausente, si es opcional.

**Criterio de cobertura:** cada relación entre variables con sus puntos sobre, dentro y fuera.

### 2.9. Sintaxis

Aplica solo a **parsers propios** (un identificador con dígito verificador, un código con formato, una
máscara). Lo que valida `class-validator` se cubre con §2.1 y §3.

- Casos válidos: uno por cada alternativa de la gramática.
- Casos inválidos, una mutación por caso: elemento faltante, sobrante, repetido, en otro orden o con
  un carácter fuera del alfabeto; entrada vacía y entrada demasiado larga.

**Criterio de cobertura:** cada alternativa válida y cada tipo de mutación aplicable.

## 3. Robustez y entradas inválidas

El borde HTTP debe rechazar lo inválido con **400 y el error por campo**, nunca con 500 ni
aceptándolo. El business debe rechazar lo que viola una regla con **422**. Las clases inválidas
de §2.1 se completan con esta lista, por tipo de dato:

| Tipo       | Casos inválidos o especiales                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cualquiera | Ausente, `null`, tipo equivocado (`"10"` donde va `10`), campo no declarado (debe dar 400 por `forbidNonWhitelisted`)                                                                            |
| String     | Vacío `""`, solo espacios, largo mínimo − 1 y máximo + 1, caracteres fuera del patrón, Unicode (tildes, `ñ`, emoji: el largo se mide en caracteres), comodines de `LIKE` (`%`, `_`) en búsquedas |
| Número     | `0`, negativo, decimal donde va entero, más decimales que la precisión (`maxDecimalPlaces`), `NaN`, `Infinity`, mayor que `Number.MAX_SAFE_INTEGER`                                              |
| Monto      | Precisión: `0.1 + 0.2`, redondeo de mitades **positivas y negativas** (`Math.round(-2.5) === -2`), decimales que llegan como string desde la BD                                                  |
| División   | Divisor `0` en porcentajes, promedios y prorrateos                                                                                                                                               |
| UUID       | Malformado (400 por `ParseUUIDPipe`), bien formado pero inexistente (404)                                                                                                                        |
| Enum       | Valor fuera del enum, valor en otra capitalización                                                                                                                                               |
| Fecha      | No ISO, sin zona horaria, 29 de febrero, fin de mes, cambio de año, rangos con inicio > fin                                                                                                      |
| Colección  | Vacía, un elemento, duplicados, tamaño máximo + 1                                                                                                                                                |
| Cuerpo     | JSON malformado, cuerpo vacío, cuerpo demasiado grande: deben dar 4xx, no 500 (MS §7.3)                                                                                                          |
| Paginación | `page=0`, `limit=0`, `limit=101`, `page` más allá del total (lista vacía con meta correcta)                                                                                                      |

**Dónde va cada caso:**

- Validación de DTO → e2e del controller, uno por clase inválida representativa; no hace falta un
  e2e por cada combinación de validadores.
- Regla de negocio → spec del business.
- Precisión y división → spec del business o del lib.

### 3.1. Pruebas basadas en ataques

Se prueban como lo haría quien intenta abusar de la API, en endpoints con identidad, permisos o
entradas libres. Son e2e sobre el entorno de pruebas, nunca sobre sistemas ajenos ni productivos.

| Ataque                                        | Resultado esperado                                  |
| --------------------------------------------- | --------------------------------------------------- |
| Sin token, vencido o mal firmado              | 401                                                 |
| Recurso de otro usuario o tenant              | 403 o 404, sin revelar datos                        |
| Rol sin permiso sobre la operación            | 403                                                 |
| Campos no declarados (`id`, `status`, `role`) | 400; el valor no se guarda                          |
| Inyección en filtros u ordenamiento           | 400 o resultado vacío; nunca 500                    |
| Error provocado                               | La respuesta no expone stack, consultas ni secretos |

## 4. Fallos, idempotencia y concurrencia

### 4.1. Inyección de fallos

Se provoca deliberadamente la falla de una dependencia y se verifica la reacción.

| Pieza                              | Fallos a inyectar                                                               | Verificación                                                                                               |
| ---------------------------------- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Client de integración              | 404, 400, 422, 401, 403, 500, 503, **timeout**, error de red, cuerpo inesperado | Cada uno se traduce a la excepción de la tabla MS §8.4 (MS-R20) con HTTP simulado (`nock`)                 |
| Service                            | El client o el repository lanzan                                                | La excepción de dominio se propaga sin transformarse; no se escribe nada a medias                          |
| Orquestador                        | Cada paso falla, uno por caso; **la compensación también falla**                | Compensaciones en orden inverso; excepción original hacia el cliente; estado pendiente registrado (MS-R22) |
| Escritura remota tras commit local | La llamada remota falla                                                         | Lo local se deshace o queda pendiente (MS-R21)                                                             |

Las pruebas de caos (fallos en infraestructura real) no son de este nivel.

### 4.2. Idempotencia

Una operación es idempotente si ejecutarla dos veces deja el mismo estado que una.

- **Obligatorio** en consumidores de eventos: el mismo evento entregado dos veces no duplica efectos
  (MS-R24).
- En lecturas que se reintentan (MS-R19) y en `PUT`/`DELETE`: la segunda ejecución no falla de forma
  inesperada ni cambia el resultado.
- El caso se escribe ejecutando la operación dos veces y comparando el estado, no solo la respuesta.

### 4.3. Concurrencia y condiciones de carrera

Patrón típico: `exists()` y después `save()`. Dos peticiones simultáneas pasan la verificación y la
segunda viola la unicidad.

- La defensa es estructural: índice único en la entidad y traducción del error de la BD a
  `DuplicateEntityException`. La prueba verifica **esa defensa**: un e2e que inserta dos veces el
  mismo valor en paralelo (`Promise.all`) y espera un 201 y un 409, nunca un 500 ni dos 201.
- Aplica a unicidad, cupos, saldos y contadores.
- El orden de entrelazado exacto no se controla en tests de aplicación: no se escriben pruebas de
  interleaving.

### 4.4. Determinismo

Un test que a veces falla no prueba nada. Todo test:

- Fija fechas en los datos y usa `jest.useFakeTimers().setSystemTime(...)` si el código consulta la
  hora.
- No depende del orden de ejecución ni del estado de otro test: cada `describe` arma sus datos.
- No usa red ni BD externa (SQLite en memoria para e2e).
- Si usa aleatoriedad (propiedades), registra la semilla.

## 5. Contratos

Una prueba de contrato verifica que dos partes coinciden en la **forma** de lo que intercambian.

| Contrato                    | Qué se verifica                                                                 | Cómo                                                                                                                      |
| --------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| API propia (DTOs ↔ OpenAPI) | Lo que devuelve un endpoint coincide con lo documentado: campos, tipos, códigos | e2e que valida el `data` del sobre contra el DTO de respuesta; si un OpenAPI externo fija el contrato, contra ese OpenAPI |
| Client ↔ servicio externo   | Las respuestas simuladas tienen la forma real del otro servicio                 | Los fixtures de `nock` salen del OpenAPI o de ejemplos del proveedor, versionados junto al client; nunca se inventan      |
| Contrato `public/` (mm)     | El service que lo implementa cumple la firma y la semántica                     | Spec del service: lotes, alcance por identidad (AR-11), modelos serializables (sin `Date` ni métodos)                     |

Las pruebas de contrato dirigidas por el consumidor (Pact) se evalúan cuando haya varios equipos
consumiendo un mismo servicio; hasta entonces bastan los fixtures del proveedor.

## 6. Adecuación: técnicas de caja blanca

Las técnicas de caja negra **diseñan** los casos; las de caja blanca **miden** si alcanzaron, y
muestran qué faltó. Una línea sin cubrir es una pregunta: ¿falta un caso o sobra el código?

### 6.1. Cobertura de ramas y excepciones

- Se mide **cobertura de ramas** (cada `if`, `?:`, `??`, `&&`, `||` en ambos sentidos), no de
  sentencias: la de sentencias se alcanza sin probar el `else`. Herramienta: `pnpm test:cov`.
- **Cobertura de excepciones:** cada `throw` del business, del repository (fail-fast, MS-R09) y del
  client (tabla de errores) tiene un caso que lo alcanza y verifica el tipo de la excepción.

| Pieza                                                 | Umbral de ramas |
| ----------------------------------------------------- | --------------- |
| `business/`, `libs/`                                  | 100 %           |
| `mappers/`, clients de `integrations/`, orquestadores | ≥ 90 %          |
| Conjunto de los unitarios (incluye services)          | ≥ 80 %          |

`pnpm test:cov` mide solo las piezas cuyo nivel de prueba es el unitario (TD-R08). Controller,
repository, entidades, `common/` y `config/` quedan fuera de ese cómputo: los cubren los e2e y los
tests de integración, y medirlos con unitarios castigaría el nivel correcto de prueba.

Un umbral se cumple con casos diseñados por las técnicas de §2, nunca con tests sin `expect`
escritos para pintar líneas.

### 6.2. Condiciones compuestas (MC/DC acotado)

Cuando una decisión combina condiciones (`a && b`, `a || (b && c)`), la cobertura de ramas se cumple
sin probar el aporte de cada una. Para decisiones del business con **dos o más** condiciones:

- Cada condición debe demostrar que **por sí sola** cambia el resultado: un par de casos que solo
  difieren en esa condición y dan resultados distintos.
- Con `n` condiciones bastan `n + 1` casos, en vez de los `2ⁿ` de la cobertura de condiciones
  múltiples.
- El cortocircuito (`a && b` no evalúa `b` si `a` es falso) se cubre con el mismo criterio.

### 6.3. Bucles y colecciones

Para cada recorrido de una colección en business o mappers: **0** elementos, **1** y **varios**; y
el tamaño máximo si existe. Los defectos típicos son el acumulador mal inicializado y el primer o
último elemento mal tratado.

### 6.4. Pruebas de mutación

La cobertura dice qué se **ejecutó**; la mutación dice qué se **verificó**. Una herramienta introduce
mutantes (`<` por `<=`, `+` por `-`, `true` por `false`, quitar una llamada) y corre los tests: un
mutante que sobrevive señala un caso faltante o un assert débil.

- Herramienta: [StrykerJS](https://stryker-mutator.io/docs/stryker-js/introduction/) con
  `@stryker-mutator/jest-runner` y `@stryker-mutator/typescript-checker`, que descarta los mutantes
  que no compilan.
- **Alcance:** `business/` y `libs/` siempre que se modifiquen; el resto, cuando un módulo es
  crítico. No se corre sobre todo el proyecto en cada cambio.
- **Modo incremental** (`--incremental`): reutiliza el resultado anterior y solo prueba los mutantes
  del código modificado.
- **Umbral:** puntaje de mutación ≥ 80 % en el alcance. Cada mutante sobreviviente se mata con un caso
  o se justifica como equivalente (no cambia el comportamiento observable).

## 7. Predicción de errores

Con la experiencia de los defectos que ya ocurrieron se revisa el diseño de casos antes de darlo por
terminado. La lista base para este stack:

- Límite corrido una unidad en cada constante de `RULES`.
- `PartialType`/`OmitType` con campos redeclarados (MS-R12).
- Número de query sin `@Type(() => Number)`: llega como string y el validador falla.
- Repository que devuelve `null` y el service sigue.
- `forEach` con callback `async`; promesa sin `await`.
- `Math.round` con negativos; decimales de la BD como string.
- Auto-transición o estado final permitido por accidente.
- Error externo traducido a 500 en vez de 502, o 404 externo convertido en 502.
- Compensación que no se ejecuta o que tapa la excepción original.
- Búsqueda con `%` o `_` que devuelve todo.
- Soft delete: el registro borrado aparece en listados o en búsquedas por código único.
- Fecha en UTC comparada con fecha local.

La lista crece: cada defecto encontrado en producción o en revisión que un test no detectó se agrega
aquí, con su caso de regresión.

### 7.1. Pruebas exploratorias

Son manuales y complementan la matriz; no la reemplazan ni se automatizan.

- Cada sesión tiene un **objetivo** acotado y un **tiempo máximo** (30 a 60 minutos).
- Se registra qué se probó, qué se encontró y qué dudas quedaron.
- Cada defecto encontrado entra a la lista de esta sección, con su caso de regresión automatizado.

## 8. Regresión selectiva

Durante un incremento se corren solo los tests relacionados con lo modificado; la compuerta corre
todo.

| Momento                        | Comando                                                                                       |
| ------------------------------ | --------------------------------------------------------------------------------------------- |
| Incremento local               | `pnpm test -- --findRelatedTests <archivos modificados>` o `pnpm test -- --changedSince=main` |
| Mutación durante el incremento | `stryker run --incremental` sobre los archivos del alcance                                    |
| Compuerta                      | Todo: `tsc`, lint, `pnpm test`, `pnpm test:e2e`, `pnpm arch:check`                            |

## 9. Pruebas estáticas

No requieren escribir casos y ya están en la compuerta del pipeline:

| Técnica                  | Herramienta                                                | Regla                                          |
| ------------------------ | ---------------------------------------------------------- | ---------------------------------------------- |
| Análisis de tipos        | `tsc --noEmit` con `strictNullChecks` y `noImplicitAny`    | Sin `any` ni `as` para silenciar al compilador |
| Análisis estático        | ESLint (`recommendedTypeChecked`, `no-floating-promises`)  | Promesas sin manejar son error                 |
| Análisis de dependencias | `pnpm arch:check`                                          | MS-Rnn y AR-nn                                 |
| Revisión de código       | Skills `nest-code-review` y `nest-architecture-validation` | Hallazgos con escenario                        |

Complejidad ciclomática, código muerto y SAST son útiles pero no forman parte de la compuerta de este
template; se incorporan como regla de ESLint o herramienta cuando el equipo lo decida.

## 10. Del requisito al caso de prueba

### 10.1. Procedimiento

1. **Listar lo que se prueba:** cada `CA-n`, cada regla del business, cada estado, cada validador,
   cada dependencia externa.
2. **Elegir la técnica por la forma del requisito:**

   | Si el requisito…                      | Técnica                                                            |
   | ------------------------------------- | ------------------------------------------------------------------ |
   | Acepta rangos o categorías de valores | Partición (§2.1) + límites (§2.2)                                  |
   | Combina condiciones para decidir      | Tabla de decisión (§2.3); MC/DC si la decisión es compuesta (§6.2) |
   | Habla de estados o de "pasar a"       | Transición de estados (§2.4)                                       |
   | Describe un flujo de usuario          | Caso de uso (§2.5)                                                 |
   | Es un cálculo con una ley general     | Propiedad o invariante (§2.6)                                      |
   | Tiene muchos filtros opcionales       | Pairwise (§2.7)                                                    |
   | Depende de otro servicio              | Inyección de fallos (§4.1) + contrato (§5)                         |
   | Puede repetirse o concurrir           | Idempotencia (§4.2) o concurrencia (§4.3)                          |

3. **Derivar los casos** con la técnica y anotar en el spec la técnica y lo que cubre (TD-R09).
4. **Ubicar cada caso en la pieza más baja** que puede verificarlo: una regla en el spec del business,
   no en un e2e (TD-R08).
5. **Completar** con robustez (§3) y la lista de predicción de errores (§7).
6. **Medir** ramas y, en business y libs, mutación (§6); cerrar los huecos con casos de las técnicas,
   no con tests sin intención.

### 10.2. Ejemplo: `ResourceBusiness`

Aplicado a `src/modules/resource/business/resource.business.ts`:

**Valores límite (§2.2).** `VOLUME_DISCOUNT_THRESHOLD = 1_000_000`; la regla es "descuento si el
monto ≥ umbral" (`if (baseAmount < umbral) return`). Paso de `0.01`:

| Monto        | Clase           | Descuento |
| ------------ | --------------- | --------- |
| 999 999,99   | bajo el umbral  | no        |
| 1 000 000,00 | en el umbral    | sí        |
| 1 000 000,01 | sobre el umbral | sí        |

El spec actual prueba `1_000_000` y `500_000`; le falta `999_999.99`, el vecino inferior del borde.

`applyChanges` rechaza `amount < 0`. El spec prueba `-1`, pero no `0` (el borde válido). Sin el caso
`0`, el mutante `amount <= 0` **sobrevive**: rechazaría un monto válido y ningún test lo detectaría.

**Tabla de decisión (§2.3)** de `calculate()` (`validateEligibility → applyDraftPenalty →
applyVolumeDiscount → enforceMinimumAmount → round`):

| Condición / regla             | R1  | R2   | R3          | R4         | R5   |
| ----------------------------- | --- | ---- | ----------- | ---------- | ---- |
| Estado `CLOSED` o `SUSPENDED` | sí  | no   | no          | no         | no   |
| Estado `DRAFT`                | —   | sí   | sí          | no         | no   |
| Monto ≥ umbral                | —   | no   | sí          | no         | sí   |
| **Acción**                    | 422 | −5 % | −5 % y −2 % | sin ajuste | −2 % |

`enforceMinimumAmount` no aparece como condición: con tasas de 5 % y 2 % el total nunca baja de 0
desde un monto ≥ 0, así que su rama es inalcanzable por esta vía. Es un **invariante** (§2.6): `total ≥ 0`
para todo monto ≥ 0 y todo estado elegible. La rama solo vale si las tasas cambian, y eso se
documenta en el spec.

**Transición de estados (§2.4).** 4 estados, 6 transiciones válidas, 6 pares inválidos y 4
auto-transiciones:

| Desde \ hacia | DRAFT | ACTIVE | SUSPENDED | CLOSED |
| ------------- | ----- | ------ | --------- | ------ |
| DRAFT         | auto  | ✔      | ✘         | ✔      |
| ACTIVE        | ✘     | auto   | ✔         | ✔      |
| SUSPENDED     | ✘     | ✔      | auto      | ✔      |
| CLOSED        | ✘     | ✘      | ✘         | auto   |

El spec prueba 1 transición válida y 2 inválidas. El criterio exige las 6 válidas y los 6 pares
inválidos (`it.each` sobre la tabla), más la **auto-transición desde `CLOSED`**: el código la permite
(`current !== next`), aunque `CLOSED` no tiene destinos. Es un caso explícito que la HU debe confirmar
como intencional.

**Robustez (§3).** `round()` usa `Math.round`, que redondea las mitades negativas hacia `+∞`: un ajuste
de `-0.125` queda en `-0.12`, no en `-0.13`. Los ajustes son negativos (penalización, descuento), así
que la política de redondeo de mitades negativas debe estar definida y probada.

## 11. Reglas

| Regla  | Descripción                                                                                                                                                                                                                                                | Sección    | Cómo se verifica        |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- | ----------------------- |
| TD-R01 | Cada caso de prueba nace de una técnica de esta guía o de la lista de predicción de errores; no se escriben tests sin intención de detectar un defecto.                                                                                                    | §1, §10    | Revisión                |
| TD-R02 | Toda entrada con clases distintas se particiona; cada clase inválida se prueba sola, con el resto válido.                                                                                                                                                  | §2.1       | Revisión                |
| TD-R03 | Cada constante de negocio (`RULES`) y cada validador con rango tiene casos de valores límite: 3 valores en umbrales del business, 2 en validaciones.                                                                                                       | §2.2       | Revisión + mutación     |
| TD-R04 | Todo enum de estado con transiciones tiene probadas todas las transiciones válidas, todos los pares inválidos, las auto-transiciones y los estados finales.                                                                                                | §2.4       | Revisión                |
| TD-R05 | Una decisión de negocio que combina condiciones se prueba con su tabla de decisión; si es compuesta, cada condición demuestra su efecto independiente.                                                                                                     | §2.3, §6.2 | Revisión + ramas        |
| TD-R06 | Cada `CA-n` tiene al menos un escenario con su flujo principal y sus flujos de excepción.                                                                                                                                                                  | §2.5       | Matriz `CA-n` ↔ test    |
| TD-R07 | Las entradas HTTP inválidas dan 400 con error por campo y nunca 500; las reglas rotas, 422.                                                                                                                                                                | §3         | e2e                     |
| TD-R08 | Cada caso se ubica en la pieza más baja que puede verificarlo; los e2e prueban colaboración, no cada combinación de reglas.                                                                                                                                | §2.5, §10  | Revisión                |
| TD-R09 | El nombre del test se lee como la regla que verifica, y la técnica de un grupo de casos queda visible (`describe` o comentario con la tabla).                                                                                                              | §10        | Revisión                |
| TD-R10 | Cada `throw` alcanzable tiene un caso que verifica el tipo de la excepción.                                                                                                                                                                                | §6.1       | Ramas + revisión        |
| TD-R11 | Cobertura de ramas de los unitarios: 100 % en business y libs, ≥ 90 % en mappers, clients y orquestadores, ≥ 80 % en el conjunto (con los services). Controller, repository, `common/` y `config/` se miden por e2e e integración, no por este cómputo.    | §6.1       | `pnpm test:cov`         |
| TD-R12 | Business y libs modificados alcanzan un puntaje de mutación ≥ 80 %; cada sobreviviente se mata o se justifica como equivalente.                                                                                                                            | §6.4       | StrykerJS               |
| TD-R13 | Cada client de integración prueba la tabla completa de errores, incluido el timeout; cada orquestador, el fallo de cada paso y de su compensación.                                                                                                         | §4.1       | Spec                    |
| TD-R14 | Los consumidores de eventos y las operaciones que se reintentan prueban su idempotencia.                                                                                                                                                                   | §4.2       | Spec                    |
| TD-R15 | Las reglas de unicidad, cupos y saldos prueban la defensa ante concurrencia (índice único y 409, nunca 500).                                                                                                                                               | §4.3       | e2e                     |
| TD-R16 | Los fixtures de servicios externos salen del contrato del proveedor y se versionan; nunca se inventan.                                                                                                                                                     | §5         | Revisión                |
| TD-R17 | Todo test es determinista: sin reloj real, sin red, sin dependencia de orden; la aleatoriedad registra su semilla.                                                                                                                                         | §4.4       | Revisión + repetición   |
| TD-R18 | Los cálculos puros con una ley general (libs, mappers) declaran al menos una propiedad o invariante.                                                                                                                                                       | §2.6       | Revisión                |
| TD-R19 | Un test nunca se debilita para que pase: no se quitan asserts, no se usa `skip` ni `any`, no se amplían tolerancias sin causa.                                                                                                                             | —          | Revisión                |
| TD-R20 | Las pruebas se organizan según la §13: unitarias en `tests/` de su capa, un spec por comportamiento, soporte en `tests/support/` del módulo, integración en `*.int-spec.ts`, e2e en `test/e2e/<recurso>/`; el código de producción nunca importa `tests/`. | §13        | `arch:check` + revisión |

## 12. Técnicas no adoptadas

| Técnica                                                  | Motivo                                                                                                                                     |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Arreglos ortogonales                                     | Pairwise (§2.7) da la cobertura de pares con menos restricciones.                                                                          |
| Grafo de causa-efecto                                    | Su resultado es una tabla de decisión (§2.3); se usa la tabla directamente.                                                                |
| Combinatoria completa                                    | Explota con más de dos parámetros; pairwise cubre la mayoría de los defectos de interacción.                                               |
| Pruebas basadas en modelos                               | El costo de mantener el modelo no se justifica: la tabla de transiciones (§2.4) cubre las máquinas de estado del dominio.                  |
| Metamórficas                                             | Útiles cuando no hay oráculo (búsquedas, ranking); se consideran caso a caso, no como regla.                                               |
| Diferenciales                                            | En un refactor, los tests de caracterización cumplen el rol de comparar con la versión anterior.                                           |
| Aleatorias y generativas sin propiedad                   | Las basadas en propiedades (§2.6) las reemplazan con oráculo y reducción del caso.                                                         |
| Fuzzing                                                  | Lo cubren las clases inválidas de §3 en el borde HTTP; un fuzzer de API se evalúa como herramienta de seguridad aparte.                    |
| Cobertura de sentencias, funciones y llamadas            | La cobertura de ramas (§6.1) las incluye.                                                                                                  |
| Cobertura de caminos y caminos básicos                   | Crecen de forma exponencial; ramas + MC/DC acotado + bucles 0/1/n dan la mayor parte del valor.                                            |
| Flujo de datos y definición-uso                          | Herramientas inmaduras en TypeScript; los tipos estrictos y el lint cubren los errores típicos (variable sin inicializar, valor no usado). |
| Ejecución simbólica, concolic y basadas en restricciones | Sin herramientas maduras para TypeScript y Node en un flujo de trabajo cotidiano.                                                          |
| Verificación formal y comprobación de modelos            | Costo desproporcionado para servicios de negocio.                                                                                          |
| Interleaving y caos                                      | De infraestructura, no de código de aplicación; la defensa estructural se prueba en §4.3.                                                  |
| Desbordamiento y subdesbordamiento numérico              | En JavaScript se manifiestan como pérdida de precisión, cubierta en §3 (`MAX_SAFE_INTEGER`, precisión de montos).                          |

## 13. Organización de las pruebas

### 13.1. Principios

1. **Los tests unitarios viven junto a su capa**, en `tests/` dentro de la carpeta de la pieza.
   Al mover o extraer un módulo (o un dominio de un mm) se mueven sus tests con él.
2. **Un spec por comportamiento, no por clase:** `<pieza>.<comportamiento>.spec.ts`. Cada archivo
   cubre una regla o un grupo de reglas con su técnica.
3. **El tipo de test se reconoce por el sufijo y el lugar.**
4. **Datos de prueba y dobles se escriben una vez**, en `tests/support/` del módulo.
5. **Las tablas de casos son datos:** las tablas de decisión y de transiciones van en `*.cases.ts`,
   dentro de `tests/cases/` de la pieza, y el spec las recorre con `it.each`. Así las tablas
   no se mezclan con los specs.

| Tipo        | Sufijo              | Ubicación                                                               | Comando         |
| ----------- | ------------------- | ----------------------------------------------------------------------- | --------------- |
| Unitario    | `.spec.ts`          | `<capa>/tests/` (y `tests/` del módulo para el service)                 | `pnpm test`     |
| Propiedades | `.property.spec.ts` | `tests/` de la pieza (libs, mappers)                                    | `pnpm test`     |
| Integración | `.int-spec.ts`      | `repositories/tests/`: el repository contra SQLite en memoria, sin HTTP | `pnpm test:int` |
| e2e         | `.e2e-spec.ts`      | `test/e2e/<recurso>/`, un archivo por operación                         | `pnpm test:e2e` |
| Casos       | `.cases.ts`         | `tests/cases/` de la pieza, con el mismo nombre que su spec             | —               |

### 13.2. Estructura de un módulo

```
src/modules/<x>/
├── <x>.service.ts
├── tests/
│   ├── <x>.service.create.spec.ts
│   ├── <x>.service.update.spec.ts
│   └── support/                                # soporte de pruebas; producción no lo importa
│       ├── <x>.builder.ts                      # a<X>().withStatus(...).build()
│       └── <x>.mocks.ts                        # create<X>RepositoryMock(): jest.Mocked<…>
├── business/
│   ├── <x>.business.ts
│   └── tests/
│       ├── <x>.business.<regla>.spec.ts        # p. ej. calculate: tabla de decisión + límites
│       ├── <x>.business.transitions.spec.ts    # transición de estados
│       └── cases/                              # tablas de la matriz como datos para it.each
│           ├── <x>.business.<regla>.cases.ts
│           └── <x>.business.transitions.cases.ts
├── libs/tests/<cálculo>.lib.property.spec.ts
├── mappers/tests/<x>.mapper.spec.ts
└── repositories/tests/<x>.repository.int-spec.ts
```

Una integración agrega sus fixtures, tomados del contrato del proveedor (TD-R16):

```
src/integrations/{services,external}/<origen>/
└── tests/
    ├── <origen>.client.<capacidad>.spec.ts
    ├── <origen>.client.errors.spec.ts         # tabla de errores de la MS §8.4 (TD-R13)
    └── support/
        ├── fixtures/<recurso>.response.json
        └── <origen>.nock.ts                   # scopes de nock reutilizables
```

Un orquestador sigue el mismo esquema: `tests/<proceso>.orchestrator.<flujo>.spec.ts`, con un
archivo para las compensaciones.

En un mm, todo lo anterior vive dentro de `src/domains/<d>/`, sin cambios.

### 13.3. Soporte global y e2e

```
test/
├── e2e/
│   └── <recurso>/
│       ├── <recurso>.create.e2e-spec.ts
│       ├── <recurso>.list.e2e-spec.ts
│       ├── <recurso>.validation.e2e-spec.ts    # robustez del borde HTTP (TD-R07)
│       └── <recurso>.e2e-support.ts            # datos y semillas propios del recurso
├── support/
│   ├── create-test-app.ts                      # arma la app como main.ts, una sola vez
│   ├── test-env.ts                             # entorno con SQLite en memoria
│   ├── http.ts                                 # http(app).get/post/patch/delete(url, …, status)
│   └── envelope.ts                             # tipo del sobre y body<T>(response)
├── jest-e2e.json
└── jest-int.json
```

Los e2e llaman a la API con `http(app)`, que verifica el código y devuelve una `Promise` real. No se
hace `await` sobre el `Test` de supertest: es solo _thenable_ (Sonar S4123). Lo específico de un
recurso (su tipo de respuesta, sus semillas) va en `<recurso>.e2e-support.ts`, no en `test/support/`.

### 13.4. Convenciones

| Convención   | Regla                                                                                                                                       |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Tamaño       | Un spec que supera ~300 líneas se divide por comportamiento; una tabla de más de ~10 casos va a `cases/*.cases.ts`                          |
| Nombre       | `<pieza>.<comportamiento>.<tipo>.ts`; el `describe` nombra la técnica: `describe('valores límite: umbral de volumen')`                      |
| Datos        | Por builder de `tests/support/`; sin literales de entidad repetidos entre tests                                                             |
| Dobles       | Fábricas tipadas en `tests/support/`. Solo se simulan repository, clients y contratos de otros dominios; business, mapper y libs van reales |
| `beforeEach` | Solo arma el módulo de Nest; los datos de cada caso van en el caso                                                                          |
| Un `it`      | Un comportamiento; varios `expect` solo si verifican lo mismo                                                                               |
| Dependencias | `tests/support/` de un módulo no importa `tests/support/` de otro: si dos módulos comparten soporte, va a `test/support/`                   |

### 13.5. Alternativa descartada

Un árbol espejo (`test/unit/modules/<x>/business/…`) separa cada test de su código: al mover o extraer
un módulo hay que mover dos árboles, y en un mm la extracción de un dominio arrastraría sus tests
desde otro lugar. Contradice el objetivo de la guía del monolito de que extraer sea mover una carpeta.

## Referencias

- ISTQB, [Certified Tester Foundation Level v4.0](https://istqb.org/downloads/viewcategory/9.html),
  capítulo 4: técnicas de caja negra, caja blanca y basadas en la experiencia.
- [fast-check](https://fast-check.dev/docs/tutorials/setting-up-your-test-environment/property-based-testing-with-jest/):
  pruebas basadas en propiedades con Jest.
- [StrykerJS](https://stryker-mutator.io/docs/stryker-js/incremental/): pruebas de mutación y modo
  incremental.
