# EA2-V — La app contra el servidor de verdad: reporte

Rama `claude/ea2-verificacion`, desde `claude/ea2-etapa-4`. Servidor: `rentcheck-backend` en `docs/bk3` (014b03d), en la misma máquina, sin tocarlo. Nada se subió a `main`, no hay pull request y no cambiaron dependencias ni diseño.

**Lo más importante para Jesús**
1. La app y el servidor se entienden: en todos los recorridos de plata, la cifra de la app es la del servidor, al peso, en las dos cuentas.
2. Se encontraron y corrigieron 52 errores de la app (sección c). Los más serios: un pago que podía irse al mes que no era; al tomar una invitación, el contrato nacía con meses de deuda que nadie había anotado; y con mala señal quedaban cosas repetidas o la app decía que había fallado algo que sí quedó.
3. Hay cinco cosas del servidor por mirar (sección d). La primera: repetir una propuesta de acuerdo crea otra y le avisa dos veces a la otra persona.
4. Falta probarla en un teléfono (sección f).

**Las dudas de EA2, comprobadas**
- `POST /pagos` acepta `concepto`, `cobro_arreglo_id` y `cuota_id`. `MES_EN_ACUERDO` y `CUOTA_ANTERIOR_PENDIENTE` traen `cuota_id`, y la app lleva a esa cuota.
- En «Mi arriendo», un nombre vacío lo borra.
- **Qué meses quita el servidor al dejar de descontar un arreglo:** los que todavía no llegan, y el que está en curso solo si no se ha vencido y no tiene ningún pago (ni un abono, ni una transferencia por revisar, ni un efectivo por confirmar). Lo de meses vencidos o con algún pago se queda. La app mostraba otros; ahora muestra los mismos antes de aceptar. Se probó con el mes en curso de cinco formas.

## a. Recorridos

| Recorrido | Qué se probó | Resultado | Qué se corrigió |
|---|---|---|---|
| **La plata** | `pruebas-servidor/plata` | | |
| Pagos (`pagos`, `pagos-errores`) | Transferencia, efectivo, abono, lo que anota quien arrienda, no aprobar, anular, desacuerdo y ceder; el recibo en PDF en las dos cuentas; el mes que se paga mientras tanto | En verde | Un mes que se paga mientras se escribe ya no se cambia solo por otro |
| Saldo de antes (`saldo`) | Corregirlo antes de que entre quien vive ahí, abonar, no estar de acuerdo | En verde | Dice por qué ya no se puede corregir; un error no borra lo escrito |
| Arreglos (`arreglos`) | Proponer una parte, aceptarla, pagarla en dos; descuento en varios meses; dejar de descontar con el mes en curso en cinco estados; dos arreglos en el mismo mes | En verde | Los meses que se quitan son los del servidor; sin costo, lleva a decirlo |
| Acuerdo (`acuerdos`, `acuerdos-errores`) | Proponer, otro plazo, aceptar, pagar en partes, cuota vencida (65 días después), cambiarlo, cumplirlo, terminarlo; el documento | En verde | Cuotas iguales con pesos de sobra, meses por fuera, a qué cuota ir |
| Servicios (`servicios`) | Quién paga, subir, pagar, confirmar, anular; repartir, reclamar y corregir | En verde | Repetir un reclamo que sí llegó vuelve a la parte |
| Cierre (`cierre`) | Los dos ven la misma huella, bajan el PDF, dicen que está bien; si cambia, se mira otra vez | En verde | Lo que cambió se dice siempre |
| Paz y salvo (`paz`) | Con deuda no sale y lleva a ella; de cánones y completo; anularlo entre los dos | En verde | «Está al día» solo si no se debe nada aparte |
| Mapa (`mapa`) | 110 direcciones con datos de verdad: ninguna se cae, ninguna repite, ninguna pide más de 4 al abrir | En verde, con una excepción escrita (`/inmueble/[id]/regla`) | Ver (e) |
| Códigos (`codigos-pagos`, `codigos-servicios`, `codigos-resto`) | 48 códigos y luego 23 más, con dos teléfonos a la vez o con `src/api` | En verde | Ver (b) y (f) |
| Mala red (`red`) | 42 envíos de la plata, cada uno apagado, cortado después de llegar y lento (8 s) con dos toques: 126 pruebas | En verde | Ver (b), desde dec5fdd |
| **Personas y papeles** | `pruebas-servidor/personas` | | |
| Cuenta: crearla (los dos roles, con y sin código) | Vacío, contraseña corta, sin aceptar la política, correo repetido, política que cambió, código mal escrito, que no es, usado, cinco fallidos, `REQUIERE_INICIO_SESION` | Bien | Respuesta perdida (e47772a) |
| Cuenta: entrar | Contraseña mala, rol equivocado, muchas veces seguidas, código que espera a entrar | Bien | — |
| Cuenta: con la sesión abierta | Política de una cuenta vieja, perfil, foto de la cédula, avisos, mis datos, salir de los otros celulares | Bien | Perfil sin celular (e47772a) |
| Cuenta: cerrarla | Contraseña mala, seis malas, con y sin contratos, sin señal, con un documento que no se puede hacer | Bien | Respuesta perdida (e47772a) |
| Cuentas sin nada (`vacias`) | Todas las rutas sin id de los dos roles, recién creadas | Bien | — |
| Lugares | Crear, editar, copiar y borrar inmueble y unidad, portada, ficha, fotos | Bien | Duplicados, borrar dos veces, tope falso del avalúo (6a1d99e, a5d251a) |
| Contrato | Hacerlo por sus pasos, corregirlo, código, leerlo, alargarlo, subir el arriendo hasta el IPC, no seguir (los dos), pedir terminar, cancelar y aceptar | Bien | Hasta cuándo va (b47ba41), solicitud que ya no está (e128484), corregir dos veces (4ff9037) |
| Arreglo | Pedirlo con foto, visita, notas, cómo quedó con costo y factura, sigue dañado, quedó bien, anotar uno propio | Bien | «Sigue dañado» con mala señal (e128484), «Hoy» (67f536a) |
| Entrega y devolución | Sin fotos, enviar, nota por foto, foto propia, versión nueva mientras se responde, aceptar, PDF, comparar | Bien | El Inicio pedía responder la versión vieja (ace08e6) |
| Mi arriendo | Empezar, pagos, anular, daños con fotos, fotos del lugar, invitar, abrir, tomar, proponer, cambiar la propuesta, sí y no, enlace sin cuenta, PDF, dejar de llevarlo | Bien | Deuda que no existía y respuesta perdida (377c429), pago anulado en el camino (070502d) |
| Varios pagos anotados | Siete a la vez, uno solo, ninguno, todos, el que ya no se puede, «No fue así» | Bien | Cuántos son (03a9047), orden y año (751d93b) |
| Avisos | Los 59 tipos llevan a una pantalla que existe; vencimiento, aumento, mora y prórroga con las tareas diarias y el reloj adelantado | Bien | Los sin leer de más atrás (16ba7b9, a9283d7) |
| Cartas, expediente, enlaces, avisos de cobro, documentos, historia | Los dos roles; PDF y ZIP de verdad, cancelar, el sexto en una hora, enlace repetido y anulado | Bien | Carta ya retirada (20e2b96) |
| Pendientes de los dos inicios | Los 9 de quien vive ahí y 9 de quien arrienda: se ven, llevan a su pantalla y desaparecen | Bien | La terminación que pide quien arrienda no salía (20e2b96) |
| Volumen | 30 contratos, 36 meses, 300 avisos, 60 arreglos y 34 pagos anotados | Bien | Listas por partes (58ef2d2) |
| Mala red (`red`, `red-papeles`, `red-fotos`, `cuenta-red`) | 30 envíos y 6 clases de foto: sin señal, con la respuesta perdida y lentos con un toque de más | Bien | Fotos de la entrega (81b6cf8) |
| **En el navegador** | | | |
| Todas las rutas a 360 | Letra 1 y 1,6, con datos, con volumen, sin sesión y con cuentas vacías | Sin listas vacías falsas ni botones tapados | «El arreglo costó $0», «administración» partida, pagos en desorden |

De las cuentas vacías con letra 1,6 solo se pasó el control automático de textos cortados. Los botones se tocan en las pruebas, no uno por uno en el navegador.

## b. Salida de los comandos
Todo el 27/12/2026, sobre el código final (ea846e2; lo que sigue son solo documentos).

| Comando | Resultado |
|---|---|
| `npx tsc --noEmit` | 0 errores |
| `npm run lint` | 0 |
| `npx jest --silent` | 234 suites, 5004 pruebas, en verde (EA2 cerró con 4884) |
| `npx expo-doctor` | 18 de 20. Las otras dos necesitan internet, y esta máquina no llega a los servidores de Expo |
| `npx expo export --platform android` | Bien, 7,1 MB |
| Contra el servidor, primera vuelta | 37 archivos, 488 pruebas, en verde |
| Contra el servidor, segunda vuelta | 37 archivos, 488 pruebas, en verde |

```
npx jest --silent
Test Suites: 234 passed, 234 total
Tests:       5004 passed, 5004 total
Time:        120.254 s, estimated 163 s

npx expo-doctor
Error: getaddrinfo ENOTFOUND exp.host
18/20 checks passed. 2 checks failed. Possible issues detected:
✖ Check Expo config (app.json/ app.config.js) schema
✖ Validate packages against React Native Directory package metadata

npx expo export --platform android --output-dir /tmp/exportado
_expo/static/js/android/entry-e0c37d590536671f9ee7e4a89d5dd6fc.hbc (7.1MB)
Exported: /tmp/exportado
```

Las pruebas contra el servidor se repartieron en tres servidores, cada uno con su base; dentro de cada uno van de a una:

| Servidor | Qué corre | Primera vuelta | Segunda vuelta |
|---|---|---|---|
| 3000 | La plata con mala red | 126 de 126, 442 s | 126 de 126, 433 s |
| 3001 | El resto de la plata; mapa, volumen, contrato, entrega, arreglos y avisos | 119 de 119, 199 s | 119 de 119, 182 s |
| 3002 | Cuentas, papeles, «Mi arriendo», lugares, códigos y mala red de personas | 243 de 243, 445 s | 243 de 243, 430 s |

En esas vueltas, `levantar.sh` no alcanzó a reiniciar los servidores (le faltaba un programa de esta máquina): las dos corrieron sobre el mismo servidor recién compilado y con el reloj en cero. Se corrigió después, y el humo (7 pruebas) pasó con el servidor reiniciado. El registro de los servidores solo trae los errores que las pruebas provocan.

## c. Errores de la app corregidos
Las pruebas están en `src/__tests__/`. Las de `ea2vPlata3` y las de la revisión final se vieron fallar antes del arreglo.

**La plata**

| Qué le pasaba a la persona | Causa | Commit | Prueba |
|---|---|---|---|
| Al dejar de descontar un arreglo, la app decía unos meses y el servidor quitaba otros | No contaba los meses con un abono o con un pago sin responder | 453c268 | `ea2vPlata` «dejar de descontar» |
| Si el mes se pagaba mientras escribía, el formulario pasaba solo a otro mes y el pago iba al que no era | El mes elegido se recalculaba al refrescar | 453c268 | `ea2vPlata` «la cuenta cambia mientras se escribe», `pagos-errores` |
| Enviaba el comprobante de un mes que ya estaba en un acuerdo y quedaba en un error sin salida | `MES_EN_ACUERDO` no llevaba a la cuota | 453c268 | `ea2vPlata`, `acuerdos-errores` |
| Unas cuotas iguales con pesos de sobra decían «No todas valen lo mismo», y al cambiarlas salían escritas una por una | La app esperaba el ajuste en la última y el servidor lo pone en las primeras | 453c268 | `ea2vPlata` «acuerdos» |
| «Vas al día» con un mes que debía algo por fuera del acuerdo | Solo se miraba el acuerdo | 453c268 | `ea2vPlata` «acuerdos» |
| El texto decía que un pago o un recibo con paz y salvo «ya no se puede anular», y sí se puede | Texto equivocado | a9c9a9d | `paz`, `codigos-servicios` |
| No entendía qué meses no se podían dejar de descontar | Texto equivocado de `NADA_POR_QUITAR` | 3daf66e | `arreglos` |
| Con letra grande, una opción con una palabra larga salía cortada | Siempre dos por fila | 45c252c | `letraGrande` |
| El paz y salvo decía «está al día» con saldo de antes, un arreglo o un acuerdo sin pagar, y al crearlo fallaba | Solo se miraban los meses | 6c89e53 | `ea2vPlata`, `paz` |
| Anular un pago cubierto por un paz y salvo no decía cómo seguir | Faltaba el destino del error | 6c89e53 | `paz` |
| Repetía un reclamo que sí había llegado y le decían «hay que responderlo» | `PARTE_EN_RECLAMO` no se atendía ahí | 6c89e53 | `ea2vPlata`, `servicios` |
| El resumen del mes cambiaba al aceptarlo y el aviso se perdía | El mensaje se iba con el botón | 6c89e53 | `ea2vPlata`, `cierre` |
| Proponía un acuerdo con un pago sin responder y leía «antes de anotar otro» | Un solo texto para dos casos | 2cc120e | `ea2vPlata2` |
| En «Lo que has recibido» salía un promedio de $0 | Se promediaban meses vacíos | 2cc120e | `ea2vPlata2` |
| Bajaba como prueba un recibo que acababan de anular | No se volvía a leer el pago | 5cc8740 | `ea2vPlata2`, `codigos-pagos` |
| Al corregir el saldo después de un pago no sabía por qué no se guardó; en otro caso se borraba lo escrito | El refresco desmontaba el formulario | 5cc8740 | `ea2vPlata2`, `codigos-pagos` |
| Un recibo sin repartir se desarmaba al volver a pedirlo; uno anulado se seguía ofreciendo | Al volver a pedirlo, el «no hay reparto» se olvidaba un momento | 5cc8740 | `ea2vPlata2`, `codigos-servicios` |
| Anotaba que pagó un recibo, se perdía la respuesta y la app le pedía un comprobante obligatorio, aunque ya había quedado | La pantalla pasaba a «Agrega el comprobante» con el error de antes | dec5fdd | `ea2vPlata3`, `red` |
| Confirmaba que se pagó un recibo, daba su parte, la recibía o repartía: todo quedaba bien, pero seguía «No sabemos si quedó guardado. Puedes intentarlo otra vez», ya sin botón | El error no miraba que la cosa ya había cambiado | dec5fdd, 671db0b | `ea2vPlata3`, `red` |
| Proponía un acuerdo, se perdía la respuesta, repetía como le decían y a la otra persona le llegaban dos | El servidor crea otra cada vez, ver (d) | dec5fdd | `ea2vPlata3`, `red` |
| Pedía terminar un acuerdo o anular un paz y salvo, sí quedaba, y la hoja o las preguntas seguían abiertas pidiendo repetir | No se miraba que ya estaba pedido | dec5fdd | `ea2vPlata3`, `red`, `codigos-resto` |
| Proponer quién paga un arreglo sin costo decía «El arreglo costó $0» y «Mitad» de nada; si quitaban el costo mientras tanto, un error sin salida | Faltaba ese caso | dec5fdd | `ea2vPlata3`, `codigos-resto` |
| Decía que no (a un acuerdo, a la parte de un arreglo, a «ya te la di») con el servidor lento y el que se veía enviando era «Aceptar»; al anular un paz y salvo, ninguno | Un solo «enviando» para los dos botones | 8b08b1b | `ea2vPlata3`, `red` |

**Personas, lugares y papeles**

| Qué le pasaba a la persona | Causa | Commit | Prueba |
|---|---|---|---|
| Al aceptar a quien le arrienda nacía debiendo meses que nadie había anotado | Las cuentas arrancaban el mes en que empezó a anotar, no en el del primer pago | 377c429 | ea2vMiArriendo |
| Decía que sí con mala señal y la app decía que no había nada por responder, aunque el contrato ya existía | Solo miraba la invitación, no el arriendo | 377c429 | ea2vMiArriendo |
| Si anulaban un pago mientras se tomaba la invitación, no se podía seguir | La lista compartida no se volvía a pedir | 070502d | ea2vMiArriendo |
| El Inicio decía que le anotaron 5 pagos cuando eran 7 | Contaba los que manda el servidor (hasta 5), no la cantidad | 03a9047 | ea2vInicios |
| Con ninguno marcado, el botón decía «Están bien esos 0» | Faltaba ese caso | 03a9047 | ea2vInicios |
| Los pagos anotados salían en desorden (abril, junio, septiembre, mayo…), y con tres años había tres «Enero» iguales | El orden del servidor y el mes sin año | 751d93b | ea2vInicios |
| Con la terminación aceptada, el contrato seguía diciendo la fecha vieja y que se renovaba solo | Se leía `fecha_fin` | b47ba41 | ea2vContrato |
| Otro celular retiró o aceptó la solicitud de terminar, y la app seguía ofreciendo aceptarla | No se miraba el código que respondió | e128484 | ea2vContrato |
| Corregía, perdía la señal, corregía otra vez, y la app decía que falló el PDF | El primer intento ya lo había guardado | 4ff9037 | ea2vContrato |
| El Inicio pedía responder una entrega ya respondida | El servidor cuenta las versiones viejas (sección d) | ace08e6 | ea2vInicios |
| Decía que sigue dañado con mala señal, repetía y leía «Todavía no han dicho que el arreglo quedó listo» | El primero sí había llegado | e128484 | ea2vArreglos |
| «Estás al día» en Avisos con avisos sin leer | Los sin leer estaban en la página siguiente | 16ba7b9, a9283d7 | ea2vAvisos |
| Los contratos por decidir salían dos veces en el Inicio | Se comparaban solo los cinco que nombra el Panel | a9283d7 | ea2vInicios |
| Una unidad mostraba el pago o el arreglo que ya se respondió | Lo guardado en memoria mandaba sobre el Panel | 3621f5a | unidadesPantallas |
| «Apto 201 pide terminar» | Un lugar no pide nada: ahora dice qué pasa y dónde | 58ef2d2 | ea2vInicios |
| Creaba la cuenta con mala señal y después no podía entrar ni crearla | El correo o el código ya estaban usados por ese mismo intento | e47772a | ea2vCuenta |
| Cerraba la cuenta con mala señal y la app decía que no | La sesión ya no servía | e47772a | ea2vCuenta |
| Quien entró sin código no podía cambiar su nombre | La app le exigía un celular | e47772a | ea2vCuenta |
| Un inmueble o una unidad quedaban dos veces | El servidor no reconoce el repetido (sección d); la app ahora busca antes de repetir | 6a1d99e, a5d251a | ea2vLugares |
| Borrar otra vez lo ya borrado decía que no existe | Respuesta perdida | 6a1d99e | ea2vLugares |
| Un avalúo de más de $21 millones se leía como error | El campo usaba el tope de los arriendos | 6a1d99e | ea2vLugares |
| Le pedían terminar antes y el Inicio no lo decía | Faltaba ese pendiente | 20e2b96 | ea2vPapeles |
| Una carta retirada desde otro celular dejaba la hoja abierta con un error | No se miraba el código | 20e2b96 | ea2vPapeles |
| Cinco cosas distintas salían como «Ocurrió un error inesperado» | Códigos sin texto | d4f6040 | erroresEa2 |
| Subía una foto de la entrega con mala señal, tocaba «Reintentar» y quedaba dos veces; esas fotos no se pueden quitar después de enviarla | El servidor no reconoce la repetida (sección d); la app ahora mira si ya quedó | 81b6cf8 | ea2vFotos |
| «hoy» en minúscula al empezar la línea de un arreglo | — | 67f536a | ea2vArreglos |

**En la revisión final**

| Qué le pasaba a la persona | Causa | Commit | Prueba |
|---|---|---|---|
| Creaba un inmueble con mala señal y la app podía tomar uno viejo con la misma dirección por el nuevo, y ponerle la foto | El arreglo de «no quedar dos veces» (6a1d99e) no distinguía los de antes si la lista no estaba cargada | 957be82 | `ea2vLugares` |
| Quien vive ahí leía «Debe una parte que el acuerdo no cubre» | El texto era para quien arrienda | 957be82 | `ea2vPlata` |
| Con letra grande, «Administración» se partía en los títulos | Es más larga que el renglón | 853baa4 | `letraGrande` |

## d. Del servidor (no se tocó)
Todas se comprobaron con la petición y la respuesta de verdad.

| Petición | Qué respondió | Qué se esperaba | Cómo queda en la app |
|---|---|---|---|
| `POST /contratos/:id/acuerdos` dos veces, igual y con la misma `huella` | 201 y 201: la primera queda `REEMPLAZADO` y salen dos avisos `ACUERDO_PROPUESTO` | La misma propuesta, o que acepte `Idempotency-Key` como `POST /pagos` | Mira si ya quedó antes de dejar repetir |
| `POST /inmuebles`, `POST /inmuebles/:id/unidades` y `POST /contratos/:id/fotos-inventario` dos veces, igual y con la misma `Idempotency-Key` | 201 y 201, con dos ids | El mismo registro | Busca si ya quedó antes de repetir. Si dos celulares suben fotos a la vez a la misma zona, puede confundirlas |
| `GET /inquilino/contratos`, con la versión 1 de la entrega sin responder y la 2 `ACEPTADA` | `entregas_por_responder: { cantidad: 1 }`, con la versión 1 | 0: solo se puede responder la última | Quita la vieja, con una petición más |
| `POST /inquilino/contratos/:id/facturas-servicio` con `numero_factura: "G-1"` | `numero_factura: "G1"` | Que se vea como la persona lo escribió. Sirve para reconocer repetidas; bastaría guardar aparte el escrito | Muestra `G1` |
| `POST /pagos/:id/anular` con motivo `OTRO` y sin mensaje | 400 `MENSAJE_REQUERIDO`, el mismo código que al no aprobar | Un código por caso | El texto ya sirve para los dos casos («Escribe un mensaje que explique por qué»); no se llega a ver, porque la app pide el mensaje antes |

**Lo que ayudaría a pedir menos:** los servicios de todas las unidades de un inmueble en una sola respuesta, y el panel, la cuenta y el detalle de quien vive ahí juntos (sección e).

**Códigos que no se pudieron provocar:** `CORREO_NO_VERIFICADO` y `CODIGO_INVALIDO` (el correo está apagado), `DOCUMENTO_NO_GENERADO` (habría que tumbar el almacén de archivos) y `FACTURA_CAMBIO` (el servidor bloquea la fila antes: parece que nunca sale). Los demás que la app nombra se provocaron.

## e. Peticiones por pantalla, antes y después
Medido con el mismo paseo y el mismo servidor: primero con la app de `claude/ea2-etapa-4` y después con esta. Cada pantalla se abre desde el Inicio, con lo del Inicio en memoria.

| Pantalla | Antes | Ahora | Qué cambió |
|---|---|---|---|
| Inicio de quien arrienda | 4 | 3 | Los inmuebles solo se piden si todavía no hay ninguna unidad |
| Un mes que ya terminó (y su cierre) | 6 | 4 | Los pagos se piden una vez y de ahí salen los recibos |
| El saldo de antes | 6 | 4 | Los pagos se piden una vez, no tres |
| Una unidad ocupada | 6 | 4 | Pagos y arreglos no se piden si el Inicio ya dijo que no hay |
| Responder un reclamo | 5 | 3 | Un recibo ya repartido trae su factura; la regla, solo al cambiar algo |
| Repartir un recibo | 5 | 3 | Lo mismo |
| Repartir uno por primera vez | 5 | 4 | La regla, solo al cambiar algo |
| Un recibo repartido, su pago, su anulación y cada parte | 3 | 2 | Ya no se pide la lista de recibos |
| Inmuebles, contratos, arreglos, documentos, qué hacer, contrato nuevo y uno que ya existe | 1 a 3 | 2 a 4 | Una más: los inmuebles ya no llegan desde el Inicio |

De las 211 direcciones, 8 pedían más de cuatro; ahora una. Ninguna pide lo mismo dos veces.
**La que queda:** «Cómo se reparte» (`/inmueble/[id]/regla`) pide 5 con dos unidades y una más por cada unidad: el servidor solo da los servicios de a una (sección d).

**Al abrir la app desde cero**, contando todo: el Inicio de quien arrienda pide 3. **El de quien vive ahí pide de 9 a 11 según lo que tenga pendiente, más de las cuatro acordadas, y no se corrigió:** cinco son del contrato (panel, detalle, cuenta, pagos y servicios) y ninguna se repite. Quitar una es dejar de mostrar algo; se baja solo si el servidor las junta.

**Volumen** (30 contratos, 36 meses, 300 avisos, 60 arreglos): las listas largas entran de a doce y Avisos de a veinte. Cada pantalla se armó en menos de 110 ms en este computador, no en un teléfono.

## f. Lo que solo se ve en un teléfono
De lo más importante a lo menos, con dos cuentas de prueba:
1. **Perder la señal de verdad** (pasar de Wi-Fi a datos) mientras se envía un comprobante con foto y una foto de la entrega: queda uno solo.
2. **Cámara, galería y PDF**, con sus permisos: comprobante, ficha, entrega y factura.
3. **WhatsApp y compartir:** Cobrar dentro del horario, una invitación y un recibo en PDF.
4. **El teclado** encima de los campos en Reportar un pago, Proponer un acuerdo y Contrato nuevo.
5. **Letra del teléfono al máximo:** la barra de abajo, las cifras de la cabecera y el código «RC-…» se deben encoger, no cortar. El navegador no los encoge.
6. **Avisos al celular:** que lleguen y lleven a su pantalla.
7. **Listas largas** al deslizar, y el calendario al escoger una fecha.

## g. Qué falta y dudas
- **Los pagos anotados se arman todos a la vez**, aunque sean 34: vienen marcados y el botón dice «Están bien todos», así que hay que poder verlos. Se arma en 121 ms.
- **Sin ver:** el asistente, el correo y los avisos al celular estaban apagados en el servidor local.
- `npx expo-doctor`: 18 de 20. Las otras dos necesitan internet; conviene repetirlo en el PC.
- **Duda 1:** ¿el servidor puede aceptar `Idempotency-Key` en acuerdos, inmuebles, unidades y fotos de la entrega? Es lo que más protegería con mala señal.
- **Duda 2:** ¿se juntan en una respuesta los datos del Inicio de quien vive ahí?

El detalle de cada parte está en `EA2V-a.md` y `EA2V-b.md`. Cómo correr estas pruebas: `pruebas-servidor/README.md`.
