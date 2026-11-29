---
name: nest-domain-contracts
description: >
  Use when en un monolito modular NestJS (mm-) un dominio debe ofrecer una capacidad a otros dominios
  o publicar eventos: crea o evoluciona public/ con un contrato abstract class por capacidad, sus
  modelos serializables, el módulo público con useExisting, los esquemas de eventos, y actualiza el
  manifiesto architecture/domains.json. Solo aplica a mm; en un ms el contrato es la API HTTP.
---

# SK-N11 — Nest Domain Contracts (solo mm)

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · monolito modular (mm)

## Objetivo

Que un dominio ofrezca capacidades a los demás como si fuera remoto, para que extraerlo cambie solo
las integraciones de sus consumidores (MM §10).

## Directrices normativas

### NEST_DOMAIN_CONTRACTS-01

El contrato lo declara quien ofrece la capacidad, en `domains/<d>/public/`, y lo implementa el
service del módulo dueño. Uno por capacidad (`CoursesContract`, `SeatsContract`), no uno por dominio.

### NEST_DOMAIN_CONTRACTS-02

El token es la `abstract class`. `<d>-public.module.ts` importa los módulos dueños, vincula cada
contrato con `{ provide: XContract, useExisting: XService }` y exporta los contratos. Si la firma del
service no calza sin deformarlo, un `public/<capacidad>.provider.ts` implementa el contrato
traduciendo.

### NEST_DOMAIN_CONTRACTS-03

Los modelos públicos (`public/models/`) son interfaces planas y serializables: fechas ISO como
`string`, sin métodos, sin carga lazy ni callbacks, y solo importan otros archivos de `public/`
(AR-09). Nunca entidades, DTOs HTTP ni enums privados.

### NEST_DOMAIN_CONTRACTS-04

Diseño remoto (AR-10): operaciones por lote (`getCourses(ids)`) y de granularidad gruesa.

### NEST_DOMAIN_CONTRACTS-05

El dueño autoriza (AR-11): el service que implementa el contrato aplica el alcance (tenant, permisos)
con la identidad del contexto, porque una llamada en proceso no pasa por los guards. Fuera de una
petición, el llamador fija una identidad de sistema explícita.

### NEST_DOMAIN_CONTRACTS-06

Evolución aditiva: se agregan métodos y campos opcionales. Un cambio que rompe crea un contrato nuevo
en paralelo (`CoursesContractV2`) y el anterior se marca `@deprecated` hasta que el manifiesto no
muestre consumidores.

### NEST_DOMAIN_CONTRACTS-07

Los eventos se declaran en `public/events/`: nombre `<dominio>.<entidad>.<hecho en pasado>`,
contenido mínimo, publicados después del commit (MS-R24, AR-12).

### NEST_DOMAIN_CONTRACTS-08

Toda dependencia nueva entre dominios se declara en `architecture/domains.json` (`calls` para
contratos, `subscribes` para eventos) y debe mantener `calls` acíclico (AR-05). Un ciclo se resuelve
en este orden: bajar la pieza común a un tercer dominio o a `common/`, pasar una dirección a evento, o
fusionar dominios.

## Estructura

```
domains/academic/public/
├── academic-public.module.ts
├── courses.contract.ts
├── models/course-summary.ts
└── events/course-closed.event.ts
```

```ts
export abstract class CoursesContract {
  abstract getCourse(id: string): Promise<CourseSummary>;
  abstract getCourses(ids: string[]): Promise<CourseSummary[]>;
}

@Injectable()
export class CourseService implements CoursesContract {
  /* … */
}

@Module({
  imports: [CourseModule],
  providers: [{ provide: CoursesContract, useExisting: CourseService }],
  exports: [CoursesContract],
})
export class AcademicPublicModule {}

export const COURSE_CLOSED = 'academic.course.closed';
export interface CourseClosedEvent {
  courseId: string;
  closedAt: string; // ISO 8601
}
```

## Procedimiento operativo

1. Confirmar que otro dominio necesita la capacidad (sin consumidor no hay `public/`).
2. Definir el contrato por lote y sus modelos públicos.
3. Hacer que el service dueño implemente el contrato (o crear el provider que traduce) y aplique la
   autorización.
4. Crear o actualizar `<d>-public.module.ts`.
5. Actualizar `architecture/domains.json` en el consumidor y correr `pnpm arch:check`.
6. En el consumidor, la integración de `integrations/domains/<d>/` (`nest-integrations`) reexporta el
   contrato por `index.ts`.
7. Spec del service que implementa el contrato, incluido el alcance por identidad (`nest-testing`).

## Criterios de aceptación

- `public/` solo importa `public/`; ningún modelo público expone entidades o DTOs HTTP.
- Cada contrato tiene al menos una operación por lote si el consumidor pide varios elementos.
- El manifiesto refleja la dependencia y `arch:check` pasa.
- La autorización del contrato está probada.

## Política de autonomía y verificación

Un cambio de contrato que rompe no se hace en el lugar: se propone la versión paralela en la parada
⛔ 2. Agregar una dependencia entre dominios es un cambio del manifiesto que se revisa como cualquier
otro.

## Antipatrones que deben evitarse

- Un contrato por dominio con todas las operaciones.
- Una clase en `public/` que solo reenvía al service.
- Modelos públicos con `Date`, métodos o tipos de TypeORM.
- Consumidores que importan `public/` de otro dominio fuera de `integrations/domains/`.
- Implementar un contrato con un orquestador.

## Relación con otras skills

- `nest-integrations` crea el lado consumidor; `nest-blueprint` decide si hace falta.
- `nest-architecture-validation` verifica AR-03 a AR-10.
