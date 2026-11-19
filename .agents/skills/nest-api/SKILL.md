---
name: nest-api
description: >
  Use when hay que crear o modificar endpoints en un backend NestJS modular (ms- o mm-): controllers
  delgados que validan con DTOs y pipes, declaran cada operación en openapi/openapi.yaml, fijan el
  mensaje con ResponseMessage, aplican guards y Public, respetan el
  versionado (/api/v1, o /api/<dominio>/v1 en mm) y delegan en el service sin armar el sobre ni
  capturar excepciones.
---

# SK-N08 — Nest API

**Versión:** v0.1  
**Estado:** Borrador  
**Ámbito:** NestJS · microservicio modular (ms) y monolito modular (mm)

## Objetivo

Exponer el módulo por HTTP con un contrato exacto y documentado, sin lógica en el controller.

## Directrices normativas

### NEST_API-01

El controller declara rutas, valida la entrada con DTOs y pipes y delega en el service de
su módulo, el único que inyecta (MS-R06). Devuelve el dato plano: el sobre lo arma el interceptor
global y los errores el filtro global (MS-R16).

### NEST_API-02

Cada endpoint se declara en `openapi/openapi.yaml` en el mismo incremento: operación, parámetros de
ruta y query, respuesta con el sobre real (`ApiSuccess` o `ApiPaginated`) y errores (4xx y 500). El
controller no lleva decoradores de documentación (`@ApiTags`, `@ApiOperation`, `@ApiParam`,
`@ApiStandardResponse`, `@ApiPaginatedResponse`). Las escrituras llevan `@ResponseMessage('…')`.

### NEST_API-03

Ids de ruta con `ParseUUIDPipe` (o el pipe del tipo real). Query con un DTO que extiende
`PaginationQueryDto` en los listados. Sin `@Req()`/`@Res()` salvo necesidad justificada: rompen el
interceptor.

### NEST_API-04

Códigos HTTP: `POST` 201, `GET`/`PATCH` 200, `DELETE` 204 con `@HttpCode(HttpStatus.NO_CONTENT)`.
Acciones que no crean recurso (`POST /x/:id/approve`) llevan `@HttpCode(HttpStatus.OK)`.

### NEST_API-05

Rutas en plural y kebab-case (`/enrollments`, `/enrollments/:id/cancel`). Rutas que cuelgan de otro
recurso (`/students/:id/enrollments`) van en `<padre>-<x>.controller.ts` del mismo módulo.

### NEST_API-06

Autenticación: el endpoint queda protegido por defecto; `@Public()` solo con motivo en el plan. Si el
proyecto todavía no tiene un guard global (`APP_GUARD`), se informa como deuda en vez de agregar
`@UseGuards` por controller.

### NEST_API-07

Si un OpenAPI del repo fija rutas, nombres o códigos, manda el contrato.

## En ms y en mm

| Aspecto      | ms                                                            | mm                                                                                                                                               |
| ------------ | ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Prefijo      | `/api/v1/<xs>` (prefijo global y versionado URI de `main.ts`) | `/api/<d>/v1/<xs>` con `RouterModule.register([{ path: '<d>/v1', children: [...] }])` en el módulo del dominio, sin `enableVersioning` (MM §9.6) |
| Contrato     | `openapi/openapi.yaml`, único                                 | Un YAML por dominio (`openapi/<d>.yaml`), con rutas `/api/<d>/v1/…`                                                                              |
| Exposición   | Los endpoints del módulo                                      | Igual: los módulos exponen sus propios endpoints, nunca a través de `public/` ni de un orquestador (AR-02)                                       |
| Autorización | Guard + alcance en el service                                 | Además, el service que implementa un contrato aplica el alcance con la identidad del contexto (AR-11)                                            |

## Plantilla

```ts
@Controller('enrollments')
export class EnrollmentController {
  constructor(private readonly service: EnrollmentService) {}

  @Post()
  @ResponseMessage('Inscripción creada correctamente')
  create(@Body() dto: CreateEnrollmentDto): Promise<EnrollmentResponseDto> {
    return this.service.create(dto);
  }

  @Get()
  findAll(
    @Query() query: FindEnrollmentsQueryDto,
  ): Promise<PaginatedResultDto<EnrollmentResponseDto>> {
    return this.service.findAll(query);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    return this.service.remove(id);
  }
}
```

`src/modules/resource/resource.controller.ts` es la referencia completa.

## Procedimiento operativo

1. Tomar las rutas del plan o del OpenAPI.
2. Verificar que existan los DTOs (`nest-models`) y los métodos del service.
3. Escribir el controller; registrarlo en el `*.module.ts`.
4. Actualizar `openapi/openapi.yaml` en el mismo cambio: la operación, sus parámetros, la respuesta con
   el sobre (`ApiSuccess` o `ApiPaginated`) y los errores de la ruta (400, 404, 409… según aplique).
5. Probar con un e2e por endpoint: ruta, 400 de validación, sobre y código (`nest-testing`). `pnpm test:e2e`
   verifica además el contrato: rutas contra `paths` y cada respuesta contra su esquema.
6. Revisar `/api/docs` en dev si hace falta ver la documentación renderizada.

## Criterios de aceptación

- El controller solo inyecta el service de su módulo y no tiene `try/catch` ni lógica.
- Cada endpoint está declarado en `openapi/openapi.yaml` y el test de contrato lo verifica.
- Los códigos HTTP coinciden con la documentación y el e2e.
- Ningún `@Public()` sin motivo en el plan.

## Política de autonomía y verificación

Rutas, verbos y códigos salen del contrato o del plan. No se agregan endpoints "de conveniencia" que
el pedido no incluye.

## Antipatrones que deben evitarse

- Armar `{ success, data }` en el controller.
- Capturar excepciones para devolver otro código.
- Inyectar repositories o services de otros módulos en el controller.
- `@Res()` para fijar el status manualmente.

## Relación con otras skills

- `nest-module-generator` la invoca; `nest-models` aporta los DTOs; `nest-testing`, los e2e.
