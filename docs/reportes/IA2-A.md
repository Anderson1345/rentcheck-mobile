# IA2-A · El asistente muestra tarjetas y prepara borradores

Rama `feat/ia2-a-asistente` (carril A). Sin push ni merge. No se ha probado en un teléfono: lo verificado son pruebas con la API simulada y el export de Android.

## 1. Estado por fase

| Fase | Estado | Commit |
|---|---|---|
| 1 · Contrato y conversación (ajuste A) | Hecha | `5143a67` |
| 2 · Tarjetas y fuentes | Hecha | `961b7e4` |
| 3 · Contrato en una frase (ajustes B y C) | Hecha | `318dfc8` |
| 4 · Cobros y arreglos (ajuste C) | Hecha | `2912618` |
| 5 · Entrada, textos y pendientes | Hecha | `311b3fa` |
| 6 · Cierre | Hecha | `ffeae0d`, `25e2049` |

## 2. Qué ve la persona

- **Datos:** la respuesta trae cifras, barras o lista en el mismo papel; al tocar una fila se abre su pantalla. Debajo, las fuentes legales y «Consultado a las…».
- **Contrato:** «Contrato por revisar · Aún no se ha creado», los datos entendidos, lo que falta y dos botones: «Revisar contrato» y «Guardar borrador». Si hay varias unidades, se elige ahí. Al crearlo dice «Contrato creado».
- **Cobros:** «Cobros listos para enviar · Aún no se ha enviado», una fila por contrato con «Escribir». Al volver de WhatsApp la fila dice «Abierto» y la próxima «Sigue». Quien ya no debe sale sin botón.
- **Arreglo:** «Solicitud por revisar · Aún no se ha enviado», con unidad, descripción y urgencia. «Revisar solicitud» abre Nueva solicitud con todo puesto. Al enviarla dice «Solicitud enviada».
- **Emergencia:** antes del texto, el aviso con «Llamar al 123» y «Llamar al 164». Abren el teléfono con el número, sin marcar.
- **Borrador nuevo del mismo tipo:** el anterior dice «Reemplazado» y pierde los botones.
- **Salir y volver:** la conversación sigue ahí. Se borra con «Nueva conversación», al cerrar sesión, al cambiar de usuario o al cerrar la app.
- **Nuevo contrato:** muestra el primer cobro que calcula el servidor. Si falla, queda la explicación de siempre.
- **Incremento:** si supera el tope legal, muestra el tope y pide confirmar ese mismo porcentaje.

## 3. Verificación (salida real)

```
npx tsc --noEmit        → sin salida, código 0
npm run lint            → sin errores ni avisos, código 0
npx expo-doctor         → 19/20 checks passed. 1 checks failed.
                          ✖ Check that packages match versions required by installed Expo SDK
npx jest --maxWorkers=2 --shard=1/2
  Test Suites: 86 passed, 86 total
  Tests:       1405 passed, 1405 total
npx jest --maxWorkers=2 --shard=2/2
  Test Suites: 86 passed, 86 total
  Tests:       1991 passed, 1991 total
npx expo export --platform android --output-dir ..\_reportes\_export-ia2-a
  android bundles (1): entry-….hbc (5.9MB) · Exported · código 0
git status --short      → limpio (antes de agregar este reporte)
git diff --shortstat main...HEAD
  58 files changed, 4041 insertions(+), 489 deletions(-)
```

- La suite se corrió en dos mitades a la vez para que tardara menos: juntas son los 172 archivos y las 3396 pruebas.
- expo-doctor sigue en 19/20, como antes. El fallo son versiones menores de paquetes de Expo; no se tocaron dependencias.
- El export y expo-doctor corrieron sobre `ffeae0d`; el commit siguiente solo cambia un archivo de pruebas. La carpeta del export se borró.
- En la primera pasada final falló una prueba («Salir sin guardar» borra el borrador). Está explicada en el punto 4.

## 4. Pruebas existentes modificadas

| Archivo | Cambio | Por qué |
|---|---|---|
| `asistentePantalla.test.tsx` | Sugerencias, texto fijo, «Nueva conversación» y el nombre de una prueba | Textos pedidos en 5.1, 5.2 y ajuste A |
| `asistenteV2.test.tsx` | Lo mismo, la línea de arriba y 4 sugerencias del arrendador en vez de 3 | 5.1 y 5.2 |
| `asistenteReintento.test.tsx` | «Nueva consulta» → «Nueva conversación» | Ajuste A |
| `cuadernoArrendador.test.tsx` | Rutas simuladas nuevas. Ya no se comprueba que la app descarte pagos de otros contratos: lo filtra el servidor. Se agregan dos pruebas | 5.5 |
| `pagos/presentacion.test.ts` | Se quitó la prueba de `pagosAprobadosDelPeriodo` | La función se borró por quedar sin uso |
| `asistenteContrato.test.tsx` | Cada pantalla se desmonta al terminar; prueba nueva del primer cobro | Ver abajo |
| `accionesContrato.test.tsx` | Solo se agrega la prueba del tope | 5.6 |

La prueba «Salir sin guardar» falló porque el archivo dejaba montadas las pantallas anteriores y todas escriben en la misma variable simulada de «Atrás». La consulta nueva del primer cobro espera 400 ms y podía repintar una pantalla vieja. En la app solo hay una pantalla. Con la misma carga fallaba 3 de 3 y, corregida, pasa 3 de 3. No se cambió ninguna aserción. Las pruebas de Cobrar y del recordatorio no se tocaron.

## 5. Dudas y decisiones

- Si no se dice la fecha de fin, queda sin elegir. Si fin y meses no cuadran, vale la fecha de fin.
- Un inquilino que ya existe no se empareja solo por el nombre.
- «Usar el nuevo» no borra el otro contrato guardado, ni al crear ni al salir sin guardar.
- El saldo de cada fila de cobros es el del Panel de ese momento; el total es el que mandó el asistente. Pueden diferir si alguien pagó en el intermedio.
- El Panel trae hasta 50 contratos. Si hay más y uno no aparece, la app dice que no pudo confirmar, no que ya pagó.
- «Abierto» significa que se abrió WhatsApp. La app no sabe si el mensaje se envió.
- La solicitud va al contrato elegido en el chat, sin cambiar el contrato seleccionado en la app.
- La vista previa del primer cobro lleva fechas, día y canon en la consulta, porque así es ese GET. No lleva nombres, cédula, teléfono ni unidad.
- La línea «Solo consulta, no cambia nada» ya no era cierta: ahora dice «Prepara borradores, tú confirmas».
- En el cuaderno, la huella del recibo aparece al tocar «Copiar huella» o «Verificar autenticidad», porque la lista no la trae.

## 6. Recorrido en el teléfono

**Arrendador**
1. Más → Asistente. Se ven cuatro sugerencias, el texto fijo y las dos notas junto al campo.
2. Tocar «Escribir un contrato en una frase». El ejemplo queda en el campo y no se envía.
3. Cambiarlo por `Arrienda apto 101 a Nombre Apellido por 1.200.000 desde el 1 del próximo mes, por un año, paga el 5 por transferencia` (con una unidad propia) y enviar. Se ve «Contrato por revisar · Aún no se ha creado».
4. «Guardar borrador» → «Guardado en Contratos». En Contratos aparece «Continuar borrador».
5. Volver al asistente: la conversación sigue y abre en el último mensaje.
6. «Revisar contrato»: datos puestos; faltan cédula, teléfono y datos de recaudo. En Fechas se ve «Primer cobro: …».
7. Crear y volver al chat: «Contrato creado», con «Ver contrato».
8. Enviar `Prepara los cobros`. Tocar «Escribir» en uno: abre WhatsApp con el mensaje de siempre. Al volver: «Abierto» y «Sigue».
9. «Ver todos en Cobrar»: ese contrato ya no deja escribir hoy. Fuera de horario, ningún «Escribir» funciona.
10. Enviar `¿Cómo me fue este año?`: gráfica de barras.
11. Contrato → estado de cuenta → un mes pagado: el recibo sale con su número.
12. Con un borrador en el chat, cerrar sesión y volver a entrar: el asistente está vacío.

**Inquilino**
1. Más → Asistente → «Reportar un daño» → enviar `Se dañó la llave del lavaplatos y gotea todo el día`. Se ve «Solicitud por revisar · Aún no se ha enviado». Con varios contratos, elegir la unidad.
2. «Revisar solicitud»: descripción y urgencia puestas. Agregar foto y enviar. Al volver: «Solicitud enviada».
3. Enviar `Huele a gas en la cocina`. Lo primero es el aviso con «Llamar al 123» y «Llamar al 164». Al tocar uno se abre el teléfono sin marcar.
4. Enviar `¿Con cuánto tiempo aviso que me voy?`: respuesta con su fuente legal.

Repetir los pasos 3 y 8 del arrendador con la letra al 130 % y el teclado abierto.

## 7. Peticiones para el backend

- `GET /contratos/{id}/recibos`: agregar `hash_sha256` y `url_verificacion`, para mostrar la huella sin otra petición.
- Un campo `emergencia` en la respuesta aunque no haya borrador. Hoy, sin borrador, la app la reconoce por la frase «llama primero al 123».

## 8. Riesgos y lo que quedó fuera

- Falta la prueba en el teléfono: letra al 130 %, 360 dp, teclado y regreso de WhatsApp solo se revisaron en el código y en las pruebas.
- Si el servidor cambia la frase de emergencia y no manda borrador, los botones de llamada no saldrían.
- El cuaderno y el primer cobro necesitan el servidor con las rutas nuevas. Sin ellas, el primer cobro muestra la explicación, pero un mes pagado del cuaderno mostraría un error con «Reintentar».
- Las barras de más de 6 meses usan la inicial del mes; el nombre completo se lee al tocar.
