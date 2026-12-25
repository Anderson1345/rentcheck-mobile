# EA1 — Progreso

Encargo: `..\_diseno\app\EA1-ENCARGO.md`. Rama `feat/ea1-etapas-1-3`, desde `main` (152208d, con RV6).

## Línea base (en `main`, 24/12/2026)
- `npx tsc --noEmit`: sin errores.
- `npx jest --maxWorkers=2`: 174 suites, 3485 pruebas, todas pasan (204 s).

Al regenerar los tipos, `tsc` señala: `ANULADO` en `enviados.tsx`, 14 `TipoAlerta`, `EFECTIVO_NO_RECIBIDO` y los
datos de prueba de pagos, solicitudes, contratos y panel. Es la lista de trabajo de A0.

## A0 · Base
Plan:
1. Tipos nuevos; módulos de `src/api/` y `src/consultas/` por tema, con claves que cuelgan de la raíz de cada rol.
2. `api.post`/`patch` con cabeceras (clave de idempotencia) y descarga de PDF con el token.
3. `useEnvio`: un solo envío a la vez, refresca todo lo del rol, el error no borra lo escrito.
4. Presentación de todo estado de pago, con respaldo para un valor desconocido y para el servidor viejo.
5. 14 alertas con dibujo, título y destino; textos de los códigos nuevos.
6. Seis piezas y 7 dibujos en la galería.
7. Nulos en cédula, matrícula y mascotas; «arriendo» en los errores de la unidad.

Hecho:
- Tipos regenerados. Lo que un servidor viejo no manda es opcional (`ConServidorViejo`), así TypeScript obliga a decir qué se ve sin ese dato.
- `src/pagos/situacion.ts`: cómo está un pago; un valor desconocido se dice «Pago», sin color.
- `servidor` y `navegacion` en `src/pruebas/`: caminos enteros con un servidor de mentira.
- Ruta desconocida en el servidor viejo (404 «Cannot POST …»): «Esto todavía no está disponible».
- Al editar un inmueble sin matrícula se puede guardar lo demás sin inventarla.

Pruebas existentes cambiadas:
| Prueba | Antes | Después | Motivo |
|---|---|---|---|
| `alertas/__tests__/presentacion.test.ts` | 19 tipos | 33 tipos | El servidor tiene 14 más |
| `unidadesPantallas.test.tsx` | «Escribe el canon base.» | «Escribe el arriendo.» | A0.6 |
| `api/__tests__/errores.test.ts` | ejemplo 404 con mensaje «Cannot GET /x» | mensaje «El pago no existe.» | «Cannot GET» ahora significa que el servidor no conoce la ruta |
| `galeriaV6.test.tsx` | 9 secciones | 13 | Se agregan las piezas nuevas |

Pruebas de lo tocado: 53 suites, 1203 pruebas, bien (más las nuevas de A0).
