---
name: nest-project-scaffold
description: >
  Use when hay que crear un proyecto backend NestJS nuevo a partir de este template: un microservicio
  modular (ms-<dominio>) o un monolito modular (mm-<nombre>) con domains/, manifiesto de dominios,
  RouterModule por dominio y arch:check. Renombra, limpia los módulos de ejemplo que no aplican,
  ajusta entorno, Docker y documentación, y deja la compuerta en verde.
---

# SK-N13 — Nest Project Scaffold

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Que un proyecto nuevo arranque desde el primer commit con la arquitectura, la compuerta y las skills
del template, sin restos del ejemplo.

## Directrices normativas

### NEST_PROJECT_SCAFFOLD-01

El nombre fija la topología: `ms-<dominio>` (un solo dominio) o `mm-<nombre>` (varios dominios).
Kebab-case, en singular el dominio.

### NEST_PROJECT_SCAFFOLD-02

El proyecto nuevo conserva lo transversal del template sin cambios: `common/`, `config/`, `health/`,
`main.ts`, Docker, lint, Prettier, Jest, `docs/architecture/`, `.agents/skills/`, `.claude/` y
`scripts/sync-skills.mjs`. El contrato `openapi/openapi.yaml` y su test de contrato también se
conservan; el YAML queda solo con las rutas de health.

### NEST_PROJECT_SCAFFOLD-03

El módulo de ejemplo no viaja: `resource` se conserva solo como referencia si el equipo lo pide.

### NEST_PROJECT_SCAFFOLD-04

`arch:check` existe desde el inicio: en ms con las reglas MS-R verificables; en mm además con las
reglas generadas desde `architecture/domains.json` (MM §8).

### NEST_PROJECT_SCAFFOLD-05

El proyecto queda con la compuerta completa en verde antes de entregarse.

### NEST_PROJECT_SCAFFOLD-06

Todo proyecto nace con `orchestrator/` e `integrations/`, aunque estén vacías (MS §8, MM §4): en ms
bajo `src/`; en mm dentro de cada dominio. Cada carpeta vacía lleva un `.gitkeep`, que se borra al
agregar el primer archivo. No se crean módulos, clients ni procesos de ejemplo; `integrations/common/`
nace con la primera integración.

## Procedimiento operativo

### Comunes

1. Copiar el template a `../<nombre>` sin `node_modules/`, `dist/`, `coverage/` ni `.git/`; `git init`.
2. Renombrar: `name` en `package.json`, `APP_NAME` en `.env.example` y el valor por defecto en
   `src/config/configuration.ts`, `DB_DATABASE` de ejemplo, título del `README.md`.
3. Eliminar los módulos de ejemplo que no aplican (directriz 03) y sus registros en `app.module.ts`,
   sus tests y sus operaciones en `openapi/openapi.yaml`.
4. Reescribir `docs/architecture.md` para el proyecto: stack, mapa del repositorio y módulos reales.
5. `pnpm install`, `pnpm skills:check` y la compuerta.

### ms-<dominio>

```
src/
├── modules/
├── integrations/
│   ├── internal/.gitkeep             # microservicios nuestros
│   └── external/.gitkeep             # terceros
├── orchestrator/.gitkeep
├── common/
├── config/
└── health/
```

1. Comprobar que se copiaron las carpetas de la directriz 06: el template ya las trae.
2. Primer módulo con `nest-module-generator`.

### mm-<nombre>

```
architecture/domains.json
src/
├── domains/
│   └── <d>/
│       ├── <d>-domain.module.ts      # importa sus módulos y el RouterModule del dominio
│       ├── modules/
│       ├── integrations/
│       │   ├── domains/.gitkeep      # otros dominios del monolito
│       │   ├── internal/.gitkeep     # microservicios nuestros
│       │   └── external/.gitkeep     # terceros
│       ├── orchestrator/.gitkeep
│       └── database/
│           └── migrations/           # solo sus tablas
├── common/
├── config/
└── app.module.ts                     # importa los <d>-domain.module
```

1. Eliminar `src/integrations/` y `src/orchestrator/`, propias de un ms.
   Crear `src/domains/<d>/` por cada dominio inicial, con las carpetas de la directriz 06 y su
   `<d>-domain.module.ts`:

   ```ts
   @Module({
     imports: [
       CourseModule,
       RouterModule.register([{ path: 'academic/v1', children: [CourseModule] }]),
     ],
   })
   export class AcademicDomainModule {}
   ```

2. Quitar `app.enableVersioning(...)` de `main.ts` (las rutas son `/api/<d>/v1`, MM §9.6) y ajustar el
   e2e de referencia.
3. Una conexión por dominio a la base compartida (MM §9.2). Las tablas llevan solo su nombre, sin
   prefijo ni schema por dominio, y ese nombre es único en todo el monolito (MM §9.1).
4. Crear `architecture/domains.json` con cada dominio y `calls`/`subscribes` vacíos.
5. Agregar el alias `@domains/*` → `src/domains/*` en `tsconfig.json` y en el `moduleNameMapper` de
   Jest (unitario y e2e).
6. Activar las reglas de mm de `arch:check` (ver `scripts/arch/README.md` del template).
7. Un YAML por dominio, `openapi/<d>.yaml`, con rutas `/api/<d>/v1/…`, en lugar del `openapi/openapi.yaml`
   único del template.

## Criterios de aceptación

- No quedan referencias a `ms-template` ni a `resource` (salvo decisión explícita).
- `orchestrator/` e `integrations/` existen con sus subcarpetas y quedan versionadas por git.
- `pnpm skills:check` y la compuerta completa pasan, incluido `arch:check`.
- En mm, cada dominio tiene su módulo, sus rutas bajo `/api/<d>/v1`, su YAML en `openapi/` y su entrada en el manifiesto.
- `openapi/` solo describe las rutas del proyecto y `pnpm test:e2e` (con el test de contrato) pasa.

## Política de autonomía y verificación

Nombre, topología y dominios iniciales salen del pedido; si faltan, son la parada ⛔ 1. No se crea el
repositorio remoto ni se hace push.

## Antipatrones que deben evitarse

- Copiar el template con `.git/` y su historia.
- Dejar los módulos de ejemplo "por si acaso".
- Crear dominios vacíos sin capacidad definida.
- Un mm sin manifiesto ni `arch:check`.

## Relación con otras skills

- Modo proyecto de `nest-pipeline`.
- Después del scaffold, cada módulo nace con `nest-module-generator`; cada dominio que ofrece algo, con
  `nest-domain-contracts`.
