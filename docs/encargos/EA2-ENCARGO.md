# EA2 — Las pantallas de la etapa 4

> Lo escribe el chat guía (26/12/2026, cuarta versión; **reemplaza las anteriores**). Es de solo lectura para la IA de programación.
> Repositorio: `rentcheck-mobile`. Solo app: no toca el servidor ni pide rutas nuevas. El servidor de esta etapa ya está publicado.
> Base: `feat/ea1-etapas-1-3`, con EA1-C terminada (commit `3af07e9` y el de estos documentos). Rama de trabajo: `claude/ea2-etapa-4`.
> Lee también `REGLAS.md` (R1 a R24), `BK2-para-la-app.md` y `docs/diseno/ea2/LEEME.md`.
> Una fase = uno o más commits; el que la cierra dice `EA2 B<N> cerrada`. La app queda usable al cerrar cada fase.

## 0. Reglas que se agregan

**R25. Nada de lo que todavía no existe:** gastos, alguien que te ayude, publicar, buscar arriendo, mensajes, visitas, opiniones y descargar todos los recibos juntos.

**R26. Nadie acepta por el otro.** Quien propuso ve «Falta que Diana responda» y «Retirar», nunca «Aceptar». Mientras no respondan, no se muestra como deuda, descuento ni acuerdo.

**R27. Cuánto se debe lo dice el servidor.** Lo que toca pagar de un mes es `aPagarCentavos`, no el canon. Si un mes está en mora lo dice `en_mora`, no `estado`. Un mes `en_acuerdo` no sale en rojo si `en_mora` es falso.

**R28. Aceptar algo que obliga** (cobro, descuento, acuerdo, entrega, anular un paz y salvo, «Sí, es quien me arrienda») muestra antes, en la misma pantalla, qué cambia y cuánto. Lleva casilla y botón. No aceptar es igual de fácil de encontrar y no se pinta como un error.

**R29. No se dice quién causó un daño ni a quién le toca pagarlo.** Si el servidor manda una norma, se muestra con su artículo.

**R30. Una pantalla para los dos roles.** Un acuerdo, un arreglo, un acta y un expediente comparten pieza y cambian solo lo que cada quien puede hacer.

### Dónde vive cada cosa nueva
Nada de esto abre una pestaña ni una quinta puerta. Lo que espera respuesta sale además en Inicio, por la cola de siempre, y lleva a su lugar.

| Función | Quien arrienda | Quien vive ahí |
|---|---|---|
| Acuerdo, cobros de arreglos y saldo de antes | Pagos de esa persona: `Tira` si hay algo vigente o por responder; al final, «Otros cobros y acuerdos» | Mis pagos: lo mismo |
| Cuota, descuento y lo que toca pagar de un mes | Dentro de **ese mes** | Igual |
| Un arreglo: visita, costo, notas y respuesta | Su pantalla de hoy | Su pantalla de hoy |
| Anotar un arreglo propio | **Arreglos**, botón de borde; y en «Arreglar algo» | |
| Entrega, devolución, comparar y acta | Contrato → **Fotos de entrega** | Contrato → **Fotos de entrega** |
| Todo en un PDF y Cartas guardadas | Contrato → **Papeles**, que queda con cuatro puertas | Contrato, en texto subrayado debajo de sus cuatro puertas |
| Anular un paz y salvo | Dentro del **paz y salvo** | Dentro del suyo, y en Inicio mientras espera |
| Historia del lugar | Unidad libre: cuarta puerta, Historia. Ocupada: al final de El lugar → Historia, «Arriendos anteriores» | |
| Tomar una invitación | Contratos → **Nuevo contrato** → «Me mandaron una invitación»; y en Inicio de la cuenta nueva | |
| «Mi arriendo» sin contrato | | Sus mismas pestañas: Inicio, Mis pagos, Arreglos y Cuenta |

Toda acción nueva entra en `src/busqueda/acciones.ts`, con las palabras que usaría la gente: «cuotas», «no alcanzo a pagar», «plazos», «factura del plomero», «acta», «carta».

### Correcciones a las capturas
| Captura | Qué cambia |
|---|---|
| `l-cuenta` | Sin búsquedas, y con las pestañas de quien vive ahí. Quedan Tengo un código, Llevar mi arriendo, Mi perfil y Mis datos |
| `mio` | Sin «Buscar». «Daños» se llama Arreglos. Fotos, Arreglos e Invitar son tres puertas |
| `arreglo-todo` | Es cómo queda la pantalla de un arreglo. Lo que falta por hacer, arriba; lo que ya pasó, con `VerMas` si son más de 3 cosas |
| `i-arreglo-ok` | Quien vive ahí nunca ve costo ni factura, salvo que le propongan pagar |
| `i-entrega`, `entrega-va` | Una foto sin nota dice «Sin comentarios», nunca «Está bien» |
| `acuerdo` | De 2 a 24 cuotas, iguales o escritas a mano, y se escoge qué cubre |
| `i-acuerdo` | «Pedir otro plazo» abre la misma pantalla de proponer, ya llena |
| `i-anular-paz` | Los dos botones son iguales: ninguno en rojo. «No aceptar» no es el recomendado |
| `expediente` | Secciones, cantidades y páginas salen de la vista previa del servidor. PDF o ZIP |
| `cobrarle` | «Proponerle un acuerdo» sale si el servidor deja cubrir lo que debe. Lo demás, como hoy |
| `fotos`, `i-fotos`, `paz`, `hoja`, `historia` | Se conserva todo lo que hay hoy; se suma lo de esta etapa |
| `i-avisos` | Solo los avisos que manda el servidor |

---

## B0 · Base
1. **Tipos.** Mueve `docs/encargos/openapi-bk2.json` a `docs/api/openapi.json`, corre `npm run api:tipos` y arregla lo que TypeScript señale. Lo que un servidor anterior no manda sigue siendo opcional.
2. **Avisos e historia.** Los 26 `TipoAlerta` y los `TipoHecho` nuevos: figura, título y destino.
3. **Errores.** Textos de todos los códigos nuevos. Los que traen `detalles` llevan a esa cosa: `PAGO_POR_REVISAR` al pago, `MES_EN_ACUERDO` y `CUOTA_ANTERIOR_PENDIENTE` a la cuota, `DEUDA_CAMBIO` a la cuenta nueva.
4. **De qué es un pago.** `ConceptoPago` suma `ARREGLO` y `CUOTA_ACUERDO`. En esos dos no se muestra el mes. Busca todos los lugares que lo suponen; uno seguro es `src/componentes/v6/mes/arriendoDelMes.tsx`, donde `recibosDe` y `esDelMes` solo descartan el saldo de antes: un pago de un arreglo o de una cuota saldría como si fuera el arriendo de ese mes. También recibos, listas, enlaces, historia, duplicados y asistente.
5. **R27.** Escribe en el progreso la lista de lugares que deciden mora o cuánto pagar **antes** de tocarlos: Inicio de los dos roles, Pagos, estado de cuenta, Cobrar, `useRecordatorio`, Cómo pagar, enviar un comprobante, anotar un pago, `montoSugerido`, el mes, las ventanas y las palabras de cada una. Después cámbialos.
6. **Piezas**, en la galería y con pruebas: `EscaleraDeCuotas`, `AntesYDespues` (dos fotos con su fecha), `CuentaPorMeses` (mes, qué cambia y valor) y `EsperaRespuesta` (quién propuso, qué, y responder o retirar). Todo lo demás se arma con las piezas de EA1-C.
7. **Duda de EA1-C, resuelta.** «¿Qué vas a agregar?» suma **Apartamento**, para quien tiene uno solo: funciona como Casa, con la unidad de tipo `APARTAMENTO`.

## B1 · Lo que la app pidió en EA1
- **Recibo anulado:** se puede descargar, por su ruta nueva.
- **Política al crear cuenta:** va en la misma petición, en los tres registros. La puerta queda para cuentas viejas y versiones nuevas.
- **Enlaces y fotos de la ficha** llevan `Idempotency-Key`. Un enlace repetido llega con `url: null`: «Ya habías creado este enlace», con anular y crear otro.
- **Varios pagos anotados sin responder:** «Están bien todos», en una lista donde se puede quitar alguno. «No fue así» sigue de a uno.
- `desacuerdo_abierto` se ve en el mes sin abrirlo. El aviso de una parte abre esa parte. El reparto dice cuánto te han dado y cuánto falta.
- Ingresos de 12 meses se compara con `comparacion_12_meses`, si no es `null`.
- Por decidir: foto del lugar y los últimos 12 meses, con las ventanas de siempre.
- **Historia del lugar** (`historia-lugar`): todos sus arriendos.
- Paz y salvo completo: juegos de llaves, con el número propuesto.

## B2 · Un arreglo, quien arrienda (`arreglo-todo`, `arreglo-costo`, `arreglo-anotar`)
- Título propio, que reemplaza a la descripción en listas y puertas. Visita con día y franja, quién lo arregla, costo, y agregar nota, foto o factura.
- Al terminar: foto, factura, costo, quién lo arregló y quién paga (B3). Todo opcional menos decir que quedó.
- Anotar uno propio o pedido de palabra, también ya terminado, con respuestas puestas.
- «Quedó bien», «Sigue dañado» con lo que escribió, cuántas veces se reabrió y cuántos días tomó.

## B3 · Un arreglo, quien vive ahí, y quién paga (`i-arreglo-ok`, `i-cobro`, `i-descuento`, `pide-descuento`)
- «¿Quedó bien?»: «Sí» o «Sigue dañado» con texto o foto. Notas y fotos propias.
- **Le proponen pagar una parte:** valor, motivo, factura, costo y qué pasa si acepta.
- **Lo pagó y pide descuento:** valor, factura obligatoria y vista previa del servidor por mes. Hasta que acepten, sigue pagando completo.
- **Quien arrienda responde el descuento:** cuánto recibirá cada mes.
- Quitar lo que falta por descontar: lo pide uno y responde el otro.
- **La cuenta** de los dos roles suma «Otros cobros»: de qué arreglo, cuánto falta, y pagar o anotar un abono. El mes con descuento dice arriendo, descuento y a pagar.

## B4 · Entrega aceptada (`entrega-armar`, `entrega-va`, `i-entrega`, `comparar-entrega`)
- Quien arrienda: llaves, contadores y observación; revisar y enviar. Después, una versión nueva si cambia algo, con lo que ya respondieron a la vista.
- Quien vive ahí: foto por foto, notas, fotos propias y aceptar. `ENTREGA_CAMBIO` vuelve a cargar y conserva las notas de las fotos que siguen.
- Las notas a medio escribir no se pierden al salir ni al girar el teléfono.
- Devolución, por el mismo camino, cuando el contrato está por terminar o terminó.
- Antes y después por zona. Tocar una foto la abre grande. Una zona con foto de un solo lado lo dice, sin inventar la otra.
- Acta en PDF y versiones anteriores.

## B5 · Acuerdo de pago (`cobrarle`, `acuerdo`, `i-acuerdo`, `acuerdo-va`)
- Proponer, los dos roles: qué cubre, cuántas cuotas o valores a mano, día de la primera, y la vista previa del servidor. La suma y las fechas las da el servidor.
- Responder: aceptar, no aceptar o pedir otro plazo. `DEUDA_CAMBIO` muestra la cuenta nueva y lleva a proponer.
- Cómo va: escalera, cuotas con su estado, la que toca, pagarla o anotarla, documento con su código, cambiar y terminar.
- Pagar una cuota usa los formularios de siempre: comprobante, efectivo y anotar un pago.
- En la cuenta y en Inicio: «En acuerdo, vas al día» o «Hay una cuota vencida». Un mes en acuerdo tiene su palabra debajo de la ventana.
- Cobrar a alguien con acuerdo habla de la cuota, no del total.

## B6 · Papeles y expediente (`expediente`, `soportes`, `hoja`, `paz`, `i-anular-paz`)
- **Todo en un PDF**, los dos roles: secciones, meses, PDF o ZIP, y cuántos quedan esta hora. Puede tardar: lo dice y deja cancelar.
- **Cartas guardadas:** subir foto o PDF, qué es, de qué fecha, ver, y retirar con motivo. La respuesta de la empresa se guarda desde la hoja.
- **Avisos de cobro:** al abrir WhatsApp o la llamada se registra, sin frenar nada si falla. «Ya abriste el mensaje hoy» sale de ahí. Nunca dice «enviado».
- **Anular un paz y salvo:** quien arrienda lo pide con motivo; quien vive ahí responde. Mientras tanto sigue vigente. Desde `SALDO_CUBIERTO_POR_PAZ_Y_SALVO` y `FACTURA_CUBIERTA_POR_PAZ_Y_SALVO` se ofrece pedirlo.

## B7 · «Mi arriendo», quien vive ahí (`l-cuenta`, `vivo`, `mio-1`, `mio`, `mio-pago`, `invitar`)
- Entradas: «Vivo en arriendo» (tengo un código, o lo llevo yo), el Inicio sin contrato y Cuenta. Hasta 5.
- Crear, corregir y terminar. Inicio propio: el mes que toca y anotar que pagó. Meses anotados, arreglos y fotos.
- Un mes sin anotar dice «Sin anotar»: nunca «debes» ni «vencido», ni sale con la ventana de quien debe. Usa la ventana oscura.
- Pagos con foto y nota; corregir es anular y anotar otro. Daños con fotos, cuándo avisó y cuándo quedó. PDF.
- «Solo lo ves tú», siempre a la vista.
- **Invitar:** qué comparte (pagos siempre; fotos y daños si los escoge), se crea y se abre compartir. La dirección se ve una vez y vive en memoria. Estado: abierta, respondida desde el enlace, tomada o vencida; y anular.
- Lo marcado desde el enlace dice «Se marcó desde el enlace», nunca «confirmado» ni el nombre de nadie.
- Con contrato y «Mi arriendo» a la vez, el contrato manda en Inicio y lo otro queda en Cuenta.

## B8 · Tomar una invitación (`nuevo`, `toma-abrir`, `toma-datos`, `toma-espera`, `i-es-ella`)
- **Quien arrienda:** pega el enlace completo o el código; la app saca el código, no lo guarda ni lo pone en la ruta.
- Ve lo compartido, marca qué pagos recibió, revisa los datos (los mismos campos y validaciones de `/contrato/existente`, sin duplicar el formulario) y lo envía. No se crea nada todavía. Lo puede corregir mientras no respondan. Lista de las que tomó.
- **Quien vive ahí:** quién es, condiciones, pagos aceptados y no aceptados, cómo queda la cuenta, y «Sí, es quien me arrienda» o «No es». `PROPUESTA_CAMBIO` la vuelve a mostrar. Al aceptar, entra a su contrato.
- El aviso y el Inicio llevan ahí.

## B9 · Unir y comprobar
1. La cola de Inicio de los dos roles suma lo que espera respuesta, en este orden: cuota vencida, acuerdo, anular un paz y salvo, entrega, cobro o descuento, arreglo por responder, invitación tomada. La primera es la escena; las demás, en `/pendientes` o su equivalente. Escenas: `e_cobrar` y `e_pagar` para cuotas, `e_decidir` para acuerdos y papeles, `e_salida` para entregas, `e_arreglo` para arreglos y `e_versiones` si no coinciden.
2. **Límites:** ninguna sección con más de cuatro puertas. Nada a más de 4 toques de una pestaña; lo que quede más lejos se encuentra buscando.
3. **Caminos de punta a punta, con pruebas:** arreglo con parte aceptada y pagada; descuento en dos meses; entrega con nota, versión nueva y devolución; deuda, acuerdo, cuota vencida y cambio; «Mi arriendo» hasta volverse contrato, con los dos roles.
4. Todas las pantallas nuevas entran en la tabla de `ea1Pantallas.test.tsx`: volver, sin conexión, letra 1,6 y ancho de 360.
5. **Peso:** toda foto que se sube pasa por la compresión de siempre, también las de actas, cartas y facturas.
6. Inventario `docs/reportes/EA2-inventario.md`: cada función de EA1C-inventario más las nuevas, y dónde está. **Ninguna función menos.** Quita lo que no se use y actualiza `AGENTS.md` en pocas líneas.

## B10 · Segunda vuelta
Solo cuando B0 a B9 estén cerradas.
1. **Revisión con ojos nuevos.** Lee el diff completo contra la base como si lo hubiera escrito otra persona. Busca plata mal calculada, un rol viendo lo del otro, un doble toque que cree dos cosas, textos que culpen a alguien y pantallas que se queden cargando. Cada error: primero la prueba que falla, después el arreglo.
2. **Mirarla.** Abre las pantallas nuevas en un navegador a 360 de ancho, con letra 1 y 1,6, y compáralas con sus capturas. Lo que haga falta para verla se instala fuera del repositorio o con `--no-save`: `package.json` y `package-lock.json` no cambian. Si no se puede, anótalo y sigue.
3. **Textos.** Todos los nuevos: cortos, de tú, sin palabras técnicas y sin repetir lo que ya se ve.
4. **Casos difíciles, con pruebas:** nombres muy largos, valores de ocho cifras, 24 cuotas, 30 contratos, un arreglo reabierto tres veces, listas vacías y un servidor viejo que no conoce las rutas nuevas.

---

## Fuera de este encargo
| Qué | Dónde se retoma |
|---|---|
| Registrar el celular para avisos, `expo-notifications` y APK | Entrega del APK |
| Actualizar los 12 paquetes de Expo | Entrega aparte, antes del APK |
| Publicar, buscar, mensajes y visitas | Etapa 5 |
| Gastos, alguien que te ayude, opiniones y pago en línea | Etapa 6 |
| Perdonar un cobro aceptado y avisar al anular una invitación tomada | Servidor, BK3 |
