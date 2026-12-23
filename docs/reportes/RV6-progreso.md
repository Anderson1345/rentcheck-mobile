# RV6 — Progreso

Rama `feat/rv6-rediseno`, desde `main` = b445cec. Paquete: `..\_diseno\v6` (guía copiada en `docs/diseno/v6/`).

## F0 · Preparación — hecha
- Rama creada; `feat/ps-a2-precio` borrada (vacía).
- 58 dibujos en `assets/v6/` (732 KB), sin las fotos `f_*`.
- `VIBRATE` sale de `blockedPermissions`.
- OpenAPI del servidor: 96 rutas, **sí trae `/unidades/{id}/precio-sugerido`**, `emergencia` y la huella en la lista de recibos.
- Inventario en `RV6-inventario.md`.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| `src/__tests__/portalAcciones.test.tsx`, `src/__tests__/portalInquilino.test.tsx`, `src/mantenimiento/__tests__/mantenimiento.test.ts` | La unidad de prueba lleva `nombre` y `tipo` | El servidor ahora los entrega en el contrato del inquilino y los tipos los exigen |

## Siguiente paso
F1: tokens v6 en `src/tema.ts`, Figtree y piezas en `src/componentes/v6/`.
