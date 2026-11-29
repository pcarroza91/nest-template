---
name: nest-business
description: >
  Use when hay que implementar o mover lógica de negocio en un backend NestJS modular (ms- o mm-):
  reglas, validaciones, transiciones de estado y cálculos del negocio en un business con interfaz
  fluida (init → reglas → terminal), síncrono y sin E/S, con sus constantes y su spec obligatorio; y
  cálculos puros genéricos en libs/. También para sacar ifs de negocio de services o controllers.
---

# SK-N07 — Nest Business

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Que toda decisión de negocio de un módulo viva en un solo lugar, se lea como una secuencia de reglas
y se pruebe sin base de datos ni red.

## Directrices normativas

### NEST_BUSINESS-01

El business centraliza la lógica de negocio completa del módulo (MS-R13): reglas, validaciones,
transiciones de estado y cálculos propios del negocio. Si el service o el controller tiene un `if` de
negocio, la regla está fuera de lugar.

### NEST_BUSINESS-02

Interfaz fluida: `init(...)` recibe todo lo que las reglas necesitan y **resetea todo el estado
interno**; cada regla devuelve `this`; un método terminal (`getEntity()`, `getResult()`) entrega el
resultado. Se registra como `@Injectable({ scope: Scope.TRANSIENT })`.

### NEST_BUSINESS-03

Todos sus métodos son síncronos y sin E/S. El service trae antes de `init()` lo que haga falta: de la
BD por el repository y de otros servicios o dominios por `integrations/`.

### NEST_BUSINESS-04

Los parámetros de negocio (umbrales, tasas, plazos) son constantes del propio business
(`const RULES = { … } as const`). Pasan a `config/` solo si deben cambiar por entorno.

### NEST_BUSINESS-05

Una regla que no se cumple lanza `BusinessRuleViolationException` con mensaje para el usuario y
`details` con los datos que la explican. Nunca `HttpException` (MS-R15).

### NEST_BUSINESS-06

Un lib (`libs/<cálculo>.lib.ts`) es un cálculo puro genérico sin regla de negocio (MS-R14): redondeo,
porcentajes, prorrateos, fechas. Se nombra por el cálculo, se exporta como funciones, no es provider y
no lanza excepciones de dominio. Si otro módulo lo necesita, baja a `common/`.

### NEST_BUSINESS-07

El spec del business es obligatorio: cada regla con un caso que pasa y uno que lanza, y un caso que
demuestra que `init()` resetea el estado.

## En ms y en mm

Igual en ambos. En mm, los datos de otro dominio llegan al business como modelos públicos (tipos de
`integrations/domains/<origen>/index.ts`), ya obtenidos por el service.

## Plantillas

```ts
// business/<x>.business.ts
const RULES = { MAX_PER_STUDENT: 6 } as const;

@Injectable({ scope: Scope.TRANSIENT })
export class EnrollmentBusiness {
  private enrollment!: Enrollment;
  private course!: CourseSummary;

  init(enrollment: Enrollment, course: CourseSummary): this {
    this.enrollment = enrollment;
    this.course = course;
    return this;
  }

  validateSeats(): this {
    if (this.course.capacity <= 0) {
      throw new BusinessRuleViolationException('El curso no tiene cupos disponibles', {
        courseId: this.course.id,
      });
    }
    return this;
  }

  getEntity(): Enrollment {
    return this.enrollment;
  }
}

// <x>.service.ts — el service encadena, no decide
const course = await this.academic.getCourse(dto.courseId);
const enrollment = this.business
  .init(this.repository.build(dto), course)
  .validateSeats()
  .getEntity();
return this.mapper.toResponseDto(await this.repository.save(enrollment));

// libs/rounding.lib.ts
export const roundTo = (value: number, decimals = 2): number =>
  Math.round(value * 10 ** decimals) / 10 ** decimals;
```

`src/modules/resource/business/resource.business.ts` es la referencia de una cadena con varias reglas
y un resultado de cálculo.

## Procedimiento operativo

1. Listar las reglas de los `CA-n` y de la HU; cada regla es un método con nombre de negocio.
2. Definir qué recibe `init()` y qué devuelve el terminal.
3. Escribir el spec junto con cada regla.
4. Ajustar el service para que traiga los datos antes de `init()` y encadene.
5. En refactor: mover `if` de negocio desde services o controllers sin cambiar mensajes ni códigos
   (los tests de caracterización deben seguir en verde).

## Criterios de aceptación

- Ningún método del business es `async` ni inyecta repositories, clients o `ConfigService`.
- `init()` resetea todo el estado; el provider es `TRANSIENT`.
- Cada regla tiene spec positivo y negativo.
- Los libs no son providers y no contienen reglas de negocio.

## Política de autonomía y verificación

Las reglas, umbrales y mensajes salen de la HU o del código existente. Si un umbral no está definido,
es una duda de la parada ⛔ 1, no un valor inventado.

## Antipatrones que deben evitarse

- Un business que consulta la BD o llama a otro servicio.
- Reglas repartidas entre service, controller y business.
- Constantes de negocio en `models/constants/` o en `config/` sin necesidad de entorno.
- Un lib con nombre de módulo (`enrollment.lib.ts`) o con reglas del negocio.

## Relación con otras skills

- `nest-module-generator` la invoca en la etapa de reglas; la ejecuta `nest-implementer`.
- `nest-testing` define el spec obligatorio.
