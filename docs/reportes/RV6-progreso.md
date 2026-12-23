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

## F1 · Sistema — hecha
- `src/tema.ts`: `v6`, `tipografiaV6` y `TemaV6` son el sistema. `colores`, `v2` y `v5` quedan como **alias** a la paleta v6 para lo que falta migrar; se borran en F8.
- Figtree (5 pesos) es la única letra que se carga. Los paquetes de Manrope, Bricolage y Plex Mono se desinstalan en F8.
- `src/componentes/v6/`: Boton, Acciones (Pildora, Enlace, BotonDoble), Opciones (BarraOpciones, OpcionConCirculo, Interruptor, Casilla), Listas (Fila, PendientePrincipal, Cuadricula, Celda, Pasos, AvisoV6, Dato, Etiqueta), Cabeceras (Titulo, Cifra, Momento, Lugar), Lugar, Escena (VentanaMes, LeyendaVentanas, Edificio), Pantalla y Grupo, BarraInferior, Dibujo, Icono, Textos.
- Las piezas base viejas toman la v6 por dentro: `v5/Boton`, `Segmento`, `BotonTexto` y `BotonAtras` delegan en v6; `Boton`, `PantallaV5`, `HojaInferior`, `EsqueletoV2`, `EstadoVacio`, `CampoTexto`, `Controles` y `FilaNavegacion` cambiaron de estilo.
- Los dos layouts de pestañas usan `v6/BarraInferior`. Arrendador: Inicio, Inmuebles, **Pagos, Contratos**, Cuenta.
- Galería en `/galeria-v6` (solo `__DEV__`), en lugar de la v5. Se borraron `BarraInferiorTexto` y `v5/pestanas` (sin usos).
- Plata: `centavosAPesosTexto` escribe `$1.250.000`, sin espacio.

### Decisiones
- Los dibujos grises de la barra son archivos propios (`assets/v6/barra/`): los filtros de imagen no funcionan en todos los Android.
- `v5/Boton` va compacto si su estilo trae `flex` (dos en una fila).
- En «no encontrado» ya no hay un segundo botón «Volver»: el de la cabecera ahora está escrito y hace lo mismo.

### Pruebas existentes modificadas
| Archivo | Cambio | Motivo |
|---|---|---|
| 39 archivos de prueba con montos | `$ N` → `$N` | El dinero va sin espacio (LEEME §2) |
| `src/cobro/__tests__/whatsapp.test.ts` | `%24%201.000` → `%241.000` | Lo mismo, en el enlace codificado |
| `src/__tests__/pantallas.test.tsx` | La única letra permitida es Figtree | Cambio de letra |
| `v5/__tests__/textosYFilas`, `controles`, `estadosDeBorde`; `v2/__tests__/ventanaV5`; `__tests__/CampoFormulario` | Colores y medidas de la v6 (botón 64, campo 58, etiqueta 17, ceja 15); el vacío ya no lleva ventana punteada | Solo aspecto; se conserva lo que mide comportamiento |
| `v5/__tests__/barraInferior` → `v6/__tests__/barraInferior`; bloque de la barra de `componentesV2` | Se muda con la pieza; raya en lugar de píldora ámbar; orden nuevo | La barra es de la v6 |
| `navegacionArrendador`, `panelArrendador` | Orden de las pestañas | Pagos va antes que Contratos |
| `v5/__tests__/galeriaV5` → `v6/__tests__/galeriaV6`; `apkDemo`, `accesoRediseno` | Galería v6; se quitó la comprobación del color ámbar de «Ver mi contrato» | Galería nueva; el botón principal es de tinta |

## Siguiente paso
F2: pantallas 9–11, 13–22 y 40.
