# arch:check

Verificación automática de las reglas de arquitectura: `pnpm arch:check`. Corre tres pasos y falla si
cualquiera falla:

| Paso                 | Archivo                  | Qué verifica                                                                                                                                                                                               |
| -------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Grafo de imports     | `dependency-cruiser.cjs` | MS-R02, R04, R05 (ciclos), R08, R11, R13, R14, R17, R18, R22, TD-R20 y, en mm, AR-03, AR-04, AR-08, AR-09 y las capas de la raíz del dominio                                                               |
| Sintaxis             | `eslint.arch.config.mjs` | MS-R05 (`forwardRef` fuera de `common/`), MS-R03 (`process.env` en módulos, integraciones, orquestadores y dominios) y, en mm, AR-12 (`@InjectRepository`)                                                 |
| Manifiesto (solo mm) | `check-manifest.mjs`     | `architecture/domains.json`: dominios existentes (AR-01), `calls` acíclico (AR-05), orígenes en su carpeta (AR-03), integraciones declaradas (AR-04) y ciclos de eventos declarados con su término (AR-06) |

Cada violación lleva el ID de la regla de la guía (`MS-Rnn` en `docs/architecture/modular-microservice.md`
§12, `AR-nn` en `docs/architecture/modular-monolith.md` §11).

## Microservicio (ms)

Sin `architecture/domains.json` solo corren las reglas MS. No hay nada que configurar.

## Monolito modular (mm)

Al crear `architecture/domains.json` se activan solas las reglas AR, generadas desde el manifiesto:

```json
{
  "identity": { "calls": [], "subscribes": [] },
  "academic": { "calls": ["identity"], "subscribes": [] },
  "enrollment": { "calls": ["academic", "identity"], "subscribes": ["academic"] },
  "eventCycles": [
    {
      "path": ["academic", "enrollment", "academic"],
      "termination": "enrollment no reemite si el estado no cambió"
    }
  ]
}
```

- `calls`: dominios cuyos contratos usa (síncrono). Debe ser acíclico.
- `subscribes`: dominios cuyos eventos escucha.
- `eventCycles` (opcional): ciclos de eventos admitidos, cada uno con su condición de término.

Una dependencia nueva entre dominios es un cambio de este archivo, revisado como cualquier otro.

## Probar las reglas

`pnpm arch:test` arma un monolito mínimo en una carpeta temporal y comprueba que el válido pasa y que
cada violación de `fixtures/mm.mjs` hace fallar su regla. Una regla nueva se agrega junto con su caso.

## Límites

- Lo que el grafo no ve (un service que decide, un business con lógica fuera de lugar, contratos mal
  diseñados) lo revisa la skill `nest-architecture-validation`.
- El template no trae CI: MS-R25 y AR-14 piden que `arch:check` corra en el pipeline de integración
  junto con `tsc`, lint y tests.
