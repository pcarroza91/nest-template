---
name: nest-models
description: >
  Use when hay que crear o revisar la carpeta models/ de un módulo NestJS modular (ms- o mm-): DTOs
  de entrada, actualización, listado y salida con class-validator y Swagger, enums, interfaces, tipos
  y constantes; o, en un monolito modular, los modelos públicos serializables de public/. Aplica las
  reglas de la guía (Update con PartialType sin redeclarar, Query que extiende PaginationQueryDto,
  salida nunca es la entidad, el OpenAPI externo manda).
---

# SK-N05 — Nest Models

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Definir el contrato de datos de un módulo con tipos exactos y validación en el borde, sin lógica y
sin dependencias hacia el resto del módulo.

## Directrices normativas

### NEST_MODELS-01

`models/` solo define: sin lógica, sin E/S, sin services ni ORM, y no importa ninguna otra pieza del
módulo (MS-R11). Los DTOs pueden usar decoradores de `class-validator`, `class-transformer` y
`@nestjs/swagger`.

### NEST_MODELS-02

Cada subcarpeta aparece cuando hace falta (MS §4.2). Un módulo en etapa contrato suele tener solo
`dto/` y `enums/`; existen los DTOs que las rutas usan.

### NEST_MODELS-03

`update-<x>.dto.ts` es `PartialType(OmitType(Create<X>Dto, [inmutables] as const))` y **no vuelve a
declarar ningún campo** (MS-R12). Redeclarar anula lo opcional y puede dejar campos con tipo
`undefined`.

### NEST_MODELS-04

`find-<x>s-query.dto.ts` extiende `PaginationQueryDto` y solo suma filtros. Los campos de orden son
enums cerrados, nunca un string libre que llegue al query builder.

### NEST_MODELS-05

`<x>-response.dto.ts` nunca es la entidad ni la extiende; solo el mapper lo arma (MS-R10). Las fechas
salen en ISO 8601.

### NEST_MODELS-06

Los enums viven en `models/enums/`, uno por archivo, con valores string. La entidad importa el enum
desde `models/`, nunca al revés.

### NEST_MODELS-07

Si un OpenAPI externo fija nombres y formas (por ejemplo `snake_case`), manda el contrato: se respeta
tal cual, sin "mejorar" nombres.

### NEST_MODELS-08

Visibilidad: `dto/` y `enums/` son públicos; `interfaces/`, `types/` y `constants/` son privados del
módulo (MS-R04). Los umbrales y tasas de negocio no van a `constants/`: son del business (MS-R13).

## En ms y en mm

| Aspecto                             | ms                           | mm                                                                                                                                                                   |
| ----------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ubicación                           | `src/modules/<x>/models/`    | `src/domains/<d>/modules/<x>/models/`                                                                                                                                |
| Lo que ven otros                    | `models/dto`, `models/enums` | Dentro del dominio, igual. **Hacia otros dominios**, solo `domains/<d>/public/models/`                                                                               |
| Modelos públicos (`public/models/`) | —                            | Interfaces planas y serializables: fechas como `string` ISO, sin clases, sin métodos, sin decoradores HTTP; solo importan otros archivos de `public/` (AR-09, MM §5) |
| Tipos de otro dominio               | —                            | Se importan desde `integrations/<origen>/index.ts`, nunca desde `public/` del otro dominio (AR-03)                                                                   |

## Plantillas

```ts
// models/enums/<x>-status.enum.ts
export enum EnrollmentStatus {
  Pending = 'PENDING',
  Active = 'ACTIVE',
}

// models/dto/create-<x>.dto.ts
export class CreateEnrollmentDto {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  studentId!: string;

  @ApiPropertyOptional({ enum: EnrollmentStatus, default: EnrollmentStatus.Pending })
  @IsOptional()
  @IsEnum(EnrollmentStatus)
  status?: EnrollmentStatus;
}

// models/dto/update-<x>.dto.ts — sin cuerpo
export class UpdateEnrollmentDto extends PartialType(
  OmitType(CreateEnrollmentDto, ['studentId'] as const),
) {}

// models/dto/find-<x>s-query.dto.ts
export class FindEnrollmentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: EnrollmentStatus })
  @IsOptional()
  @IsEnum(EnrollmentStatus)
  status?: EnrollmentStatus;
}

// models/dto/<x>-response.dto.ts
export class EnrollmentResponseDto {
  @ApiProperty({ format: 'uuid' }) id!: string;
  @ApiProperty({ enum: EnrollmentStatus }) status!: EnrollmentStatus;
  @ApiProperty({ format: 'date-time' }) createdAt!: string;
}
```

Los números que llegan por query o como string llevan `@Type(() => Number)`; el `ValidationPipe`
global corre con `enableImplicitConversion: false`.

## Procedimiento operativo

1. Leer el árbol destino y, si existe, el OpenAPI o contrato que fija las formas.
2. Listar las rutas del módulo y derivar los DTOs que cada una usa; nada más.
3. Crear enums antes que DTOs; DTOs antes que interfaces internas.
4. Si el módulo existente usa la estructura previa (`dto/` en la raíz del módulo), no mezclar: seguir
   la existente y registrar la migración como deuda, salvo que el pedido sea un refactor.
5. Verificar con `pnpm exec tsc --noEmit -p tsconfig.json`.

## Criterios de aceptación

- `models/` no importa repository, service, business, mapper, entidad ni ORM.
- El Update DTO no redeclara campos; el Query extiende `PaginationQueryDto`.
- Todo campo de entrada tiene validación y documentación Swagger.
- Ningún DTO de salida expone la entidad.
- En mm, `public/models` solo importa `public/`.

## Política de autonomía y verificación

No inventar campos, longitudes ni formatos: salen del contrato, de la entidad o se preguntan. Las
validaciones dudosas se proponen y se marcan como supuestos.

## Antipatrones que deben evitarse

- Reutilizar la entidad como DTO de entrada o salida.
- Redeclarar campos en un DTO derivado con `PartialType`/`OmitType`.
- Un string libre para `sortBy` u otro campo que termine en una consulta.
- Constantes de negocio en `models/constants/`.
- Exportar `interfaces/` o `types/` a otros módulos.

## Relación con otras skills

- Primer incremento de `nest-pipeline` en la etapa 5; lo ejecuta `nest-scaffolder` en M y L.
- `nest-persistence` usa los enums; `nest-api` usa los DTOs; `nest-domain-contracts` define los
  modelos de `public/` en mm.
- `typescript-standards` para tipos y nulabilidad.
