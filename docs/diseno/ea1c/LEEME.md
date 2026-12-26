# Paquete de diseño EA1-C (aprobado por Jesús, 25/12/2026)

- El encargo está aparte, en `_diseno\app\EA1C-ENCARGO.md`, y **manda sobre las capturas**.
- `pantallas/*.jpg`: el aspecto, 360 de ancho a doble resolución. El nombre es el que cita el encargo. Personas, valores, fechas y fotos son de ejemplo. Ya vienen sin lo de las etapas siguientes.
- `figuras/*.webp`: van a `assets/v6/`. Hechas para RentCheck, sin derechos de terceros. `muro` viene en 1x y 2x para que mida 216 dp.
- `maqueta/index.html`: ábrela en el navegador y escoge «Usar». «Piezas» trae las reglas con su ejemplo. Los estilos exactos son las reglas del final del `<style>`, desde «el mismo diseño, mejor ordenado»; cómo se arma cada pantalla, en `n-visual.js`. No es código para copiar.

## Medidas (dp, a 360 de ancho)

| Pieza | Medidas |
|---|---|
| Margen lateral | 18 |
| Escena | Banda con esquinas de abajo de 30. Imagen de 218 de alto, 10 más ancha que el contenido a cada lado, sin deformar. Título 31/35 extranegrita. Bajada 17. Botón a 12 |
| Puertas de a 2 | Separación 26 vertical y 8 horizontal. Figura de 112 de alto, a lo ancho. Nombre 19 negrilla, centrado, máximo dos renglones. Dato 16 |
| Puertas de a 3 | Figura de 78 de alto. Nombre 17. Dato 15 |
| Caras | Tres columnas, separación 22 y 12. Foto de 92 de alto, esquinas de 20. Nombre 17 negrilla, a la izquierda |
| Fachada | Cielo `#CFE6F5`, azotea 16 más ancha que el muro. Ventana de 86 por 102, con 12 arriba. Losa clara (`#EFEBE2` a `#DFDACE`) con el nombre 17 negrilla y el estado 15. Andén de 14 |
| Respuesta puesta | Alto mínimo 78, línea de 1,5 `#E6EAE8`. Pregunta 16 `#56615D`, respuesta 20 negrilla, «Cambiar» 16 negrilla subrayado |
| Campo de buscar | Alto 62, esquinas de 31, borde de 2 `#C5CDCA`, tinta al escribir |
| Tira | De lado a lado, alto mínimo 92, ámbar suave o azul suave. Figura de 76 por 70. Título 19, dato 16 |
| Fila | Alto mínimo 80. Figura de 68 por 62 |
| Botón | Alto 64, píldora, texto 19 centrado. Doble: 18 |
| Barra | Figura de 40 por 38 en una píldora de 58 por 42; ámbar en la elegida. Nombre 14 |
| Cabecera con figura | Figura de 154 por 134, a la derecha |

Los colores son los de `src/tema.ts`: no hay ninguno nuevo, salvo los de la losa.
