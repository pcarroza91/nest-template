# Flujo de ejecución: desde que arranca hasta que responde

Recorrido paso a paso del código **actual** del template, desde `node dist/main.js` hasta la
respuesta de una petición. Los ejemplos y las consultas salen de una ejecución real con SQLite en
memoria; con PostgreSQL cambia el SQL, no el recorrido.

No describe el monolito modular: esa estructura todavía no está implementada.

## Índice

1. [El mapa: quién es quién](#1-el-mapa-quién-es-quién)
2. [Arranque del servicio](#2-arranque-del-servicio)
3. [El recorrido de toda petición](#3-el-recorrido-de-toda-petición)
4. [Ejemplo completo: calcular un recurso](#4-ejemplo-completo-calcular-un-recurso)
5. [Las demás operaciones](#5-las-demás-operaciones)
6. [Qué pasa cuando algo falla](#6-qué-pasa-cuando-algo-falla)
7. [Apagado](#7-apagado)
8. [Cómo seguirlo en tu equipo](#8-cómo-seguirlo-en-tu-equipo)
9. [Cosas a revisar en el código](#9-cosas-a-revisar-en-el-código)

## 1. El mapa: quién es quién

```mermaid
flowchart TB
    CL("<b>Cliente</b>")
    subgraph BOOT["«package» transversal · vale para todas las rutas"]
        SEC("<b>helmet · CORS · lectura del JSON</b><br/>logger de peticiones")
        GUARD("<b>JwtAuthGuard</b><br/>¿puede pasar?")
        INT("<b>ResponseInterceptor</b><br/>arma el sobre de éxito")
        PIPE("<b>ValidationPipe</b><br/>valida la entrada")
        FIL("<b>GlobalExceptionFilter</b><br/>arma el sobre de error")
    end
    subgraph MOD["«package» módulo resource"]
        CTRL("<b>ResourceController</b><br/>recibe la ruta")
        SVC("<b>ResourceService</b><br/>coordina")
        BIZ("<b>ResourceBusiness</b><br/>decide y calcula")
        REPO("<b>ResourceRepository</b><br/>consulta y guarda")
        MAP("<b>ResourceMapper</b><br/>entidad → respuesta")
    end
    DB[("Base de datos")]

    CL --> SEC
    SEC --> GUARD
    GUARD --> INT
    INT --> PIPE
    PIPE --> CTRL
    CTRL --> SVC
    SVC --> REPO
    SVC --> BIZ
    SVC --> MAP
    REPO --> DB
    FIL -. "responde los errores" .-> CL

    classDef bootstrap fill:#c3e7ff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef controller fill:#9cceff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef service fill:#cdc2fa,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef business fill:#eac393,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef repository fill:#9ad7b1,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef mapper fill:#f8b6d8,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef external fill:#ffd9cb,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef infra fill:#ded6ce,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef pkg fill:transparent,stroke:#8a857d,stroke-width:1.5px,stroke-dasharray:5 4
    class SEC,GUARD,INT,PIPE,FIL bootstrap
    class CTRL controller
    class SVC service
    class BIZ business
    class REPO repository
    class MAP mapper
    class CL external
    class DB infra
    class BOOT,MOD pkg
    linkStyle default stroke-dasharray:6 4
```

| Pieza      | Su única tarea                                             | Archivo                                                                               |
| ---------- | ---------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Controller | Recibir la ruta y pasar los datos al service               | [resource.controller.ts](../src/modules/resource/resource.controller.ts)              |
| Service    | Ordenar los pasos: pide, manda a decidir, guarda y traduce | [resource.service.ts](../src/modules/resource/resource.service.ts)                    |
| Business   | Las reglas y los cálculos                                  | [resource.business.ts](../src/modules/resource/business/resource.business.ts)         |
| Repository | Hablar con la base de datos                                | [resource.repository.ts](../src/modules/resource/repositories/resource.repository.ts) |
| Mapper     | Convertir la entidad en lo que se responde                 | [resource.mapper.ts](../src/modules/resource/mappers/resource.mapper.ts)              |
| Entidad    | La forma de la tabla                                       | [resource.entity.ts](../src/modules/resource/entities/resource.entity.ts)             |

## 2. Arranque del servicio

```mermaid
flowchart TB
    A("1 · node dist/main.js<br/>llama a bootstrap()") --> B("2 · carga app.module<br/>lee .env.local y .env")
    B --> C{"¿entorno<br/>válido?"}
    C -- "no" --> X("el proceso termina<br/>con el motivo")
    C -- "sí" --> D("3 · crea las piezas<br/>configuración · logger · conexión a BD")
    D --> E{"¿conecta<br/>a la BD?"}
    E -- "no, tras reintentar" --> X
    E -- "sí" --> F("4 · crea los módulos<br/>health y resource")
    F --> G("5 · aplica lo transversal<br/>helmet · CORS · prefijo · versión<br/>validación · interceptor · filtro")
    G --> H("6 · publica la documentación<br/>solo en dev y qa")
    H --> I("7 · listen: registra las rutas<br/>y abre el puerto")
    I --> J("<b>listo para recibir</b>")

    classDef bootstrap fill:#c3e7ff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef decision fill:#eeeae4,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef error fill:#ffb7b7,stroke:#494238,stroke-width:2px,color:#3c4747
    class A,B,D,F,G,H,I,J bootstrap
    class C,E decision
    class X error
    linkStyle default stroke-dasharray:6 4
```

```mermaid
sequenceDiagram
    box rgba(195,231,255,0.6) bootstrap
        participant M as main.ts
        participant N as NestFactory
        participant A as AppModule
    end
    box rgba(213,232,200,0.6) config
        participant ENV as validateEnv
        participant DBC as database.config
    end
    box rgba(222,214,206,0.6) externo
        participant DB as Base de datos
    end

    M->>N: create(AppModule)
    N->>A: carga el módulo raíz
    A->>ENV: valida las variables de entorno
    alt variable inválida o synchronize fuera de dev
        ENV--xM: error y el proceso termina
    else válido
        A->>DBC: buildDataSourceOptions()
        DBC-->>A: motor, credenciales y entidades
        A->>DB: conecta (con synchronize crea las tablas)
        A->>A: crea providers de health y resource
        N-->>M: aplicación creada
        M->>M: helmet, CORS, prefijo api, versión 1
        M->>M: ValidationPipe, interceptor y filtro globales
        M->>N: listen(port)
        N->>N: registra las rutas
        M->>M: log «escuchando en :3000/api»
    end
```

### Paso a paso

1. **Entrada.** La última línea de [main.ts](../src/main.ts#L92) llama a `bootstrap()`.
2. **Configuración.** `NestFactory.create(AppModule)` ([main.ts:16](../src/main.ts#L16)) carga
   [app.module.ts](../src/app.module.ts#L16). `ConfigModule` lee `.env.local` y `.env`, y
   [validateEnv](../src/config/env.validation.ts#L124) revisa cada variable. Después,
   [configuration.ts](../src/config/configuration.ts) las agrupa en `app.*`, `docs.*` y `logger.*`.
3. **Logger y base de datos.** Se crea el logger ([logger.config.ts](../src/config/logger.config.ts))
   y la conexión con lo que devuelve
   [buildDataSourceOptions](../src/config/database.config.ts#L36).
4. **Módulos.** Nest crea una instancia de cada provider y la entrega a quien la pide en su
   constructor. Eso es la **inyección de dependencias**: nadie hace `new ResourceService()`. También
   registra `JwtAuthGuard` para todas las rutas ([app.module.ts:38](../src/app.module.ts#L38)).
5. **Reglas globales** ([main.ts:30-57](../src/main.ts#L30-L57)): cabeceras de seguridad, CORS,
   prefijo `/api` (menos `/health`), versión `v1`, validación, sobre de respuesta y manejo de errores.
6. **Documentación** ([main.ts:59-85](../src/main.ts#L59-L85)): en dev y qa publica `/api/docs` desde
   [openapi.yaml](../openapi/openapi.yaml).
7. **Escucha** ([main.ts:87-89](../src/main.ts#L87-L89)): activa el apagado ordenado, registra las
   rutas y abre el puerto.

Así se ve en el log:

```
NestFactory      Starting Nest application...
InstanceLoader   ResourceModule dependencies initialized
RouterExplorer   Mapped {/health, GET} (version: Neutral) route
RouterExplorer   Mapped {/api/resources/:id/calculation, GET} (version: 1) route
NestApplication  Nest application successfully started
ms-template escuchando en :3000/api
```

Un entorno inválido detiene el arranque:

```
Error: DB_SYNCHRONIZE=true no está permitido con NODE_ENV=prod: puede borrar columnas y datos. …
```

## 3. El recorrido de toda petición

```mermaid
flowchart TB
    A("1 · llega la petición") --> B("2 · helmet y CORS")
    B --> C("3 · lee el cuerpo JSON")
    C --> D("4 · el logger asigna un id a la petición")
    D --> E{"5 · guard:<br/>¿puede pasar?"}
    E -- "no" --> ERR("filtro de errores")
    E -- "sí" --> F("6 · interceptor: toma el mensaje<br/>y espera el resultado")
    F --> G{"7 · pipes:<br/>¿entrada válida?"}
    G -- "no" --> ERR
    G -- "sí" --> H("8 · controller → service → …")
    H --> I{"¿hubo una<br/>excepción?"}
    I -- "sí" --> ERR
    I -- "no" --> J("9 · interceptor: arma el sobre")
    J --> K("<b>respuesta</b>")
    ERR --> K

    classDef bootstrap fill:#c3e7ff,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef modules fill:#efe2c0,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef common fill:#beecdd,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef decision fill:#eeeae4,stroke:#494238,stroke-width:2px,color:#3c4747
    class A,B,C,D,K bootstrap
    class F,J,ERR common
    class H modules
    class E,G,I decision
    linkStyle default stroke-dasharray:6 4
```

| Paso | Qué pasa                                                                                    | Dónde                                                                             |
| ---- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| 4    | Usa el `x-request-id` recibido o genera uno                                                 | [logger.config.ts:33](../src/config/logger.config.ts#L33)                         |
| 5    | Las rutas `@Public()` pasan directo. **Hoy todas pasan:** el token aún no se valida         | [jwt-auth.guard.ts](../src/common/guards/jwt-auth.guard.ts#L23)                   |
| 6    | Lee el texto de `@ResponseMessage` (si no hay, «OK»)                                        | [response.interceptor.ts](../src/common/interceptors/response.interceptor.ts#L19) |
| 7    | Rechaza campos desconocidos o inválidos y convierte los tipos. `ParseUUIDPipe` revisa el id | [main.ts:47](../src/main.ts#L47)                                                  |
| 9    | Envuelve el resultado en `{ success, statusCode, message, data, meta, errors }`             | [response.interceptor.ts](../src/common/interceptors/response.interceptor.ts#L25) |

## 4. Ejemplo completo: calcular un recurso

Hay un recurso guardado con `amount = 2.000.000` y estado `DRAFT`. Se pide su cálculo:

```
GET /api/v1/resources/dfd64599-…/calculation
```

```mermaid
sequenceDiagram
    actor CL as Cliente
    box rgba(195,231,255,0.6) bootstrap
        participant G as Guard y pipes
        participant I as Interceptor
    end
    box rgba(239,226,192,0.6) módulo resource
        participant C as Controller
        participant S as Service
        participant R as Repository
        participant B as Business
        participant M as Mapper
    end
    box rgba(222,214,206,0.6) externo
        participant DB as Base de datos
    end

    CL->>G: GET /api/v1/resources/:id/calculation
    G->>I: puede pasar
    I->>G: continúa
    G->>C: id validado como UUID
    C->>S: calculate(id)
    S->>R: findWithRelationsForCalculation(id)
    R->>DB: SELECT … WHERE id = ? AND deletedAt IS NULL
    DB-->>R: fila
    R-->>S: Resource
    S->>B: init(resource)
    S->>B: validateEligibility()
    S->>B: applyDraftPenalty()
    S->>B: applyVolumeDiscount()
    S->>B: enforceMinimumAmount()
    S->>B: round()
    S->>B: getCalculation()
    B-->>S: base, ajustes y reglas aplicadas
    S->>M: toCalculationDto(resource, calculation)
    M-->>S: respuesta con el total
    S-->>C: DTO
    C-->>I: dato plano
    I-->>CL: 200 con el sobre
```

### Paso a paso

**1. El controller recibe** ([resource.controller.ts:42](../src/modules/resource/resource.controller.ts#L42)).
No decide nada: pasa el id al service.

```ts
@Get(':id/calculation')
calculate(@Param('id', ParseUUIDPipe) id: string) {
  return this.service.calculate(id);
}
```

**2. El service dirige** ([resource.service.ts:49](../src/modules/resource/resource.service.ts#L49)):
pide el dato, hace calcular y traduce.

**3. El repository busca** ([resource.repository.ts:38](../src/modules/resource/repositories/resource.repository.ts#L38)).
Si no existe lanza `EntityNotFoundException` y el recorrido termina en un 404.

**4. El business calcula** ([resource.business.ts](../src/modules/resource/business/resource.business.ts#L22)).
Cada método devuelve `this`, por eso se encadenan. Va acumulando ajustes:

| Llamada                  | Qué hace                                           | Ajuste   | Acumulado |
| ------------------------ | -------------------------------------------------- | -------- | --------- |
| `init(resource)`         | Toma el monto base y borra lo del cálculo anterior | —        | 0         |
| `validateEligibility()`  | Corta si está `CLOSED` o `SUSPENDED`               | —        | 0         |
| `applyDraftPenalty()`    | Está en `DRAFT`: resta 5 %                         | −100.000 | −100.000  |
| `applyVolumeDiscount()`  | El monto es de 1.000.000 o más: resta 2 %          | −40.000  | −140.000  |
| `enforceMinimumAmount()` | El total no es negativo: no cambia                 | —        | −140.000  |
| `round()`                | Redondea los ajustes a 2 decimales                 | —        | −140.000  |
| `getCalculation()`       | Entrega base, ajustes y reglas aplicadas           | —        | —         |

**5. El mapper arma el resultado** ([resource.mapper.ts:25](../src/modules/resource/mappers/resource.mapper.ts#L25)):
`total = 2.000.000 + (−140.000) = 1.860.000`.

**6. El interceptor envuelve y responde:**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "OK",
  "data": {
    "resource": { "id": "dfd64599-…", "code": "REC-001", "amount": 2000000, "status": "DRAFT" },
    "baseAmount": 2000000,
    "adjustments": -140000,
    "total": 1860000,
    "appliedRules": ["DRAFT_PENALTY(5%) = -100000.00", "VOLUME_DISCOUNT(2%) = -40000.00"]
  },
  "meta": { "timestamp": "2026-11-29T05:53:57.669Z", "path": "/api/v1/resources/…/calculation" },
  "errors": null
}
```

El cálculo **no se guarda**: se recalcula en cada petición.

> **Por qué la cadena no tiene `await`.** Nest crea un `ResourceBusiness` para el service, y ese
> service atiende todas las peticiones, así que el objeto se comparte. Es seguro porque, desde
> `init()` hasta `getCalculation()`, todo es síncrono y ninguna otra petición puede meterse en medio.
> Un `await` dentro de la cadena rompería esa garantía.

## 5. Las demás operaciones

### Crear — `POST /api/v1/resources`

```mermaid
sequenceDiagram
    box rgba(239,226,192,0.6) módulo resource
        participant C as Controller
        participant S as Service
        participant R as Repository
        participant M as Mapper
    end
    box rgba(222,214,206,0.6) externo
        participant DB as Base de datos
    end

    C->>S: create(dto)
    S->>R: create(dto)
    R->>DB: ¿existe el code?
    alt ya existe
        R--xC: DuplicateEntityException (409)
    else libre
        R->>DB: BEGIN, INSERT, lee los valores generados, COMMIT
        R-->>S: Resource (estado DRAFT si no se envió)
        S->>M: toResponseDto
        M-->>S: DTO
        S-->>C: 201 «Recurso creado correctamente»
    end
```

No pasa por el business.

### Actualizar — `PATCH /api/v1/resources/:id`

```mermaid
sequenceDiagram
    box rgba(239,226,192,0.6) módulo resource
        participant C as Controller
        participant S as Service
        participant R as Repository
        participant B as Business
        participant M as Mapper
    end
    box rgba(222,214,206,0.6) externo
        participant DB as Base de datos
    end

    C->>S: update(id, dto)
    S->>R: findOneById(id)
    R->>DB: SELECT
    R-->>S: Resource (si no existe, 404)
    S->>B: init(resource), validateEligibility()
    S->>B: applyChanges(dto), getEntity()
    alt regla rota
        B--xC: BusinessRuleViolationException (422)
    else válido
        B-->>S: entidad modificada
        S->>R: save(entidad)
        R->>DB: SELECT, BEGIN, UPDATE, COMMIT
        S->>M: toResponseDto
        S-->>C: 200 «Recurso actualizado correctamente»
    end
```

Cambios de estado permitidos
([transitionTo](../src/modules/resource/business/resource.business.ts#L122)):

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> ACTIVE
    DRAFT --> CLOSED
    ACTIVE --> SUSPENDED
    ACTIVE --> CLOSED
    SUSPENDED --> ACTIVE
    SUSPENDED --> CLOSED
    CLOSED --> [*]
```

Las dos salidas de `SUSPENDED` hoy no se alcanzan por la API ([§9](#9-cosas-a-revisar-en-el-código)).

### Listar — `GET /api/v1/resources?search=demo&page=1&limit=5`

1. El `ValidationPipe` convierte la consulta en `FindResourcesQueryDto`, con valores por defecto
   (`page=1`, `limit=10`, orden por fecha, descendente).
2. `service.findAll` llama a
   [findPaginated](../src/modules/resource/repositories/resource.repository.ts#L51), que agrega solo
   los filtros recibidos, ordena, pagina y cuenta el total.
3. El service convierte cada elemento con el mapper.
4. El interceptor reconoce la página: pone los elementos en `data` y la paginación en
   `meta.pagination`.

### Leer uno — `GET /api/v1/resources/:id`

Controller → `service.findOne` → `repository.findOneById` → mapper → respuesta.

### Eliminar — `DELETE /api/v1/resources/:id`

Controller → `service.remove` → `repository.softRemove`: busca el recurso (404 si no está) y le pone
fecha en `deletedAt`. Responde **204**, sin cuerpo. La fila sigue en la tabla, pero las lecturas ya no
la devuelven.

### Salud — `GET /health`

Es pública, no lleva `/api/v1` y no se registra en el log. Comprueba la base de datos y la memoria
([health.controller.ts](../src/health/health.controller.ts)).

## 6. Qué pasa cuando algo falla

Ninguna pieza arma respuestas de error. Se **lanza una excepción**, sube sola y
[GlobalExceptionFilter](../src/common/filters/global-exception.filter.ts#L32) la traduce.

```mermaid
flowchart LR
    E("excepción lanzada<br/>en cualquier paso") --> F("<b>GlobalExceptionFilter</b>")
    F --> Q{"¿de qué<br/>tipo es?"}
    Q -- "de dominio" --> D("404 · 409 · 422<br/>400 · 403 · 502")
    Q -- "de entrada" --> H("400")
    Q -- "de la base" --> B("500")
    Q -- "otra" --> O("500")

    classDef common fill:#beecdd,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef decision fill:#eeeae4,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef warn fill:#f9dd97,stroke:#494238,stroke-width:2px,color:#3c4747
    classDef error fill:#ffb7b7,stroke:#494238,stroke-width:2px,color:#3c4747
    class E,F common
    class Q decision
    class D,H warn
    class B,O error
    linkStyle default stroke-dasharray:6 4
```

| Prueba                  | Quién lo detecta | Respuesta                                    |
| ----------------------- | ---------------- | -------------------------------------------- |
| Id que no es UUID       | `ParseUUIDPipe`  | 400 · `Validation failed (uuid is expected)` |
| Campo de más o inválido | `ValidationPipe` | 400, un error por problema                   |
| Recurso inexistente     | Repository       | 404 · `ENTITY_NOT_FOUND`                     |
| `code` repetido         | Repository       | 409 · `DUPLICATE_ENTITY`                     |
| `DRAFT` → `SUSPENDED`   | Business         | 422 · `BUSINESS_RULE_VIOLATION`              |
| Falla la base de datos  | TypeORM          | 500 · `DATABASE_ERROR`; en prod sin detalle  |

Solo los 500 y superiores dejan el error completo en el log.

## 7. Apagado

Al recibir `SIGTERM`, y gracias a `enableShutdownHooks()` ([main.ts:87](../src/main.ts#L87)), Nest deja
de atender, cierra la conexión a la base y termina.

## 8. Cómo seguirlo en tu equipo

```bash
pnpm build
NODE_ENV=dev DB_TYPE=better-sqlite3 DB_DATABASE=':memory:' DB_SYNCHRONIZE=true \
  DB_LOGGING=true node dist/main.js
```

En otra terminal:

```bash
curl -s -X POST localhost:3000/api/v1/resources -H 'content-type: application/json' \
  -d '{"code":"REC-001","name":"Recurso demo","amount":2000000}'
# copia el id de la respuesta
curl -s localhost:3000/api/v1/resources/<id>/calculation
```

Con `DB_LOGGING=true` se ve cada consulta. Para recorrerlo con el depurador, usa `pnpm start:debug` y
pon un punto de parada en `ResourceService.calculate`.

**Orden recomendado para leer el código:** `main.ts` → `app.module.ts` → `resource.module.ts` →
`resource.controller.ts` → `resource.service.ts` → business, repository y mapper → interceptor y
filtro.

## 9. Cosas a revisar en el código

Aparecieron al recorrerlo. El primero ya se corrigió; los demás siguen igual.

| #   | Qué pasa                                                 | Efecto                                                                                                                                                                                           | Cómo se comprobó                    |
| --- | -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------- |
| 1   | Se elimina un recurso y se crea otro con el mismo `code` | **Corregido**: respondía 500; ahora responde 409, porque la búsqueda de duplicados incluye los eliminados y su `code` sigue reservado                                                            | Pruebas de integración y e2e        |
| 2   | `update` valida la elegibilidad antes de aplicar cambios | Un recurso `SUSPENDED` no se puede modificar, ni siquiera para volver a `ACTIVE` o cerrarlo. Hay una prueba que confirma que no se guarda; falta saber si bloquear la reactivación es lo deseado | Lectura del código y de sus pruebas |
| 3   | Crear no pasa por el business                            | Se puede crear un recurso directamente en cualquier estado, incluido `CLOSED`                                                                                                                    | Lectura del código                  |
| 4   | El guard no valida el token                              | Ninguna ruta está protegida de verdad. Ya figura como desvío conocido                                                                                                                            | Lectura del código                  |

Más detalle de cada capa: [architecture.md](architecture.md).
