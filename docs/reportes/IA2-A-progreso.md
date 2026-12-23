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

## Fase 3 · Contrato en una frase — hecha (con los ajustes B y C)
- En el chat: «Contrato por revisar» con sus datos, lo que falta, los avisos, la unidad para elegir y los botones «Revisar contrato» y «Guardar borrador».
- `src/contratos/borradorAsistente.ts` convierte el borrador al del formulario; lo dicho manda sobre las sugerencias de la unidad. El borrador viaja por la memoria y el formulario lo suelta al recibirlo.
- Un solo borrador en el teléfono, como antes: ahora recuerda de qué mensaje salió, para saber si es el mismo («Guardado en Contratos») y marcar «Contrato creado».
- Con otro guardado, el chat pregunta; usar el nuevo no borra el anterior ni al crear ni al salir sin guardar.
- Texto del servidor: primera línea, preguntas, lo que no se pudo y avisos que la ficha no muestra; lo demás en «Ver todo».
- «Escribirlo en una frase» en el primer paso de Nuevo contrato.
- `src/__tests__/asistentePuntaAPunta.test.tsx` recorre las pantallas reales con la API simulada.
