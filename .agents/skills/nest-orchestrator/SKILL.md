---
name: nest-orchestrator
description: >
  Use when un proceso de un backend NestJS modular (ms- o mm-) escribe en varios módulos en un orden,
  con pasos que pueden fallar o que deben compensarse: crea orchestrator/<proceso>/ con su controller,
  la secuencia de pasos sobre los services de los módulos, la transacción local o la compensación en
  orden inverso, el estado pendiente si la compensación falla y su spec. También decide cuándo NO hace
  falta un orquestador.
---

# SK-N10 — Nest Orchestrator

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Coordinar procesos que no pertenecen a un solo módulo sin mover reglas fuera de sus dueños y sin
dejar estados a medias en silencio.

## Directrices normativas

### NEST_ORCHESTRATOR-01

Un orquestador existe solo si el proceso escribe en **varios** módulos con pasos que pueden fallar o
necesita compensación (MS §8.6, MS-R22). Si un módulo escribe lo suyo y lee de otros, va en su
service; si otros solo deben enterarse, service + evento.

### NEST_ORCHESTRATOR-02

Coordina, no decide: cada paso es una llamada al service de un módulo y las reglas viven en el
business de ese módulo. Un `if` de negocio en el orquestador es una regla fuera de lugar.

### NEST_ORCHESTRATOR-03

Tiene su propio controller y ningún módulo lo importa. Los endpoints simples de los módulos siguen
siendo directos.

### NEST_ORCHESTRATOR-04

Transacción si se puede, compensación si no: si todos los pasos escriben en la BD del propio servicio
(o dominio), corren en una sola transacción mediante un contexto transaccional compartido por los
repositories; el orquestador no toca `DataSource`. Los pasos que no entran en la transacción tienen
su paso inverso en el módulo dueño (`reserveSeat` → `releaseSeat`) y se compensan en orden inverso.

### NEST_ORCHESTRATOR-05

Si la compensación también falla, el proceso queda marcado como pendiente y se registra con
`requestId`; nunca se ignora en silencio. La excepción original es la que recibe el cliente.

### NEST_ORCHESTRATOR-06

Uno por proceso, nombrado por el proceso (`enrollment-process`). Un orquestador no llama a otro: los
pasos comunes son operaciones de un módulo.

## En ms y en mm

| Aspecto        | ms                                    | mm                                                                                                                      |
| -------------- | ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Ubicación      | `src/orchestrator/<proceso>/`         | `src/domains/<dueño-del-proceso>/orchestrator/<proceso>/`                                                               |
| Pasos de otros | Services de módulos e integraciones   | Además, contratos de otros dominios por `integrations/<origen>/`                                                        |
| Transacción    | Puede abarcar todos los pasos locales | Nunca abarca pasos de otro dominio: primero lo propio, cada paso remoto con su compensación en el dominio dueño (MM §7) |
| Contratos      | —                                     | Un orquestador nunca implementa un contrato de `public/` (AR-08)                                                        |

## Estructura

```
orchestrator/enrollment-process/
├── enrollment-process.module.ts          # importa los módulos e integraciones que coordina
├── enrollment-process.controller.ts
├── enrollment-process.orchestrator.ts
├── __tests__/                              # un spec por flujo y uno de compensaciones
└── models/                               # DTOs de entrada y salida del proceso
```

```ts
async enroll(dto: EnrollRequestDto): Promise<EnrollmentResponseDto> {
  await this.students.assertEligible(dto.studentId);
  await this.sections.reserveSeat(dto.sectionId);
  try {
    return await this.enrollments.create(dto.studentId, dto.sectionId);
  } catch (error) {
    await this.compensate(() => this.sections.releaseSeat(dto.sectionId), error);
    throw error;
  }
}
```

`compensate` registra y marca como pendiente si el paso inverso falla, y nunca reemplaza la
excepción original.

## Procedimiento operativo

1. Confirmar con la directriz 01 que hace falta un orquestador; si no, devolver el caso al service del
   módulo.
2. Listar los pasos en orden, el módulo dueño de cada uno y su paso inverso. Un paso sin inverso que
   puede fallar después de otro es un riesgo del plan.
3. Agregar a los módulos dueños las operaciones y sus inversos (con business y spec).
4. Escribir orquestador, controller y module; registrarlo en `app.module.ts` (o en el dominio).
5. Spec con services simulados: orden de los pasos y compensación de cada fallo, incluido el fallo de
   la compensación (`nest-testing`).

## Criterios de aceptación

- Existe un motivo de la directriz 01 en el plan.
- El orquestador no tiene `if` de negocio, no inyecta repositories ni `DataSource` y nadie lo importa.
- Cada paso que puede fallar después de otro tiene compensación probada.
- El fallo de una compensación queda registrado y marcado como pendiente.

## Política de autonomía y verificación

El orden de los pasos y sus inversos se acuerdan en el plan (parada ⛔ 2). Un paso inverso que el
módulo dueño no puede ofrecer es una duda de diseño, no algo que el orquestador resuelva.

## Antipatrones que deben evitarse

- Orquestador para un caso de un solo módulo.
- Envolver operaciones simples de los módulos en el orquestador.
- Llamar a otro orquestador o ser importado por un módulo.
- Tragar el error de una compensación.

## Relación con otras skills

- `nest-blueprint` decide si hace falta; `nest-business` aloja las reglas de cada paso.
- `nest-integrations` aporta los pasos remotos; `nest-testing`, el spec de compensación.
