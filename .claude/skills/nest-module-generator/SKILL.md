---
name: nest-module-generator
description: >
  Use when hay que crear un módulo nuevo en un backend NestJS modular (ms- o mm-) o hacerlo crecer de
  etapa (contrato con stubs, persistencia, reglas): esqueleto de carpetas, *.module.ts, controller y
  service iniciales, registro en app.module o en el módulo del dominio, y exportar solo el service.
  Coordina las skills de cada pieza para un CRUD o un recurso completo.
---

# SK-N04 — Nest Module Generator

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Que cada módulo nazca con la anatomía de la MS §4 en la etapa que necesita, ni una carpeta más, y
que crezca sin reorganizarse.

## Directrices normativas

### NEST_MODULE_GENERATOR-01

El módulo nace en la etapa de crecimiento que el pedido exige (MS §4.9) y solo con sus carpetas:

| Etapa                      | Archivos y carpetas                                                     | Qué registra el `*.module.ts`                                                   |
| -------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Contrato                   | `<x>.module.ts`, `<x>.controller.ts`, `<x>.service.ts`, `models/`       | controller y service; el service devuelve stubs tipados con `TODO(<requisito>)` |
| Persistencia               | + `entities/`, `repositories/`, `mappers/`, `tests/` y `tests/support/` | + `TypeOrmModule.forFeature([<X>])`, repository y mapper                        |
| Reglas                     | + `business/` (con spec)                                                | + business                                                                      |
| Cálculo genérico           | + `libs/` (en cualquier etapa)                                          | nada: los libs no se registran                                                  |
| Datos de otro servicio     | ninguna carpeta                                                         | + el `<Dominio>IntegrationModule`                                               |
| Solo combina otros módulos | archivos principales + `models/`, sin entidad                           | + los módulos dueños                                                            |

### NEST_MODULE_GENERATOR-02

`<x>` es el nombre del módulo en singular y kebab-case (`enrollment`); `<X>` en PascalCase. Las
clases llevan el sufijo de su pieza: `EnrollmentService`, `EnrollmentRepository`,
`EnrollmentBusiness`, `EnrollmentMapper`.

### NEST_MODULE_GENERATOR-03

El `*.module.ts` **exporta solo el service** (MS-R04). Un controller adicional para rutas que cuelgan
de otro recurso se llama `<padre>-<x>.controller.ts` y delega en el mismo service.

### NEST_MODULE_GENERATOR-04

El módulo de referencia es `src/modules/resource/` (o el de ejemplo del dominio en mm). Se copia su
forma, no su contenido: ninguna regla, campo ni texto de `resource` debe quedar en el módulo nuevo.

### NEST_MODULE_GENERATOR-05

Subir de etapa no reorganiza lo existente: se agregan carpetas y registros; los stubs `TODO(…)` se
reemplazan y desaparecen en el mismo incremento.

## En ms y en mm

| Aspecto                | ms                                   | mm                                                                                         |
| ---------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------ |
| Ubicación              | `src/modules/<x>/`                   | `src/domains/<d>/modules/<x>/`                                                             |
| Registro               | `imports` de `src/app.module.ts`     | `imports` de `src/domains/<d>/<d>-domain.module.ts`; `app.module.ts` solo importa dominios |
| Rutas                  | `@Controller('<xs>')` bajo `/api/v1` | `RouterModule` del dominio con `path: '<d>/v1'` y el módulo en `children` (MM §9.6)        |
| Ofrecer a otro dominio | —                                    | Lo agrega `nest-domain-contracts` en `public/`, no el módulo                               |

## Plantilla del `*.module.ts`

```ts
@Module({
  imports: [TypeOrmModule.forFeature([Enrollment]), AcademicIntegrationModule],
  controllers: [EnrollmentController],
  providers: [EnrollmentService, EnrollmentRepository, EnrollmentMapper, EnrollmentBusiness],
  exports: [EnrollmentService],
})
export class EnrollmentModule {}
```

Stub en etapa contrato:

```ts
findOne(id: string): Promise<EnrollmentResponseDto> {
  // TODO(HU-123): reemplazar por repository + mapper
  return Promise.resolve({ id, status: EnrollmentStatus.Pending, createdAt: '2026-01-01T00:00:00.000Z' });
}
```

## Procedimiento operativo

1. Tomar del árbol destino (`nest-blueprint`) la etapa y las carpetas del módulo.
2. Crear en este orden, invocando la skill de cada pieza:
   1. `models/` → `nest-models`
   2. `entities/`, `repositories/`, `mappers/` → `nest-persistence`
   3. `business/`, `libs/` → `nest-business`
   4. `<x>.service.ts` (coordina; MS-R07)
   5. `<x>.controller.ts` → `nest-api`
   6. `<x>.module.ts` y su registro
3. Specs en el mismo incremento que su pieza (`nest-testing`).
4. Verificar: `pnpm exec tsc --noEmit -p tsconfig.json` y `pnpm test`; arrancar con
   `pnpm start:dev` si el cambio toca el registro de módulos.

## Criterios de aceptación

- Solo existen las carpetas de la etapa alcanzada.
- El `*.module.ts` exporta solo el service y está registrado donde corresponde.
- No quedan nombres, textos ni reglas del módulo de referencia.
- No quedan stubs `TODO(…)` de una etapa ya superada.

## Política de autonomía y verificación

El nombre del módulo, sus rutas y su etapa salen del plan. Si el pedido no permite decidir la etapa,
se elige la menor que cumple los `CA-n` y se declara como supuesto.

## Antipatrones que deben evitarse

- Crear todas las carpetas de la MS §4.8 "por completitud".
- Exportar repository, mapper o business.
- Registrar un módulo de mm en `app.module.ts` en vez de en su dominio.
- Copiar `resource` y dejar restos (`RES-`, reglas de cálculo, textos).

## Relación con otras skills

- `nest-pipeline` la usa en las etapas 3 y 5; los pasos mecánicos los ejecuta `nest-scaffolder`.
- Coordina `nest-models`, `nest-persistence`, `nest-business`, `nest-api` y `nest-testing`.
