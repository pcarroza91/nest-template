---
name: nest-persistence
description: >
  Use when hay que crear o modificar la persistencia de un módulo NestJS modular (ms- o mm-): entidad
  TypeORM con tipos portables entre motores, repository que falla pronto (EntityNotFoundException,
  DuplicateEntityException) y pagina con PaginatedResultDto, mapper entidad → DTO, y el esquema
  (synchronize solo en dev, migraciones; en mm, tablas sin prefijo con nombre único y sin relaciones
  entre dominios).
---

# SK-N06 — Nest Persistence

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Que los datos del módulo entren y salgan por una sola puerta, con errores explícitos y sin que el
modelo de persistencia se filtre fuera del módulo.

## Directrices normativas

### NEST_PERSISTENCE-01

La entidad usa tipos portables (MS-R10): `varchar` con largo para strings y enums (el valor del enum
de `models/enums/`), `decimal` con `transformer` que devuelve `number`, `PrimaryGeneratedColumn('uuid')`
para ids, `CreateDateColumn`/`UpdateDateColumn` y `DeleteDateColumn` si hay soft delete. Nunca
`enum` nativo, `jsonb`, arrays de Postgres ni tipos propietarios.

### NEST_PERSISTENCE-02

Las reglas de unicidad tienen índice único en la entidad además de la verificación en el repository:
la verificación da el mensaje, el índice evita la carrera.

### NEST_PERSISTENCE-03

El repository es la única pieza que inyecta `Repository<T>`, `DataSource` o `EntityManager`
(MS-R08); hay uno por entidad.

### NEST_PERSISTENCE-04

El repository falla pronto (MS-R09): `findOneById` devuelve `Promise<T>` o lanza
`EntityNotFoundException`; crear un duplicado lanza `DuplicateEntityException`; los listados
devuelven `PaginatedResultDto<T>`. Nunca `Promise<T | null>` ni arrays sueltos.

### NEST_PERSISTENCE-05

Los listados usan query builder con parámetros nombrados; el orden sale de un enum cerrado del query
DTO, nunca de un string libre.

### NEST_PERSISTENCE-06

El mapper es el único lugar que arma un DTO de salida: funciones puras, sin E/S; convierte decimales a
`number` y fechas a ISO. Puede usar `libs/`.

### NEST_PERSISTENCE-07

`synchronize` solo se admite en `dev` (MS-R23). Mientras el proyecto no tenga migraciones, cualquier
cambio de entidad se informa en el plan como cambio de esquema a aplicar en `qa` y `prod`.

## En ms y en mm

| Aspecto        | ms                                                                                                          | mm                                                                                                                 |
| -------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| Tablas         | En el esquema de la base del servicio (`DB_SCHEMA`)                                                         | Solo su nombre, sin prefijo ni schema por dominio, y único en todo el monolito: `@Entity('enrollments')` (MM §9.1) |
| Datos de otros | De otro servicio: solo el id                                                                                | De otro dominio: solo el id. Sin relaciones de TypeORM, FKs ni joins entre dominios                                |
| Migraciones    | `src/migrations/` cuando existan                                                                            | `src/domains/<d>/database/migrations/`, solo sus tablas, con su propia tabla de registro (AR-01)                   |
| Transacciones  | Contexto compartido entre repositories (p. ej. `typeorm-transactional`) cuando un proceso escribe en varios | Nunca abarcan otro dominio (AR-12)                                                                                 |

## Plantillas

```ts
// entities/<x>.entity.ts
@Entity('enrollments')
export class Enrollment {
  @PrimaryGeneratedColumn('uuid') id!: string;

  @Index()
  @Column({ type: 'varchar', length: 36 }) studentId!: string; // id de otro servicio o dominio

  @Column({ type: 'varchar', length: 20, default: EnrollmentStatus.Pending })
  status!: EnrollmentStatus;

  @Column({ type: 'decimal', precision: 14, scale: 2, default: 0, transformer: decimalToNumber })
  fee!: number;

  @CreateDateColumn() createdAt!: Date;
  @UpdateDateColumn() updatedAt!: Date;
  @DeleteDateColumn({ nullable: true }) deletedAt!: Date | null;
}

// repositories/<x>.repository.ts
async findOneById(id: string): Promise<Enrollment> {
  const enrollment = await this.repository.findOne({ where: { id } });
  if (!enrollment) throw new EntityNotFoundException(EnrollmentRepository.ENTITY_NAME, id);
  return enrollment;
}

// mappers/<x>.mapper.ts
toResponseDto(enrollment: Enrollment): EnrollmentResponseDto {
  return { id: enrollment.id, status: enrollment.status, createdAt: enrollment.createdAt.toISOString() };
}
```

`src/modules/resource/repositories/resource.repository.ts` es la referencia de paginación con filtros.

## Procedimiento operativo

1. Enums en `models/enums/` antes que la entidad (`nest-models`).
2. Entidad → repository → mapper; registrar `TypeOrmModule.forFeature([<X>])`, repository y mapper
   en el `*.module.ts`.
3. Specs: mapper unitario; repository por e2e con SQLite (`nest-testing`).
4. Declarar en el plan el cambio de esquema y cómo se aplica fuera de `dev`.

## Criterios de aceptación

- La entidad no usa tipos propietarios y no se importa fuera del módulo.
- Ningún método del repository devuelve `null` ni un array suelto en un listado.
- Las reglas de unicidad tienen índice único.
- El mapper es el único que construye DTOs de salida.
- En mm, ninguna relación ni FK apunta a otro dominio.

## Política de autonomía y verificación

Largos, precisión y nulabilidad salen del contrato o del modelo de datos; si no están, se proponen
como supuestos. Nunca se activa `synchronize` fuera de `dev` ni se borra una columna sin plan de datos.

## Antipatrones que deben evitarse

- Devolver la entidad desde el service o el controller.
- `findOne` que devuelve `null` y deja al service decidir.
- Ordenar con `` `x.${query.sortBy}` `` sin enum cerrado.
- Relaciones de TypeORM hacia entidades de otro dominio (mm).

## Relación con otras skills

- `nest-module-generator` la invoca para la etapa de persistencia.
- `nest-models` define los enums y DTOs que usa; `nest-testing` cubre mapper y repository.
