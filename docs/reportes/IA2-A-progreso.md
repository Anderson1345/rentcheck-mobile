# IA2-A · Progreso

Rama `feat/ia2-a-asistente` (carril A, dueño de compartidos).

## Fase 1 · Contrato y conversación — hecha
- `docs/api/openapi.json` descargado del servidor y tipos regenerados: `RespuestaAsistenteDto` trae `tarjetas`, `fuentes_legales`, `borrador` y `calculado_en`.
- `src/asistente/respuesta.ts`: lee los campos nuevos con tolerancia (opcionales; lo desconocido se ignora).
- `src/asistente/memoria.ts`: la conversación vive en memoria, por usuario y rol, fuera de la pantalla (ajuste A). La borran «Nueva consulta» y la sesión (arrancar, entrar, cerrar, 401).
- «Consultado a las…» usa `calculado_en` en hora de Bogotá; con un servidor anterior, la hora de recepción. Si ya es otro día, agrega la fecha.

## Fase 2 · Tarjetas y fuentes — hecha
- `TarjetaRespuesta` (CIFRAS, BARRAS, LISTA) y `FuentesLegales`, escritas sobre el mismo papel de la respuesta.
- BARRAS reutiliza la gráfica de Ingresos: barra = año preguntado, contorno = año anterior. Con más de 6 meses va la inicial; el mes tocado se lee completo debajo.
- El destino que ya abre una fila no se repite como botón.
