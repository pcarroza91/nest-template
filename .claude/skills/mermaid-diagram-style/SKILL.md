---
name: mermaid-diagram-style
description: >
  Estilo visual obligatorio para todo diagrama Mermaid (flowchart, sequenceDiagram, subgraph,
  diagramas de arquitectura, capas, flujos, dependencias o C4). Use when crear, editar,
  reescribir o revisar un diagrama Mermaid en cualquier proyecto o documento .md: aplica la
  paleta pastel por capa y componente (bootstrap, modules, integrations, orchestrator,
  controller, service, repository…) o por rol, bordes y texto fijos, flechas punteadas, esquinas redondeadas y prohibiciones en rojo, legible en tema claro y
  oscuro con fondo neutro.
---

# Estilo de diagramas Mermaid

Todo diagrama Mermaid que se cree o se modifique usa este estilo. Inspirado en una paleta pastel
estilo *design thinking*, sobre el fondo neutro del visor (sin pintar el fondo).

## Paleta por elemento (arquitectura modular)

En diagramas de la arquitectura de microservicio o monolito modular (ms-template, go-template,
zentime y similares), **cada capa y cada componente tiene su color**. Esta paleta tiene prioridad
sobre la paleta por rol.

Usa dos niveles de claridad para que los 18 colores se distingan entre sí aunque aparezcan juntos
(distancia mínima ΔE ≈ 10): las **capas** van más claras (L 90, intensidad 18) y los **componentes de
un módulo** algo más intensos (L 81, intensidad 30).

**Capas**

| Clase | Relleno | Color | Qué representa |
| --- | --- | --- | --- |
| `bootstrap` | `#c3e7ff` | azul | main, app.module, pipes, interceptores, filtros globales, rutas, Swagger |
| `health` | `#b6ecf3` | celeste | probes, liveness, readiness |
| `modules` | `#efe2c0` | arena | un módulo o dominio visto como un todo, `src/modules` |
| `orchestrator` | `#ffd7dd` | rosa | `orchestrator/`, procesos de varios pasos, pasos de una migración |
| `integrations` | `#f9d9f4` | rosado lila | `integrations/`, clients hacia otros servicios o dominios |
| `public` | `#e0e0ff` | lavanda | `public/`, contratos, modelos públicos, esquemas de eventos |
| `common` | `#beecdd` | verde agua | `common/`, `Shared/`, excepciones, sobre de respuesta, guards, bus de eventos |
| `config` | `#d5e8c8` | verde | `config/`, entorno, logger, perfiles dev/qa/prod |
| `external` | `#ffd9cb` | salmón | clientes (web, móvil), otros servicios, API externas |
| `infra` | `#ded6ce` | gris cálido | gateway, base de datos, schema, broker, Docker, K8s, archivos del repo |

**Componentes de un módulo**

| Clase | Relleno | Color | Qué representa |
| --- | --- | --- | --- |
| `controller` | `#9cceff` | azul intenso | controller, handler, Form Request, rutas de un módulo |
| `service` | `#cdc2fa` | violeta | service del módulo y service de otro módulo |
| `business` | `#eac393` | ocre | business, reglas |
| `libs` | `#c5cf96` | oliva | libs, cálculo puro |
| `repository` | `#9ad7b1` | verde | repository, consultas |
| `entity` | `#76d9db` | turquesa | entidades, modelo ORM |
| `mapper` | `#f8b6d8` | rosa | mappers |
| `models` | `#ffb6b3` | coral | models, DTOs, enums, interfaces, decoradores de DTO |

**Comunes**

| Clase | Relleno | Uso |
| --- | --- | --- |
| `decision` | `#eeeae4` | rombos de decisión, y solo rombos |
| `main` | `#efe2c0`, borde 3px | el sistema protagonista ("Microservicio") |
| `system` | sin relleno, borde `#494238` 3px | subgraph del sistema principal |
| `pkg` | sin relleno, borde `#8a857d` punteado | cualquier otro subgraph |
| `bad` | sin relleno, borde rojo punteado | lo prohibido |

**Estados** (niveles de log, resultados, semáforos). Solo cuando el diagrama distingue un estado
bueno, de advertencia y de error; nunca para capas ni componentes:

| Clase | Relleno | Color | Uso |
| --- | --- | --- | --- |
| `info` | `#c3e7b4` | verde | INFO, éxito, 2xx, estado sano |
| `warn` | `#f9dd97` | amarillo | WARN, 4xx, degradado |
| `error` | `#ffb7b7` | rojo pastel | ERROR, 5xx, caído |

```
    classDef info fill:#c3e7b4,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef warn fill:#f9dd97,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef error fill:#ffb7b7,stroke:#494238,stroke-width:2px,color:#3c4747
```

`error` es un relleno pastel y no compite con el rojo `#dc2626`, que sigue reservado para las
prohibiciones. Es casi igual a `models`, así que no se usan los dos en el mismo diagrama.

```
    classDef bootstrap fill:#c3e7ff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef health fill:#b6ecf3,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef modules fill:#efe2c0,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef orchestrator fill:#ffd7dd,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef integrations fill:#f9d9f4,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef public fill:#e0e0ff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef common fill:#beecdd,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef config fill:#d5e8c8,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef external fill:#ffd9cb,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef infra fill:#ded6ce,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef controller fill:#9cceff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef service fill:#cdc2fa,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef business fill:#eac393,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef libs fill:#c5cf96,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef repository fill:#9ad7b1,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef entity fill:#76d9db,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef mapper fill:#f8b6d8,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef models fill:#ffb6b3,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef decision fill:#eeeae4,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef main fill:#efe2c0,stroke:#494238,stroke-width:3px,color:#3c4747
    classDef system fill:transparent,stroke:#494238,stroke-width:3px
    classDef pkg fill:transparent,stroke:#8a857d,stroke-width:1.5px,stroke-dasharray:5 4
    classDef bad fill:transparent,stroke:#dc2626,stroke-width:2px,stroke-dasharray:4 3
    linkStyle default stroke-dasharray:6 4
```

**Diagramas de secuencia.** Mermaid no colorea participantes sueltos, solo bandas `box`: la banda
lleva el color de la **capa** (un módulo completo va en `modules`), con transparencia 0.6:

| Capa | `box` |
| --- | --- |
| `bootstrap` | `rgba(195,231,255,0.6)` |
| `health` | `rgba(182,236,243,0.6)` |
| `modules` | `rgba(239,226,192,0.6)` |
| `orchestrator` | `rgba(255,215,221,0.6)` |
| `integrations` | `rgba(249,217,244,0.6)` |
| `public` | `rgba(224,224,255,0.6)` |
| `common` | `rgba(190,236,221,0.6)` |
| `config` | `rgba(213,232,200,0.6)` |
| `external` | `rgba(255,217,203,0.6)` |
| `infra` | `rgba(222,214,206,0.6)` |

Si una banda "externo" solo contiene la base de datos, va en `infra`.

## Paleta front (Angular)

Para diagramas de una aplicación Angular (zentime-app y similares: `app`, `features`, `core`,
`shared`). Reusa los mismos colores de la paleta por elemento, con nombres del front. Mismos dos
niveles: capas claras y piezas de una feature más intensas.

**Capas**

| Clase | Relleno | Qué representa |
| --- | --- | --- |
| `app` | `#c3e7ff` | app.config, app.routes, arranque y providers |
| `features` | `#efe2c0` | una feature vista como un todo |
| `core` | `#f9d9f4` | data-api, http, auth, session, layout, theme, i18n, ui-domain |
| `shared` | `#beecdd` | shared/ui, Confirm/Notify, material, libs y models compartidos |
| `external` | `#ffd9cb` | API, usuario, otros servicios |
| `infra` | `#ded6ce` | base de datos, localStorage, archivos JSON (cilindros) |

**Piezas de una feature**

| Clase | Relleno | Qué representa |
| --- | --- | --- |
| `routes` | `#9cceff` | `*.routes.ts`, rutas |
| `page` | `#76d9db` | page, componente raíz conectado, shell |
| `container` | `#9ad7b1` | containers (subpáginas) |
| `dialog` | `#f8b6d8` | dialogs |
| `form` | `#ffb6b3` | forms |
| `component` | `#eac393` | componente presentacional |
| `store` | `#cdc2fa` | store, state/ |
| `service` | `#c5cf96` | service de orquestación |
| `libs` | `#e0e0ff` | libs, mappers, models, archivos `.ts`/`.html`/`.scss`, SCSS de temas |

- Pieza "nueva" que el texto quiere destacar: misma clase con borde de 3px (`componentNew`,
  `storeNew`, `serviceNew`).
- Grupos con ciclo prohibido: subgraph `bad`, flechas del ciclo en rojo.
- Secuencias: como casi todo es `features`, las bandas `box` van por **pieza** (Page, Service,
  Store, Dialog…) o capa (`core`, `shared`, externo), con el color de la tabla a 0.6.
- `stateDiagram` de una carga: `Contenido` `info`, `Vacío` `warn`, `Error` `error`; `Cargando` sin
  clase.

## Paleta por rol (respaldo)

Para diagramas que **no** son de esta arquitectura (un flujo de negocio, un proceso, otro
sistema), se usa la paleta por rol.

Cada nodo tiene **un rol**; el rol decide el color. Nunca se elige un color por gusto.

| Clase      | Relleno   | Color      | Rol                               | Ejemplos                                                                  |
| ---------- | --------- | ---------- | --------------------------------- | ------------------------------------------------------------------------- |
| `entry`    | `#bce1ff` | azul       | Entrada al sistema o al proceso   | bootstrap, main, gateway, balanceador, controller, handler, health, rutas |
| `domain`   | `#fde0a3` | amarillo   | Lógica de negocio del dominio     | modules, service, business, repository, mapper, entidades, módulo         |
| `flow`     | `#f4d0e6` | rosado     | Coordinación y salida             | orchestrator, integrations, client, bus de eventos, pasos de un proceso   |
| `contract` | `#ded5fe` | lavanda    | Lo que un dominio ofrece a otros  | `public/`, contratos, modelos públicos, esquemas de eventos               |
| `shared`   | `#d2e7e4` | verde agua | Transversal, sin dominio          | common, Shared, config, libs, middleware, logger                          |
| `ext`      | `#f6c1b2` | salmón     | Fuera del proceso                 | otros servicios, base de datos, broker, usuario, navegador, API externa   |
| `decision` | `#eeeae4` | gris claro | Rombo de decisión                 | `{"¿…?"}`: solo esa forma                                                 |
| `ok`       | `#cbe8bf` | verde      | Reserva: resultado exitoso/estado | solo cuando el diagrama distingue éxito de fallo                          |
| `bad`      | sin color | rojo       | Lo prohibido o el anti-patrón     | nodo de ejemplo incorrecto (borde rojo punteado)                          |

La paleta tiene la misma claridad (L ≈ 88) e intensidad baja en todos los tonos, para que se vean de
la misma familia. Solo hay un naranjo de uso frecuente (`ext`); los demás roles van en tonos
distintos. Un color nuevo se agrega con esa misma claridad y distinto tono, nunca más saturado.

Comunes a todas las clases con relleno:

- Borde `#494238`, 2px. El nodo principal del diagrama puede ir a 3px.
- Texto `#3c4747`, siempre fijado con `color:`: así el texto se lee en tema claro y oscuro.

## Bloque de estilos

Copiar al final de cada `flowchart` y declarar solo las clases que el diagrama usa:

```
    classDef entry fill:#bce1ff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef domain fill:#fde0a3,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef flow fill:#f4d0e6,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef contract fill:#ded5fe,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef shared fill:#d2e7e4,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef ext fill:#f6c1b2,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef decision fill:#eeeae4,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef ok fill:#cbe8bf,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef bad fill:transparent,stroke:#dc2626,stroke-width:2px,stroke-dasharray:4 3
    classDef pkg fill:transparent,stroke:#8a857d,stroke-width:1.5px,stroke-dasharray:5 4
    classDef main fill:#fde0a3,stroke:#494238,stroke-width:3px,color:#3c4747
    classDef system fill:transparent,stroke:#494238,stroke-width:3px
    linkStyle default stroke-dasharray:6 4
```

- `main`: el nodo que representa el sistema protagonista del diagrama (por ejemplo, "Microservicio"
  en un diagrama de contexto). Uno por diagrama, como máximo.
- `system`: el `subgraph` que representa el sistema principal (por ejemplo, el proceso del monolito).
- Los rombos de decisión `{"…"}` llevan siempre `decision`, y `decision` solo se usa en rombos.

## Reglas

**Nodos**

1. Forma redondeada `ID("…")` para todo nodo de rol. Cilindro `ID[("…")]` solo para almacenes (BD,
   schema, cola). Rombo `ID{"…"}` solo para decisiones.
2. Título en negrita y detalle en líneas cortas: `("<b>modules</b><br/>una carpeta por capacidad")`.
3. Estereotipos opcionales en la primera línea: `«component»`, `«package»`.
4. Todo nodo tiene clase. Un nodo sin clase es un error del diagrama.
5. Pasos de un proceso o etapas de un pipeline (build, extracción, migración) usan `flow`. Resultados
   de un error que el sistema maneja no son prohibiciones: usan el rol de la pieza que los produce.

**Agrupaciones**

6. `subgraph` sin relleno y con la clase `pkg` (borde gris punteado). Agrupa, no compite con las cajas.
   Vale también cuando el subgraph es un componente, page o dialog que contiene otras cajas: nunca
   lleva el color de su pieza, solo `pkg`.
7. Si el subgraph representa el sistema principal, puede usar el borde `#494238` a 3px en vez de `pkg`.

**Flechas**

8. Todas punteadas con `linkStyle default stroke-dasharray:6 4`. No se fija su color: el tema del visor
   lo adapta y la flecha se ve en claro y oscuro.
9. Flecha sólida `-->` para dependencia o llamada; `-.->` para lo asíncrono o indirecto (eventos,
   "lo implementa"). Etiqueta corta en minúscula: `-- "usa" -->`.
10. Prohibición: flecha `-. "✗" .->` y en rojo con su índice, siempre la última línea de estilos:
   `linkStyle 7 stroke:#dc2626,stroke-width:2px,color:#dc2626` (varias: `linkStyle 6,7 …`). El rojo
   se reserva solo para esto.
11. No usar `==>` (gruesas) salvo para marcar el camino principal de un flujo, y como máximo uno.

**Diagramas de secuencia**

12. Agrupar participantes con `box` y el color del rol con transparencia 0.6:

| Rol      | `box`                     |
| -------- | ------------------------- |
| `entry`  | `rgba(188,225,255,0.6)`   |
| `domain` | `rgba(253,224,163,0.6)`   |
| `flow`   | `rgba(244,208,230,0.6)`   |
| `contract` | `rgba(222,213,254,0.6)` |
| `shared` | `rgba(210,231,228,0.6)`   |
| `ext`    | `rgba(246,193,178,0.6)`   |

13. Respuesta con `-->>`, llamada con `->>`, fallo con `--x`. Alternativas con `alt` / `else`.

**Fondo y tema**

14. Nunca se pinta el fondo ni se fija `theme`: el diagrama hereda el fondo neutro del visor.
15. No usar `rx`/`ry` en `classDef` (GitHub los ignora): lo redondeado viene de la forma `("…")`.

**Trazo a mano (opcional)**

16. Solo si el usuario lo pide, agregar al inicio:

```
---
config:
  look: handDrawn
---
```

Requiere Mermaid 11; en visores anteriores el diagrama se ve normal sin romperse.

**Listas de carpetas o nombres (mapa de repositorio)**

17. Cuando un subgraph lista elementos hermanos (módulos, carpetas de `common/`), cada uno va en su
    propio nodo con **solo su nombre** (`resource`, `auth`; no `resource/` ni «module»), sin flechas
    entre ellos. En un `flowchart LR` los nodos sin conexión del mismo rango se apilan en vertical:
    **no** poner `direction TB` dentro del subgraph (los dejaría en horizontal).
18. Espaciado compacto con frontmatter; `subGraphTitleMargin` evita que el título del subgraph pise
    la primera caja (Mermaid 11):

```
---
config:
  flowchart:
    nodeSpacing: 12
    subGraphTitleMargin:
      top: 4
      bottom: 14
---
```

19. Ancho igual para todas las cajas de la lista: Mermaid no tiene opción de ancho, así que se
    envuelve la etiqueta en un `span` de ancho fijo, dimensionado al nombre más largo (150px cubre
    unos 20 caracteres, p. ej. `permission-overrides`):

```
    MRES("<span style='display:inline-block;width:150px'>resource</span>")
    MAUTH("<span style='display:inline-block;width:150px'>auth</span>")
```

Funciona con `securityLevel: strict`. Si un visor elimina el `style`, las cajas vuelven a su ancho
natural sin romper el diagrama. Usarlo solo en listas, no en nodos con texto de varias líneas.

## Ejemplo de referencia

```mermaid
flowchart TB
    BOOT("<b>bootstrap</b><br/>main · app.module")
    MOD("<b>modules</b><br/>capacidades de dominio")
    ORCH("<b>orchestrator</b> (opcional)<br/>procesos de varios pasos")
    INT("<b>integrations</b><br/>única salida")
    COMMON("<b>common</b><br/>respuesta · excepciones")
    CONFIG("<b>config</b><br/>entorno validado")
    EXT("<b>otros servicios</b>")

    BOOT -- "registra" --> MOD
    BOOT -- "registra" --> ORCH
    ORCH -- "coordina" --> MOD
    MOD -- "pide datos" --> INT
    INT -- "HTTP" --> EXT
    MOD -- "usa" --> COMMON
    COMMON -. "enum de entornos" .-> CONFIG
    INT -. "✗" .-> MOD

    classDef entry fill:#bce1ff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef domain fill:#fde0a3,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef flow fill:#f4d0e6,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef shared fill:#d2e7e4,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef ext fill:#f6c1b2,stroke:#494238,stroke-width:2px,color:#3c4747
    class BOOT entry
    class MOD domain
    class ORCH,INT flow
    class COMMON,CONFIG shared
    class EXT ext
    linkStyle default stroke-dasharray:6 4
    linkStyle 7 stroke:#dc2626,stroke-width:2px,color:#dc2626
```

## Al modificar un diagrama existente

- Reemplazar sus `classDef` por las clases de este estilo y reasignar cada nodo según su rol.
- Convertir nodos `ID["…"]` a `ID("…")` salvo almacenes y decisiones.
- Recalcular los índices de `linkStyle` de las prohibiciones si cambió el orden de las flechas
  (el índice es la posición de la flecha, desde 0, en orden de declaración).
- No cambiar el contenido ni la estructura del diagrama al aplicar el estilo.

## Verificación antes de entregar

- [ ] Todo nodo tiene una clase de la paleta.
- [ ] Solo las prohibiciones están en rojo, y sus índices de `linkStyle` son correctos.
- [ ] No hay `theme`, colores de fondo ni color fijado en las flechas normales.
- [ ] Los `box` de secuencia usan los `rgba` de la tabla.
