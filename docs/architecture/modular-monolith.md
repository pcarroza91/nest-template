# Lineamientos de arquitectura de monolito modular (backend)

Arquitectura de referencia para un **monolito modular** (`mm-<nombre>`): un solo despliegue con
varios dominios.

> **Cada dominio se programa como si ya fuera un microservicio, aunque hoy viva en el mismo
> proceso.**

De ahí salen cuatro reglas:

1. Un dominio solo ve de otro lo que este **publica**.
2. Lo ajeno entra por **una sola puerta**: `integrations/`.
3. Un dominio **no comparte** tablas ni transacciones.
4. Toda regla importante la **verifica una máquina**.

La frontera entre dominios se trata como la frontera entre servicios, para que extraer un dominio
cambie conexiones, imports, infraestructura y datos, no las reglas de negocio ni los contratos
([§10](#10-extraer-un-dominio)).

Cada dominio se organiza como un microservicio de la
[guía del microservicio modular](modular-microservice.md). Esta guía agrega lo que ocurre **entre**
dominios y lo que cambia dentro de cada uno ([§2](#qué-cambia-respecto-del-microservicio)). Donde
ambas difieran, en un `mm-` manda esta.

> **Estado.** Estas son las directrices a cumplir. Parte de sus piezas y de sus verificaciones
> automáticas todavía no existe en el template: ver [§12](#12-pendientes).

> **MS §x** remite a la sección x de la [guía del microservicio modular](modular-microservice.md).
> **§x** sin prefijo remite a esta guía.

## 1. Contexto

```mermaid
flowchart LR
    subgraph PUB["«zone» Red pública"]
        C(["Cliente<br/>web · móvil · backoffice"])
    end
    GW("«component»<br/>API Gateway")
    subgraph INT["«zone» Red interna"]
        UP("«component»<br/>Servicios que lo consumen")
        MM("«component»<br/>Monolito modular<br/>un proceso · varios dominios")
        DOWN("«component»<br/>Servicios que consume<br/>incluye ms- extraídos")
        subgraph DB["«component» Base de datos"]
            S1[("tablas<br/>dominio A")]
            S2[("tablas<br/>dominio B")]
        end
    end
    EXTS("«component»<br/>Servicios externos<br/>fuera de nuestra infraestructura")

    C -- "HTTPS + token" --> GW
    GW -- "/api/&lt;dominio&gt;/v1/…" --> MM
    UP -- "/api/&lt;dominio&gt;/v1/… · mTLS" --> MM
    MM -- "integrations/internal · HTTP" --> DOWN
    MM -- "integrations/external · HTTPS" --> EXTS
    DOWN -. "eventos, nunca HTTP de vuelta" .-> MM
    MM -- "cada dominio, sus tablas" --> S1
    MM --> S2

    classDef external fill:#ffd9cb,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef infra fill:#ded6ce,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef main fill:#efe2c0,stroke:#494238,stroke-width:3px,color:#3c4747
    classDef pkg fill:transparent,stroke:#8a857d,stroke-width:1.5px,stroke-dasharray:5 4
    class C,UP,DOWN,EXTS external
    class GW,S1,S2 infra
    class MM main
    class PUB,INT,DB pkg
    linkStyle default stroke-dasharray:6 4
```

- **Un proceso, un despliegue, varios dominios.** Hacia afuera es un solo servicio que expone la API
  de cada dominio.
- **Una base de datos, tablas propias por dominio** ([§9](#9-datos-y-consistencia)). Ningún dominio
  lee las tablas de otro.
- **Las rutas llevan el dominio:** `/api/<dominio>/v1/…`. Así, al extraer un dominio, el gateway
  solo redirige su prefijo al nuevo `ms-` ([§10](#10-extraer-un-dominio)).
- **Una sola `/health`** para todo el proceso, fuera del prefijo y de la versión de la API.
- **Entre dominios del mismo proceso no hay HTTP:** se comunican por contratos en proceso
  ([§5](#5-contratos-públicos)) y eventos en memoria. Solo lo que está fuera del proceso se llama por
  HTTP, siempre desde `integrations/`: desde `internal/` los servicios propios (incluidos los
  dominios ya extraídos) y desde `external/` los de terceros
  ([§6](#6-integraciones-la-única-entrada-de-lo-ajeno)).
- Con un mismo servicio propio, la llamada síncrona va en un solo sentido y la vuelta, por eventos,
  igual que en la [MS §2](modular-microservice.md#2-contexto).

### Comunicación de un vistazo

Dentro del dominio, directo; fuera del dominio, por `integrations/`, que está en la raíz de cada
dominio y nunca dentro de un módulo.

| #   | Necesito algo de…                                           | Cómo me comunico                       | Carpeta                              |
| --- | ----------------------------------------------------------- | -------------------------------------- | ------------------------------------ |
| 1   | Mi propio módulo                                            | Service → repository, business, mapper | Ninguna                              |
| 2   | Otro módulo de mi dominio                                   | Inyecto su service exportado           | Ninguna                              |
| 3   | Otro dominio del mismo monolito                             | Su contrato de `public/`, en memoria   | `integrations/domains/<dominio>/`    |
| 4   | Un microservicio nuestro, desplegado aparte                 | Client HTTP                            | `integrations/internal/<dominio>/`   |
| 5   | Un servicio de un tercero, fuera de nuestra infraestructura | Client HTTP                            | `integrations/external/<proveedor>/` |

Cuándo usar un evento en vez de una llamada está en [§9.3](#93-eventos); cuándo orquestar, en
[§7](#7-orquestación-entre-dominios).

## 2. Modelo conceptual

| Concepto             | Qué es                                                                                                                                                                      | Dónde vive                                                       | Obligatorio                     |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------- |
| **Dominio**          | Contexto de negocio dueño de sus módulos, sus datos y sus contratos.                                                                                                        | `domains/<d>/`                                                   | Sí                              |
| **Módulo**           | Una capacidad del dominio, con la anatomía de la [MS §4](modular-microservice.md#4-anatomía-de-un-módulo) y sus propios endpoints HTTP.                                     | `domains/<d>/modules/<x>/`                                       | Sí                              |
| **Contrato público** | Lo que el dominio **ofrece** a otros dominios: una `abstract class` por capacidad y sus modelos. Solo definiciones.                                                         | `domains/<d>/public/`                                            | Cuando otro dominio lo necesita |
| **Cableado**         | El module que vincula cada contrato con el service que lo implementa.                                                                                                       | `domains/<d>/<d>-contracts.module.ts`                            | Cuando hay contratos            |
| **Integración**      | El **único punto** por el que el dominio consume algo de afuera: otro dominio del monolito (`domains/`), un microservicio nuestro (`internal/`) o un tercero (`external/`). | `domains/<d>/integrations/{domains,internal,external}/<origen>/` | Cuando consume algo de afuera   |
| **Orquestador**      | Coordina un proceso con varios dueños y pasos que deshacer.                                                                                                                 | `domains/<d>/orchestrator/<proceso>/`                            | No                              |
| **Evento**           | Hecho ya ocurrido. Si sale del dominio, su esquema es parte del contrato público.                                                                                           | `public/events/` (sale) o `modules/<x>/events/` (interno)        | No                              |

### Qué cambia respecto del microservicio

Las [MS §4 a §11](modular-microservice.md#4-anatomía-de-un-módulo) se aplican dentro de cada dominio,
salvo en estos puntos:

| Tema                           | Microservicio            | Monolito modular                                                | Dónde                                               |
| ------------------------------ | ------------------------ | --------------------------------------------------------------- | --------------------------------------------------- |
| Orígenes de una integración    | `internal/`, `external/` | Se agrega `domains/`                                            | [§6](#6-integraciones-la-única-entrada-de-lo-ajeno) |
| Base HTTP de las integraciones | Según la guía MS         | Una sola para todo el proceso, en `src/common/integration/`     | [§6](#6-integraciones-la-única-entrada-de-lo-ajeno) |
| Errores de lo consumido        | Tabla de la MS §8.4      | La misma, ajustada para que memoria y HTTP se comporten igual   | [§5](#errores)                                      |
| Rutas                          | `/api/v1/…`              | `/api/<dominio>/v1/…`, un OpenAPI por dominio                   | [§4](#rutas)                                        |
| Datos                          | Una base propia          | Una base compartida; tablas, migraciones y conexión por dominio | [§9.1](#91-datos)                                   |
| Transacciones                  | Locales al servicio      | Locales a un dominio                                            | [§9.2](#92-transacciones)                           |
| Eventos                        | `modules/<x>/events/`    | Los que salen del dominio van en `public/events/`               | [§9.3](#93-eventos)                                 |

## 3. Capas

El monolito tiene capas en **dos niveles**: las del **proceso**, compartidas por todos los dominios,
y las de **cada dominio**, que son las de la [MS §3](modular-microservice.md#3-capas) más `public` y
los dos modules de la raíz del dominio.

```mermaid
flowchart TB
    BOOT("<b>bootstrap</b><br/>main · app.module<br/>pipes · interceptor · filtro · seguridad")
    HEALTH("<b>health</b><br/>probes del proceso")
    subgraph DA["«package» dominio A · consume"]
        ORCH("<b>orchestrator</b> (opcional)<br/>procesos de varios pasos")
        MOD("<b>modules</b><br/>capacidades del dominio")
        INTG("<b>integrations</b><br/>domains · internal · external<br/>única entrada de lo ajeno")
    end
    subgraph DB2["«package» dominio B · ofrece"]
        WIRE("<b>contracts.module</b><br/>contrato → service")
        PUBL("<b>public</b><br/>contratos · modelos · eventos")
        MODB("<b>modules</b>")
    end
    COMMON("<b>common</b><br/>respuesta · excepciones · contexto<br/>transacciones · eventos · base HTTP")
    CONFIG("<b>config</b><br/>entorno validado · conexiones · logger")
    EXT("«component»<br/>servicio externo<br/>tercero")
    SINT("«component»<br/>servicio interno<br/>fuera del proceso")

    BOOT -- "registra el &lt;d&gt;-domain.module" --> DA
    BOOT -- "registra" --> DB2
    BOOT -- "registra" --> HEALTH
    BOOT -- "configura con" --> CONFIG
    ORCH -- "coordina" --> MOD
    ORCH -- "usa" --> INTG
    MOD -- "pide lo ajeno" --> INTG
    INTG -- "domains · tipos y contratos" --> PUBL
    INTG -- "domains · importa" --> WIRE
    WIRE -- "usa sus services" --> MODB
    MODB -- "implementa" --> PUBL
    INTG -- "external · HTTPS" --> EXT
    INTG -- "internal · HTTP" --> SINT
    MOD -- "usa" --> COMMON
    MODB -- "usa" --> COMMON
    COMMON -. "solo el enum de entornos" .-> CONFIG
    MOD -. "✗" .-> MODB

    classDef bootstrap fill:#c3e7ff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef health fill:#b6ecf3,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef modules fill:#efe2c0,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef orchestrator fill:#ffd7dd,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef integrations fill:#f9d9f4,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef public fill:#e0e0ff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef common fill:#beecdd,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef config fill:#d5e8c8,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef external fill:#ffd9cb,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef pkg fill:transparent,stroke:#8a857d,stroke-width:1.5px,stroke-dasharray:5 4
    class BOOT bootstrap
    class HEALTH health
    class MOD,MODB modules
    class ORCH orchestrator
    class INTG integrations
    class PUBL,WIRE public
    class COMMON common
    class CONFIG config
    class EXT,SINT external
    class DA,DB2 pkg
    linkStyle default stroke-dasharray:6 4
    linkStyle 16 stroke:#dc2626,stroke-width:2px,color:#dc2626
```

| Nivel   | Capa                   | Responsabilidad                                                                                                    | Puede depender de                                                                                                | No depende de                                   |
| ------- | ---------------------- | ------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Proceso | `bootstrap`            | Arrancar, aplicar lo transversal (seguridad, validación, sobre, errores) y registrar cada `<d>-domain.module`.     | los dominios, `health`, `common`, `config`                                                                       | —                                               |
| Proceso | `health`               | Informar si el proceso y sus dependencias responden. Una sola para todo el monolito.                               | `common`                                                                                                         | los dominios                                    |
| Proceso | `common`               | Piezas transversales sin dominio: sobre, excepciones, paginación, guards, contexto, transacciones, eventos y HTTP. | `config` (solo el enum de entornos)                                                                              | los dominios                                    |
| Proceso | `config`               | Leer y validar el entorno; construir las conexiones a BD y el logger.                                              | —                                                                                                                | los dominios, `common`                          |
| Dominio | `<d>-domain.module`    | Componer el dominio y sus rutas.                                                                                   | sus `modules/` y `orchestrator/`                                                                                 | otro dominio                                    |
| Dominio | `<d>-contracts.module` | Vincular cada contrato con el service que lo implementa y exportarlo.                                              | sus `modules/` y su `public/`                                                                                    | otro dominio; `orchestrator`                    |
| Dominio | `<d>-database.module`  | Crear la conexión del dominio y proveer su `<D>Transaction` ([§9.2](#92-transacciones)).                           | `common`, `config`                                                                                               | otro dominio                                    |
| Dominio | `public`               | Declarar lo que el dominio ofrece: contratos, modelos y eventos. Sin lógica ni cableado.                           | solo su propio `public/`                                                                                         | todo lo demás                                   |
| Dominio | `modules`              | Implementar cada capacidad.                                                                                        | su `public/`, sus `integrations/`, `common`, contrato público de otro módulo, `<d>-database` y `<d>.transaction` | otro dominio; `orchestrator`; `config` directo  |
| Dominio | `orchestrator`         | Coordinar un proceso de varios pasos del dominio dueño.                                                            | services exportados de sus módulos, sus `integrations/`, su `public/`, `common`                                  | otro dominio; otro orquestador                  |
| Dominio | `integrations`         | Única entrada de lo ajeno.                                                                                         | `common`, `ConfigService`; en `domains/<o>/`, además `public/` y `<o>-contracts.module` de ese dominio `<o>`     | `modules/` ni `orchestrator/` de ningún dominio |

- Las capas del proceso no conocen ningún dominio: si algo de `common/` necesita uno, no es de
  `common/`.
- Entre módulos del **mismo** dominio no hay integración: se usa el contrato público del otro
  módulo, como en la [MS §6.1](modular-microservice.md#61-dependencias-entre-módulos).

## 4. Estructura

```
architecture/
└── domains.json                          # manifiesto: qué dominio depende de cuál (§8)
openapi/
└── academic.yaml                         # un contrato HTTP por dominio
src/
├── domains/
│   ├── academic/
│   │   ├── academic-domain.module.ts     # compone el dominio y sus rutas
│   │   ├── academic-contracts.module.ts  # contrato → service
│   │   ├── academic-database.module.ts   # conexión del dominio (§9.2)
│   │   ├── academic.transaction.ts       # transacciones del dominio (§9.2)
│   │   ├── public/                       # solo definiciones
│   │   │   ├── contracts/                # un contrato por capacidad
│   │   │   ├── models/                   # tipos de los contratos: serializables
│   │   │   ├── events/                   # esquemas de los eventos que salen
│   │   │   └── index.ts
│   │   ├── modules/                      # anatomía de la MS §4 (+ listeners/ · jobs/)
│   │   ├── orchestrator/                 # opcional: §7
│   │   ├── integrations/                 # todo lo que consume de afuera: §6
│   │   │   ├── domains/identity/         # otro dominio del monolito (en proceso)
│   │   │   ├── internal/billing/         # microservicio nuestro (HTTP)
│   │   │   └── external/mailer/          # servicio de un tercero (HTTP)
│   │   └── migrations/                   # solo sus tablas
│   └── enrollment/
│       └── …
├── common/                               # compartido, sin dominio
│   ├── context/                          # requestId y actor
│   └── integration/                      # base HTTP
├── config/
└── app.module.ts                         # importa los <d>-domain.module
```

- Cada dominio nace con `orchestrator/` e `integrations/` (`domains/`, `internal/`, `external/`),
  vacías y con un `.gitkeep`. Cada origen se crea con la primera dependencia hacia él.
- `public/` y `<d>-contracts.module.ts` nacen cuando hacen falta: un dominio que nadie consume ni
  publica eventos no los tiene.

### Rutas

`RouterModule` aporta el dominio y cada controller declara su versión. No se usa `enableVersioning`.
`children` lista **cada module que declara controllers**, sea de un módulo o de un orquestador: el
prefijo no se hereda a los modules importados.

```ts
// domains/academic/academic-domain.module.ts
RouterModule.register([{ path: 'academic', children: [CourseModule, ClosingProcessModule] }]);

// domains/academic/modules/course/course.controller.ts
@Controller('v1/courses') // → /api/academic/v1/courses
```

Cada dominio documenta su API en `openapi/<dominio>.yaml`.

## 5. Contratos públicos

Un contrato es la lista de cosas que un dominio promete hacer. Lo **declara quien ofrece la
capacidad**, en su `public/`, y lo **implementa el service del módulo dueño**. No hay una clase
intermedia que solo reenvíe.

Tiene dos tipos de operación:

- **Consulta:** pregunta y no cambia nada (`getCourses`).
- **Comando:** cambia algo (`reserve`).

```ts
// domains/academic/public/contracts/seats.contract.ts
export abstract class SeatsContract {
  abstract reserve(command: ReserveSeat): Promise<void>;
  abstract release(command: ReleaseSeat): Promise<void>; // deshace reserve
}

// domains/academic/public/models/reserve-seat.ts
export interface ReserveSeat {
  operationId: string; // identifica este intento
  sectionId: string;
}

// domains/academic/modules/section/section.service.ts
@Injectable()
export class SectionService implements SeatsContract {
  // …
}

// domains/academic/academic-contracts.module.ts
@Module({
  imports: [SectionModule],
  providers: [{ provide: SeatsContract, useExisting: SectionService }],
  exports: [SeatsContract],
})
export class AcademicContractsModule {}
```

**Forma**

- **Uno por capacidad**, no uno por dominio (`CoursesContract`, `SeatsContract`). Si un contrato
  junta operaciones de agregados distintos, se divide.
- **El token es la `abstract class`.** El consumidor inyecta el contrato y usa sus modelos; nunca
  `SectionService`. Los recibe a través de su integración.
- **`useExisting` reutiliza el service del módulo.** Si su firma no calza con el contrato sin
  deformarlo, un `<capacidad>.provider.ts` en el módulo dueño lo implementa traduciendo.
- **Los modelos públicos solo importan otros archivos de `public/`.** Nunca entidades, DTOs HTTP,
  enums privados ni clases de `common/` con comportamiento.

**Semántica: se diseña como si fuera remoto**

- Objetos planos y serializables (fechas en ISO, sin métodos, sin carga lazy, sin callbacks).
- Operaciones por lote (`getCourses(ids)`) y de granularidad gruesa. En proceso un `for` con
  `getCourse` es barato; extraído, son N llamadas HTTP.
- Una consulta por lote **omite los ids inexistentes**.
- **Todo comando es idempotente** y recibe un `operationId`: si llega dos veces, se aplica una. Por
  red se puede perder la respuesta y habrá que reintentar o deshacer sin saber qué pasó.
- **Todo comando usado en un proceso tiene su comando inverso**, que no falla si el original nunca
  se aplicó.
- Cada método declara qué errores puede lanzar.
- **Evolución aditiva.** Se agregan métodos y campos opcionales; no se cambian ni se quitan. Un
  cambio que rompe crea un contrato nuevo en paralelo (`SeatsContractV2`) y el anterior se marca
  `@deprecated` hasta que el manifiesto no muestre consumidores.

### Errores

Quien consume recibe lo mismo, venga de memoria o de la red. En proceso, las excepciones de
`common/` cruzan tal cual. Por HTTP, la integración las reconstruye con la
[tabla de la MS §8.4](modular-microservice.md#84-reglas), con estas precisiones:

| Situación                                                                           | Resultado                          |
| ----------------------------------------------------------------------------------- | ---------------------------------- |
| Un microservicio nuestro responde con un `code` (no existe, duplicado, regla rota…) | La misma excepción que en memoria  |
| Un tercero rechaza **las credenciales del sistema** (401 o 403)                     | 502: el problema no es del usuario |
| Caída, timeout o exceso de peticiones (429)                                         | 502, con el detalle solo en el log |

### Identidad y autorización

- `common/context/` guarda en cada operación el `requestId` y el **actor** (usuario o sistema).
- **El dueño autoriza.** El service que implementa el contrato aplica el alcance (tenant, permisos)
  con el actor del contexto, no solo los guards del controller: una llamada en proceso no pasa por
  esos guards y, al extraer el dominio, sí pasará por una autorización.
- Fuera de una petición (job, listener), el llamador declara de forma explícita que actúa como
  sistema.

## 6. Integraciones: la única entrada de lo ajeno

Todo lo que un dominio consume de afuera entra por `domains/<consumidor>/integrations/`, en la
carpeta que dice dónde está el origen:

- **`domains/<origen>/`:** **otro dominio del mismo monolito**, en memoria.
- **`internal/<origen>/`:** un **microservicio nuestro**, desplegado aparte, incluido un dominio ya
  extraído ([MS §8.1](modular-microservice.md#81-integraciones-estructura)).
- **`external/<origen>/`:** un servicio de un **tercero**, fuera de nuestra infraestructura
  ([MS §8.1](modular-microservice.md#81-integraciones-estructura)).

Los módulos y el orquestador importan solo desde el `index.ts` de la integración; nunca `public/` de
otro dominio ni un client HTTP de otra parte. Así hay una sola forma de consumir. Entre módulos del
mismo dominio no hay integración ([§3](#3-capas)).

```
domains/enrollment/integrations/
├── domains/                                 # otros dominios del monolito
│   └── academic/
│       ├── academic-integration.module.ts
│       └── index.ts                         # reexporta lo que se usa
├── internal/                                # microservicios nuestros
│   └── billing/                             # como en la MS §8.1
│       ├── billing-integration.module.ts
│       ├── billing.client.ts
│       ├── mappers/
│       ├── models/
│       └── index.ts
└── external/                                # terceros
    └── payments/                            # misma anatomía que internal/
```

La **base HTTP** (timeouts, cabeceras según el origen y traducción de errores) vive una sola vez en
`src/common/integration/` y solo la importan las integraciones.

| Origen                    | Carpeta     | Forma mínima                                                                                                            | Cuando cambia de lugar                                                             |
| ------------------------- | ----------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Otro dominio del monolito | `domains/`  | Un module que importa y reexporta `<Origen>ContractsModule`, sin clases, y un `index.ts`.                               | Al extraerse, pasa a `internal/<origen>/` e implementa el mismo contrato por HTTP. |
| Microservicio nuestro     | `internal/` | Module, client, mappers y models, con las reglas de la [MS §8](modular-microservice.md#8-integraciones-y-orquestación). | —                                                                                  |
| Servicio de un tercero    | `external/` | Module, client, mappers y models, con las reglas de la [MS §8](modular-microservice.md#8-integraciones-y-orquestación). | —                                                                                  |

```ts
// domains/enrollment/integrations/domains/academic/academic-integration.module.ts
@Module({ imports: [AcademicContractsModule], exports: [AcademicContractsModule] })
export class AcademicIntegrationModule {}

// domains/enrollment/integrations/domains/academic/index.ts
export { AcademicIntegrationModule } from './academic-integration.module';
export { SeatsContract, type ReserveSeat, type ReleaseSeat } from '@domains/academic/public';

// domains/enrollment/modules/enrollment/enrollment.service.ts
import { SeatsContract } from '../../integrations/domains/academic'; // nunca '@domains/academic/public'

// Ya extraído: la carpeta es integrations/internal/academic/ y el module cambia el binding
@Module({
  imports: [HttpModule.registerAsync(…)],
  providers: [{ provide: SeatsContract, useClass: SeatsHttpClient }],
  exports: [SeatsContract],
})
export class AcademicIntegrationModule {}
```

**Cuándo una integración hacia otro dominio agrega una clase**, además del module:

| Necesidad concreta                                                           | Qué agrega                                                                                                            |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Usar el contrato del otro dominio tal como viene.                            | Nada: el module reexporta el contrato.                                                                                |
| El modelo del otro dominio no calza con el propio y la traducción se repite. | `<origen>.client.ts` que inyecta el contrato y entrega tipos propios.                                                 |
| Una operación combina varios contratos del otro dominio.                     | `<origen>.client.ts` que los combina.                                                                                 |
| El otro dominio ya fue extraído.                                             | `<Capacidad>HttpClient` que implementa el **mismo contrato** por HTTP ([MS §8.4](modular-microservice.md#84-reglas)). |

- **El module y el `index.ts` que reexportan no son una capa que reenvía.** No tienen clases ni
  métodos: son el único lugar donde se decide si el origen está en proceso o es remoto y de dónde
  vienen sus tipos. Al extraer el origen, `index.ts` pasa a reexportar desde el paquete de
  contratos.
- **Una clase que solo reenvía métodos** sin traducir, combinar ni salir por HTTP no se crea.
- **Los eventos de otro dominio también entran por aquí.** El `index.ts` los reexporta desde
  `@domains/<origen>/public/events` y el listener importa desde la integración. Una integración que
  **solo escucha** no tiene module: solo el `index.ts`.
- **Una integración nunca contiene reglas de negocio** del dominio que consume y nunca importa sus
  `modules/` ni su `orchestrator/`.

**Leer datos de varios dominios.** Los combina el service que los consume, pidiendo por lote. Para
**filtrar u ordenar** por datos ajenos, el consumidor guarda una copia local actualizada por eventos.

## 7. Orquestación entre dominios

**Quién coordina** depende de cuántos dueños escriben y de si hay pasos que deshacer:

| Caso                                   | Quién coordina                               |
| -------------------------------------- | -------------------------------------------- |
| Se escribe en un solo lugar            | El service                                   |
| Se escribe local y luego se avisa      | Service y evento                             |
| Se escribe local y luego algo remoto   | Service; si falla, deshace o marca pendiente |
| Hay varios dueños y pasos que deshacer | Orquestador                                  |

Aquí «remoto» incluye un comando de otro dominio, aunque hoy viaje en memoria.

Un orquestador ([MS §8.6](modular-microservice.md#86-orquestación-de-procesos)) vive en el dominio
**dueño del proceso** y usa contratos de otros dominios a través de las integraciones de su dominio.
Registra el proceso antes de empezar y anota su estado, a través de un módulo de su dominio:

```ts
const process = await this.requests.start(dto); // queda registrado
try {
  await this.seats.reserve({ operationId: process.id, sectionId: dto.sectionId });
  const result = await this.enrollments.create(process.id, dto);
  await this.requests.complete(process.id);
  return result;
} catch (error) {
  await this.compensate(process.id, dto); // libera; si falla, queda pendiente
  throw error;
}
```

Además de las reglas de la MS §8.6:

- **Cada paso es idempotente** y cada paso que cambia otro dominio tiene su compensación en el
  dominio dueño.
- **Un job retoma los procesos inconclusos** (por ejemplo, tras una caída) y los termina o los
  deshace. Con varias réplicas, toma cada registro en exclusiva.
- **Los contratos los implementan services o providers, nunca orquestadores.** Así ningún dominio
  puede llamar al orquestador de otro y no se forman cadenas de orquestadores entre dominios.
- **Lo que no necesita respuesta inmediata va por evento**, no como un paso más del orquestador.

## 8. Dependencias entre dominios y ciclos

Entre dominios hay tres tipos de dependencia, con riesgos distintos:

| Tipo            | Ejemplo                                      | Riesgo si forma un ciclo                                               | Regla                                                 |
| --------------- | -------------------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------- |
| **Estructural** | `enrollment` importa contratos de `academic` | No se puede compilar, probar ni extraer un dominio sin el otro.        | DAG obligatorio; `public/events/` es la excepción     |
| **Síncrona**    | `enrollment` llama a `SeatsContract`         | Recursión entre dominios; al extraer, latencia y fallos en cascada.    | DAG obligatorio                                       |
| **Asíncrona**   | `academic` escucha un evento de `enrollment` | Bucles de eventos que se realimentan; consistencia que nunca converge. | Ciclos de eventos solo si están declarados y terminan |

Un ciclo no es un deadlock por sí mismo; lo que produce es acoplamiento: dos dominios que solo
pueden cambiar, desplegarse y extraerse juntos.

Un evento sí puede ir en sentido contrario a una llamada porque `public/events/` es una **hoja**:
contiene solo tipos y constantes, y no importa nada fuera de `public/events/` de su dominio.

```mermaid
flowchart LR
    EN("enrollment") -- "llama" --> AC("academic")
    EN -- "llama" --> ID("identity")
    AC -- "llama" --> ID
    AC -- "llama" --> CF("configuration")
    EN -. "evento" .-> AC
    AC -. "✗ llamada" .-> EN

    classDef modules fill:#efe2c0,stroke:#494238,stroke-width:2px,color:#3c4747
    class EN,AC,ID,CF modules
    linkStyle default stroke-dasharray:6 4
    linkStyle 5 stroke:#dc2626,stroke-width:2px,color:#dc2626
```

**Manifiesto.** Las dependencias permitidas se declaran en `architecture/domains.json`. Una
dependencia nueva es un cambio del manifiesto, revisado como cualquier otro:

```json
{
  "identity": { "calls": [], "subscribes": [] },
  "configuration": { "calls": [], "subscribes": [] },
  "academic": { "calls": ["identity", "configuration"], "subscribes": ["enrollment"] },
  "enrollment": { "calls": ["academic", "identity"], "subscribes": [] }
}
```

| Declaración  | Significa                          | Permite importar del otro dominio        |
| ------------ | ---------------------------------- | ---------------------------------------- |
| `calls`      | «Te pido cosas y espero respuesta» | Contratos, modelos y su contracts module |
| `subscribes` | «Escucho lo que avisas»            | Solo `public/events/`                    |

**Verificación** (`pnpm arch:check`, obligatorio para integrar). Esto es lo que debe comprobar; qué
parte ya está automatizada está en [§11](#11-gobierno):

1. **dependency-cruiser**, con reglas generadas desde el manifiesto:
   - solo `integrations/domains/` importa otro dominio, y solo lo que su declaración permite;
   - `public/` solo importa `public/` de su dominio, y `public/events/` solo `public/events/`;
   - `modules/` no importa `orchestrator/`; un orquestador no importa otro orquestador;
   - sin imports circulares (`no-circular`) en todo `src/`.
2. **Grafo del manifiesto:** `calls` debe ser acíclico, incluidos los ciclos indirectos (A → B → C →
   A). El script falla con el camino del ciclo.
3. **`forwardRef` prohibido** fuera de `common/` (regla de ESLint `no-restricted-syntax`): en Nest es
   la forma habitual de esconder un ciclo.
4. **Suscripciones:** cada evento de otro dominio que reexporta
   `integrations/domains/<origen>/index.ts` debe estar en su `subscribes`. Un ciclo en el grafo de
   eventos se rechaza salvo que el manifiesto lo marque con su condición de término.

Detectar ciclos de imports no basta: un binding o un evento puede crear una dependencia que el
grafo de imports no muestra. Por eso el manifiesto es la fuente y los imports se validan contra él.

**Si aparece un ciclo en `calls`**, en este orden:

1. La pieza que ambos necesitan baja a un tercer dominio o, si no tiene dominio, a `common/`.
2. Una de las direcciones pasa a evento, declarado en `subscribes`.
3. Si los dos dominios siempre cambian juntos, la frontera está mal trazada y se fusionan.

## 9. Datos y consistencia

### 9.1 Datos

1. Cada tabla lleva el **prefijo de su dominio** (`academic_courses`). Lo pone la conexión con
   `entityPrefix`; las entidades declaran el nombre sin prefijo.
2. Cada dominio tiene sus propias migraciones y su propia tabla de registro
   (`migrationsTableName: 'academic_migrations'`).
3. Entre dominios no hay FKs, relaciones del ORM ni joins. De otro dominio solo se guarda el id.
4. **Nunca `dropSchema` ni `dropDatabase` en una base compartida:** borran las tablas de todos los
   dominios.

### 9.2 Transacciones

1. **Una transacción nunca cruza dominios**, aunque compartan la base.
2. Cada dominio usa **su propia conexión** (un `DataSource` con nombre) a la misma base, para que la
   transacción de uno no pueda incluir a otro. Cuesta un grupo de conexiones por dominio.
3. Dentro de una transacción no se llama a contratos de otro dominio ni a servicios remotos.
4. Sin transacción común se usa **compensación**: si un paso falla, se deshacen los anteriores
   ([§7](#7-orquestación-entre-dominios)).
5. Un dominio no llama por HTTP a la API de otro dominio del mismo proceso: su integración usa el
   contrato en proceso.

```ts
// domains/academic/academic.transaction.ts: la base viene de common/
export class AcademicTransaction extends DomainTransaction {}

// domains/academic/academic-database.module.ts: lo importan los módulos del dominio
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      name: 'academic',
      // `name` va también en lo que devuelve la factory; sin él falla el cierre de la aplicación
      useFactory: () => ({ name: 'academic', entityPrefix: 'academic_' /* … */ }),
    }),
  ],
  providers: [
    {
      provide: AcademicTransaction,
      inject: [getDataSourceToken('academic')],
      useFactory: (dataSource: DataSource) => new AcademicTransaction('academic', dataSource),
    },
  ],
  exports: [AcademicTransaction],
})
export class AcademicDatabaseModule {}

// dentro de un repository
return this.tx.manager.getRepository(CourseEntity).findOneBy({ id });
```

**Acceso a la base**

- Los repositories acceden **solo por `tx.manager`**, que entrega la transacción en curso o la
  conexión del dominio. `@InjectRepository` queda fuera de la transacción y no se usa.
- Si se pide el `manager` de un dominio dentro de la transacción de otro, **falla con un error**. Así
  se detecta en ejecución el incumplimiento de la regla 3 cuando la llamada toca la base. No detecta
  llamadas HTTP.
- `health` comprueba **la conexión de cada dominio**, con los nombres tomados de `config/`. El ping
  sin indicar conexión falla porque no hay una por defecto.

**Grupos de conexiones**

- Cada dominio tiene el suyo: uno agotado no frena a los demás.
- El total es **dominios × tamaño del grupo × réplicas** y no puede superar las conexiones que admite
  la base. TypeORM usa 10 por grupo en PostgreSQL si no se configura otro valor.
- Cada conexión define un **tiempo máximo de espera** (`connectionTimeoutMillis` en PostgreSQL). Sin
  él, una consulta que pide otra conexión con el grupo agotado espera indefinidamente.

**Con SQLite** (desarrollo y pruebas)

- Una base **por dominio** (`:memory:` o un archivo cada uno). Con un archivo compartido, las
  escrituras de dos dominios chocan con `database is locked`.
- No aísla transacciones concurrentes de un mismo dominio: las pruebas de concurrencia necesitan el
  motor real.

### 9.3 Eventos

Un evento dice «esto ya pasó», por ejemplo `enrollment.enrollment.created`.

```ts
await this.tx.run(async () => {
  await this.repository.save(enrollment);
  await this.events.publish(enrollmentCreated(enrollment));
});
```

- `publish` se llama dentro de la transacción y **entrega solo si esta se confirma**. Si falla, no
  sale nada.
- La entrega es **en memoria**, detrás de una interfaz que permite cambiarla por un **outbox**
  (guardar el evento en una tabla, en la misma transacción, y enviarlo después) sin tocar los
  services.
- Mientras la entrega sea en memoria, un evento **se puede perder** si el proceso cae. No sirve para
  algo que no puede fallar.
- La entrega es asíncrona y **fuera del contexto de la transacción** que publicó. El fallo de quien
  escucha se registra y no afecta a quien emite.
- Todos los eventos llevan `id`, `name`, `version`, `occurredAt`, `requestId`, `actor` y `data`.
- Quien escucha usa `modules/<x>/listeners/`: es una entrada delgada, como un controller, que llama a
  su service. Los consumidores son idempotentes y descartan los `id` repetidos.
- Un evento que se usa solo dentro del dominio vive en `modules/<x>/events/`. Uno que sale del
  dominio vive en `public/events/`.

## 10. Extraer un dominio

```mermaid
flowchart TB
    A("1 · publicar public/<br/>como paquete de contratos") --> B("2 · copiar el dominio a ms-&lt;d&gt;<br/>con un endpoint por operación")
    B --> C("3 · exponer en el monolito<br/>lo que el dominio llamaba")
    C --> D("4 · en los consumidores<br/>integración HTTP del contrato")
    D --> E("5 · eventos al broker<br/>con outbox")
    E --> F("6 · mover sus tablas<br/>a una BD propia")
    F --> G("7 · el gateway envía<br/>/api/&lt;d&gt;/… al ms")

    classDef orchestrator fill:#ffd7dd,stroke:#494238,stroke-width:2px,color:#3c4747
    class A,B,C,D,E,F,G orchestrator
    linkStyle default stroke-dasharray:6 4
```

Para sacar el dominio `<d>` a `ms-<d>`:

1. Publicar `domains/<d>/public/` como paquete de contratos.
2. Copiar el dominio al nuevo servicio y **crear un endpoint por cada operación de sus contratos**,
   con autorización.
3. Si `<d>` llamaba a otros dominios, exponer esos endpoints en el monolito y consumirlos desde las
   integraciones `internal/` del nuevo servicio.
4. En cada consumidor, pasar `integrations/domains/<d>/` a `integrations/internal/<d>/`, implementar
   el mismo contrato por HTTP y actualizar los imports.
5. Cambiar la entrega de eventos en memoria por broker y outbox.
6. Migrar sus tablas a una base propia.
7. Dirigir `/api/<d>/…` al nuevo servicio, y quitar el dominio del monolito y del manifiesto.

Esta es la lista de qué cambia; el orden del corte en producción (convivencia, migración de datos en
caliente, vuelta atrás) se planifica en cada extracción.

Extraer **no es automático**. Las reglas anteriores acotan el trabajo, pero estos puntos siempre lo
requieren:

| Qué cambia                   | Antes (en proceso)                                       | Después (HTTP)                                                                     |
| ---------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Contratos y modelos públicos | Las integraciones los importan de `domains/<d>/public/`. | Se publican como paquete; las integraciones cambian la ruta del import.            |
| Implementación del contrato  | El service, por `useExisting`.                           | Un client HTTP en cada consumidor, con timeout, reintentos y errores.              |
| Autorización                 | El actor del contexto, en memoria.                       | Token propagado e identidad de servicio entre servicios.                           |
| Latencia y fallos            | Llamada en memoria; falla con el proceso.                | Red: timeouts, 502 y degradación; las lecturas por lote se vuelven indispensables. |
| Eventos                      | En memoria, tras el commit.                              | Broker con outbox; consistencia eventual explícita.                                |
| Datos                        | Misma base, tablas con prefijo.                          | Base de datos propia y migración de los datos.                                     |

**Cambian** conexiones, imports, infraestructura y datos. **No cambian** las reglas de negocio ni los
contratos. Si un paso exige cambiar la lógica de otro dominio, una regla de esta guía se rompió antes.

## 11. Gobierno

**Auto** indica que `arch:check` lo verifica hoy. **Pendiente** indica una verificación automática
que aún no existe o está incompleta: mientras tanto se revisa a mano.

| Regla | Descripción                                                                                                                    | Cómo se verifica                                                                 |
| ----- | ------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| AR-01 | Cada dominio es dueño de sus módulos, sus tablas y sus migraciones.                                                            | Auto: dominios contra manifiesto. Revisión: tablas y migraciones                 |
| AR-02 | Los módulos exponen sus propios endpoints HTTP, sin pasar por `public/` ni por un orquestador.                                 | Revisión                                                                         |
| AR-03 | Todo lo ajeno entra por `integrations/` (`domains/`, `internal/`, `external/`); solo `domains/<origen>/` importa otro dominio. | Auto: dependency-cruiser y manifiesto. Pendiente: permitir `contracts.module`    |
| AR-04 | `calls` habilita contratos; `subscribes`, solo `public/events/`.                                                               | Auto: dominios declarados. Pendiente: distinguir `calls` de `subscribes`         |
| AR-05 | Las dependencias estructurales y síncronas entre dominios forman un DAG declarado.                                             | Auto: `calls` acíclico. Pendiente: depende de AR-04                              |
| AR-06 | Los ciclos de eventos solo existen declarados y con condición de término.                                                      | Auto: script del manifiesto                                                      |
| AR-07 | Una integración no tiene clases que solo reenvían.                                                                             | Revisión                                                                         |
| AR-08 | Los orquestadores son opcionales, no deciden, no llaman a otros orquestadores ni implementan contratos.                        | Pendiente (orquestadores de dominios). Revisión                                  |
| AR-09 | `public/` solo contiene definiciones serializables y solo importa `public/`; `public/events/` es una hoja.                     | Auto: solo `models/` y `events/`. Pendiente: todo `public/`, librerías y la hoja |
| AR-10 | Los contratos se diseñan como remotos: por lote, gruesos, con errores declarados y evolución aditiva.                          | Revisión                                                                         |
| AR-11 | El dueño del contrato autoriza; el actor siempre es explícito.                                                                 | Tests del service que implementa el contrato                                     |
| AR-12 | No hay transacciones entre dominios ni llamadas a otro dominio dentro de una transacción.                                      | Revisión y tests                                                                 |
| AR-13 | No hay llamadas HTTP entre dominios del mismo proceso.                                                                         | Revisión: ninguna integración apunta a la URL del propio monolito                |
| AR-14 | Toda verificación automática corre en CI y bloquea la integración.                                                             | Pendiente: el template no trae CI                                                |
| AR-15 | Todo comando es idempotente; el que participa en un proceso tiene su inverso.                                                  | Tests del contrato                                                               |
| AR-16 | Un evento se entrega solo si su transacción se confirma, y sus consumidores son idempotentes.                                  | Tests                                                                            |
| AR-17 | Las tablas llevan el prefijo de su dominio y no hay relaciones entre dominios.                                                 | Revisión                                                                         |

### Pruebas

- Cada dominio se prueba **solo**, con contratos falsos de los dominios que consume.
- Cada contrato tiene una batería que deben pasar su implementación en memoria y, al extraerlo, la
  HTTP.
- Las reglas de arquitectura tienen ejemplos con errores a propósito: si una deja de detectarlos, la
  prueba falla.

## 12. Pendientes

### Para que el template cumpla esta guía

| #   | Trabajo                                                                                |
| --- | -------------------------------------------------------------------------------------- |
| 1   | Completar `arch:check` (AR-03, AR-04, AR-08, AR-09) y sus ejemplos con errores.        |
| 2   | Crear en `common/` el contexto, las transacciones, los eventos y la base HTTP.         |
| 3   | Construir el ejemplo `academic` + `enrollment` en `examples/mm/`.                      |
| 4   | Alinear la guía del microservicio (base HTTP, errores) y las skills `nest-*`.          |
| 5   | Ensayar la extracción de `academic` y comprobar que sus reglas y contratos no cambian. |
| 6   | Agregar CI.                                                                            |

### Decisiones abiertas

- **Outbox.** Falta decidir cuándo se implementa; como tarde, al extraer el primer dominio.
- **Orden de las migraciones** entre dominios.
- **Reportes que cruzan dominios.** Sin joins entre dominios, necesitan proyecciones locales
  alimentadas por eventos o un dominio de reportes con acceso de solo lectura documentado como
  excepción.
- **Nombre de `public/`.** Se mantiene mientras no choque con convenciones del framework.
