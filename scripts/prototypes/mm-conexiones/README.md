# Prototipo: una conexión por dominio

Valida lo que la [guía del monolito modular](../../../docs/architecture/modular-monolith.md) define en
§4 (rutas) y §9 (datos, transacciones y eventos). **No es código del template**: es una prueba
descartable que se conserva para repetirla, por ejemplo con otra versión del motor.

| Archivo         | Qué prueba                                                               |
| --------------- | ------------------------------------------------------------------------ |
| `src/main.ts`   | Rutas por dominio, contratos, transacciones, eventos, health y cierre    |
| `src/schema.ts` | Migraciones y `dropDatabase` con SQLite compartido                       |
| `src/pg.ts`     | Migraciones, aislamiento y grupos de conexiones en PostgreSQL            |
| `src/common/`   | Boceto de las transacciones, el bus de eventos y la conexión por dominio |

## SQLite

Desde la raíz del repositorio:

```bash
pnpm exec tsc -p scripts/prototypes/mm-conexiones/tsconfig.json
node scripts/prototypes/mm-conexiones/dist/main.js
node scripts/prototypes/mm-conexiones/dist/schema.js
```

En `main.js` se espera **una** falla: las transacciones concurrentes de un mismo dominio, que SQLite
no aísla. Con `DB_SHARED=<archivo>` (una base para los dos dominios) aparece además
`database is locked`.

## PostgreSQL

`embedded-postgres` no es dependencia del proyecto: se instala en una carpeta aparte. En Linux, npm
bloquea el script del paquete de binarios, que crea los enlaces entre bibliotecas; hay que revisarlo y
ejecutarlo a mano.

```bash
npm install --prefix <carpeta> embedded-postgres
node <carpeta>/node_modules/@embedded-postgres/linux-x64/scripts/hydrate-symlinks.js
EMBEDDED_PG_DIR=<carpeta> node scripts/prototypes/mm-conexiones/run-postgres.mjs
```

Probado con PostgreSQL 19: todas las comprobaciones pasan.
