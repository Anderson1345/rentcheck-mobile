# EA1-C · Progreso (fases C2 a C9)

Encargo: `..\_diseno\app\EA1C-ENCARGO.md`. Diseño: `docs/diseno/ea1c/`. Rama `feat/ea1-etapas-1-3`. Sin push ni merge.
Si la sesión se corta, se retoma en la primera fase sin marcar.

| Fase | Qué | Estado | Etiqueta |
|---|---|---|---|
| C1 | Conexión (65e055a y 6e69ea2) | Hecha | `ea1c-c1`, `ea1c-c1b` |
| C2 | Figuras y piezas | Hecha | `ea1c-c2` |
| C3 | Inicio y «Busca o pregunta algo» | Pendiente | `ea1c-c3` |
| C4 | Inmuebles y el lugar | Pendiente | `ea1c-c4` |
| C5 | Pagos y el mes | Pendiente | `ea1c-c5` |
| C6 | Contratos y papeles | Pendiente | `ea1c-c6` |
| C7 | Arreglos, servicios, Cuenta y lo demás | Pendiente | `ea1c-c7` |
| C8 | Que cualquiera la pueda usar | Pendiente | `ea1c-c8` |
| C9 | Cierre e inventario | Pendiente | `ea1c-c9` |

## Línea base (6e69ea2, 25/12/2026)

- `npm run lint`: salida 0, sin avisos. `npx tsc --noEmit`: salida 0.
- `npm test`: 196 suites, 4088 pruebas, 263 s. **19 fallaron, todas en `ea1PagosArrendador`**, por tiempo agotado (5 s) mientras el
  equipo hacía otra cosa; sola pasa 21 de 21, y el mismo commit había dado 4088 de 4088 en 218 s el mismo día.
- `assets/v6`: 695.202 bytes (675.208 sin `barra/`).
- Peticiones al abrir (de `ea1cCaida.test.tsx`): ver «Peticiones» abajo.

## Lo que decidí solo

- C2 · El ladrillo se repite con copias de la imagen y no con `resizeMode="repeat"`: eso no se podía comprobar aquí en Android.
- C2 · «Nada de fondos de color detrás de una figura» se aplicó también a las caras, las tarjetas y las portadas sin foto.
- C2 · `Fachada` (en `Escena.tsx`) reemplaza a `VentanasGrandes`: los meses y las personas usan la misma pieza.
- C2 · El botón solo admite los íconos que permite el encargo; los demás se quitaron de cada llamado. El renglón de apoyo de un
  botón (`detalle`) quedó solo donde cambia la decisión, y va encima.
- C2 · Con letra grande, si el nombre de una puerta no cabe en dos renglones, la puerta va en una fila con la figura al lado.

## Pruebas que cambiaron

- C2 · `piezas`, `barraInferior`, `letraGrande`, `PortadaInmueble`: el aspecto nuevo (botón sin círculo, píldora ámbar, fachada en vez
  de ventanas sueltas, sin color detrás de la figura). `cuadernoArrendador` y `panelArrendador`: el renglón de apoyo del botón ya no
  está o va encima. Nueva: `piezasEa1c`.
