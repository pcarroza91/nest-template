---
name: nest-blueprint
description: >
  Use when hay que reconocer un backend NestJS modular (ms- o mm-) o decidir dónde va el código antes
  de implementar o refactorizar: inventaria módulos, dominios, integraciones y orquestadores, clasifica
  cada módulo por su etapa de crecimiento (contrato, persistencia, reglas), detecta lo que falta o
  sobra y entrega el árbol destino con la pieza y la regla de cada archivo. Solo analiza: no crea ni
  mueve código.
---

# SK-N01 — Nest Blueprint

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Dar a la etapa siguiente una foto fiel de lo que existe y un árbol destino donde cada archivo tiene
pieza, dueño y regla, para que nadie decida la ubicación mientras implementa.

## Directrices normativas

### NEST_BLUEPRINT-01

La ubicación se decide con el árbol de la MS §10, en ese orden: ¿tiene dominio? → ¿de qué módulo es
dueño? → ¿qué hace? Cada archivo del árbol destino cita la pieza y la regla (`MS-Rnn`/`AR-nn`).

### NEST_BLUEPRINT-02

Cada módulo se clasifica por su etapa de crecimiento (MS §4.9): **contrato** (service con stubs
`TODO(...)`), **persistencia** (entidad, repository, mapper) o **reglas** (business). Las carpetas
se proponen solo para la etapa a la que el pedido lleva al módulo, nunca por adelantado (MS §1,
principio 8).

### NEST_BLUEPRINT-03

Una pieza con dominio se queda en su módulo dueño aunque otro la necesite; el otro la consume por el
contrato público (MS-R04). Lo que no tiene dominio va a `common/` o `config/`.

### NEST_BLUEPRINT-04

Un orquestador solo se propone si un proceso escribe en varios módulos o necesita compensación
(MS-R22). Leer de otros módulos o servicios lo hace el service del módulo.

### NEST_BLUEPRINT-05

Todo lo que se consume fuera del dominio se ubica en `integrations/`, nunca en un módulo (MS-R17,
AR-03): `domains/<d>/` (otro dominio del monolito), `internal/<d>/` (microservicio nuestro) o
`external/<proveedor>/` (tercero). Entre módulos del mismo dominio se usa el service exportado.

### NEST_BLUEPRINT-06

El reconocimiento informa lo que encontró, no lo que la guía dice que debería haber: las
desviaciones se listan como hallazgos con su regla, sin corregirlas.

## En ms y en mm

| Aspecto                     | ms                                                     | mm                                                                                                    |
| --------------------------- | ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| Raíz de módulos             | `src/modules/<x>/`                                     | `src/domains/<d>/modules/<x>/`                                                                        |
| Primera decisión            | Qué módulo es dueño                                    | Qué **dominio** es dueño; después, qué módulo                                                         |
| Consumir algo ajeno         | `integrations/{internal,external}/<origen>/` (MS §8.1) | `domains/<d>/integrations/{domains,internal,external}/<origen>/` (MM §6)                              |
| Ofrecer algo a otros        | Service exportado + `models/dto`, `models/enums`       | Además, `domains/<d>/public/` con un contrato por capacidad (MM §5)                                   |
| Dependencias entre dominios | —                                                      | Contrastar con `architecture/domains.json`; una dependencia nueva es un cambio del manifiesto (MM §8) |
| Rutas                       | `/api/v1/…`                                            | `/api/<d>/v1/…` (MM §9.6)                                                                             |

## Procedimiento operativo

1. **Topología:** `src/domains/` → mm; `src/modules/` → ms.
2. **Inventario.** Para cada módulo (o dominio y sus módulos):

   ```bash
   find src/modules -maxdepth 2 -type d | sort                      # carpetas por módulo
   grep -rn "TODO(" src/modules --include=*.service.ts               # módulos en etapa contrato
   grep -rn "exports:" src/modules --include=*.module.ts             # contrato público
   grep -rln "from 'src/modules/" src/modules | sort                 # quién usa a quién
   ls src/integrations src/orchestrator 2>/dev/null
   ```

   Registrar en una tabla: módulo · etapa · carpetas · exporta · usa (módulos e integraciones) ·
   specs presentes · desviaciones visibles.

3. **Contratos reales:** OpenAPI del repo, DTOs existentes, clients de `integrations/` y, en mm,
   `public/` de los dominios que se consumen. Lo que no está escrito en ningún lado es una duda.
4. **Ubicación del pedido.** Recorrer la MS §10 por cada pieza que el pedido necesita y marcarla:
   `[nuevo]`, `[mod]`, `[mover desde …]`, `[eliminar]`.
5. **Registro y conexiones:** qué `*.module.ts` registra cada pieza nueva, qué módulo se importa
   dónde, y si hace falta registrar el módulo en `app.module.ts` (o en el `<d>-domain.module.ts`).
6. **Decisiones y riesgos:** las alternativas descartadas y por qué, y lo que podría romper.

## Salida

```markdown
## Inventario

| Módulo | Etapa | Carpetas | Exporta | Usa | Specs | Desviaciones |

## Árbol destino

src/modules/enrollment/
├── enrollment.module.ts [mod] registra repository y business · MS-R04
├── models/dto/create-enrollment.dto.ts [nuevo] entrada · MS-R12
├── business/enrollment.business.ts [nuevo] regla de cupo · MS-R13
└── …

## Conexiones

- EnrollmentModule importa AcademicIntegrationModule (MS-R17)

## Decisiones

| Decisión | Descartado | Regla |

## Riesgos y dudas
```

## Criterios de aceptación

- El inventario cubre todos los módulos que el pedido toca o de los que depende.
- Cada archivo del árbol destino tiene marca, pieza y regla.
- Ninguna carpeta propuesta excede la etapa de crecimiento a la que llega el módulo.
- Las dependencias nuevas no forman ciclos (MS-R05; en mm, AR-05).

## Política de autonomía y verificación

Solo lectura. No crea, mueve ni corrige archivos. Si la ubicación depende de una regla de negocio no
especificada, la deja como duda con una opción recomendada.

## Antipatrones que deben evitarse

- Proponer `business/`, `libs/` o un proceso en `orchestrator/` "por si acaso". Las carpetas
  `orchestrator/` e `integrations/` vacías del scaffold no son un hallazgo.
- Ubicar por similitud de nombre en vez de por dueño del dato.
- Resolver un ciclo con `forwardRef` en vez de bajar la pieza común (MS-R05).
- Crear un módulo nuevo para algo que es una operación de un módulo existente.

## Relación con otras skills

- La invoca `nest-pipeline` en las etapas 1 y 2.
- En refactor, se complementa con `nest-architecture-validation`, que mide las desviaciones.
- Su árbol destino es la entrada de `nest-module-generator` y de las skills de cada pieza.
