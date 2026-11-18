# Plan <id> — <título>

| Campo     | Valor                            |
| --------- | -------------------------------- |
| Modo      | HU · Refactor · Crear · Proyecto |
| Topología | ms · mm (dominio: `<d>`)         |
| Tamaño    | S · M · L                        |
| Estado    | Borrador · Aprobado · Cerrado    |

## Criterios de aceptación

| CA   | Criterio verificable | Evidencia prevista (test o comando) |
| ---- | -------------------- | ----------------------------------- |
| CA-1 |                      |                                     |

## Árbol destino

```
src/modules/<x>/
├── <archivo>        [nuevo|mod|mover desde …|eliminar]  pieza · regla
```

## Decisiones

| Decisión | Alternativa descartada | Regla o sección |
| -------- | ---------------------- | --------------- |

## Incrementos (o bloques, en refactor)

Cada uno deja el sistema compilando y con tests en verde.

### 1. <nombre>

- **Skill:** `nest-…` · **Agente:** `nest-scaffolder` | `nest-implementer` | principal
- **Archivos:** lista cerrada
- **Código parcial:**

```ts
// firma, forma del DTO o cadena del business; lo que fija la decisión
```

- **Test:** qué spec prueba este incremento y qué `CA-n` cubre
- **Parada:** no | sí (motivo)

## Riesgos

| Riesgo | Mitigación |
| ------ | ---------- |

## Fuera de alcance / deuda

-
