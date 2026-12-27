# EA2-V · La plata contra el servidor (agente A)

Servidor local (`rentcheck-backend` en esta máquina, base de pruebas, dos cuentas). Las pruebas están en
`pruebas-servidor/plata/`; las normales, en `src/__tests__/ea2vPlata*.test.tsx`.

## (a) Recorridos
| Recorrido | Qué se probó | Resultado | Qué se corrigió |
|---|---|---|---|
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
| Visor a 360, letra 1 y 1,6 | Las 114 imágenes por tamaño, miradas una por una | Sin listas vacías falsas ni botones tapados; ningún error en la consola fuera de los 409 y 404 esperados | «El arreglo costó $0»; queda una palabra que se parte (ver Pendiente) |

En los 42 envíos: la app lo dice, conserva lo escrito, el botón vuelve a servir y queda uno solo en el servidor.

## (b) Errores de la app corregidos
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
| Proponía un acuerdo, se perdía la respuesta, repetía como le decían y a la otra persona le llegaban dos | El servidor crea otra cada vez, ver (c) | dec5fdd | `ea2vPlata3`, `red` |
| Pedía terminar un acuerdo o anular un paz y salvo, sí quedaba, y la hoja o las preguntas seguían abiertas pidiendo repetir | No se miraba que ya estaba pedido | dec5fdd | `ea2vPlata3`, `red`, `codigos-resto` |
| Proponer quién paga un arreglo sin costo decía «El arreglo costó $0» y «Mitad» de nada; si quitaban el costo mientras tanto, un error sin salida | Faltaba ese caso | dec5fdd | `ea2vPlata3`, `codigos-resto` |
| Decía que no (a un acuerdo, a la parte de un arreglo, a «ya te la di») con el servidor lento y el que se veía enviando era «Aceptar»; al anular un paz y salvo, ninguno | Un solo «enviando» para los dos botones | 8b08b1b | `ea2vPlata3`, `red` |

Las 16 pruebas de `ea2vPlata3` se corrieron contra el código de antes de cada arreglo: 14 fallan. Las otras 2 cuidan que no
se esconda un error de verdad ni se tome por propia la propuesta de la otra persona.

## (c) Del servidor
| Petición | Respuesta | Lo que se esperaba |
|---|---|---|
| `POST /contratos/:id/acuerdos` dos veces con el mismo cuerpo y la misma `huella` (la app repite cuando pierde la respuesta) | 201 las dos: otro `id`, la primera queda `REEMPLAZADO` y a quien vive ahí le llegan **dos** avisos `ACUERDO_PROPUESTO`. La ruta no acepta `Idempotency-Key` | Que la misma propuesta devuelva la que ya hay, o que acepte la clave como `POST /pagos`. La app ya lo evita si alcanza a volver a leer |
| `POST /inquilino/contratos/:id/facturas-servicio` con `numero_factura: "G-1"` | `numero_factura: "G1"` | No es un error (así reconoce la repetida, «lz 77» y «LZ-77»), pero la persona ve un número distinto del que escribió. Bastaría guardar aparte el escrito |
| Dos envíos a la vez sobre el mismo recibo | Nunca `FACTURA_CAMBIO` | Nada: el código parece inalcanzable, ver (f) |

No se encontró ninguna cifra del servidor equivocada: las dos cuentas ven los mismos meses, valores y huellas
(`cuentaDe` lo compara en cada recorrido).

## (d) Qué meses quita el servidor al dejar de descontar
`descuentosQueSePuedenQuitar`, comprobado en `arreglos.servidor.tsx` con el mes en curso de cinco formas. De los descuentos
de ese arreglo que siguen puestos, quita:
- los de meses que todavía no están en la cuenta (los que vienen);
- el del mes en curso, si no se ha vencido y no tiene **ningún** pago: ni aprobado (tampoco un abono), ni transferencia por
  revisar, ni efectivo por confirmar.

No quita los de meses vencidos, aunque no se hayan pagado, ni los pagados o con un abono. Si no queda ninguno responde
`NADA_POR_QUITAR`. Sin ningún pago en el mes en curso quitó 3 (ese y dos por venir); con abono, transferencia, efectivo o
pagado, 2. **La app muestra los mismos meses antes de aceptar** (`descuentosQuitables`) y con el valor que queda en la cuenta.

## (e) Peticiones por pantalla
Hoy, al abrir de cero y sin contar el perfil, la política ni los archivos. El resto (110) está en
`/tmp/rentcheck-pruebas-<puerto>/plata-peticiones.md` al correr `mapa`: todas entre 0 y 4, sin repetir. «Antes» solo donde quedó medido.

| Pantalla | Antes | Hoy |
|---|---|---|
| Un mes que ya terminó | 6 | quien arrienda, 4; quien vive ahí, 2 |
| Repartir un recibo ya repartido | 5 | 3, contando la vista previa |
| Saldo de antes | los pagos, 3 veces | los pagos, 1 vez |
| Inmueble → regla del reparto | sin medir | 5 con dos unidades: 3 y una por unidad (excepción escrita: el servidor no da los servicios de todas juntas) |

## (f) Códigos que no se pudieron provocar
| Código | Por qué |
|---|---|
| `DOCUMENTO_NO_GENERADO` | Solo sale si falla el PDF o el almacén de archivos. Apagarlo afecta a los tres servidores de esta máquina |
| `FACTURA_CAMBIO` | El servidor bloquea la fila antes de cambiarla. Con 8 recibos y tres envíos en el mismo instante cada uno solo salieron `FACTURA_ANULADA` y `FACTURA_YA_PAGADA`. Su texto existe y dice «Míralo otra vez» |

`ARREGLO_SIN_CONTRATO` solo se logró copiando un arreglo directo en la base: hoy todos nacen unidos a su contrato.
`PAZ_Y_SALVO_CAMBIO` depende de caer en unos 30 ms: la prueba lo intenta y dice si salió.

## (g) Lo que solo se ve en un teléfono
- Que la cifra de un recibo se achique hasta caber (`adjustsFontSizeToFit`): en el visor, con letra 1,6, se ve «$1.000.0…»
  porque la web no la achica. Lo mismo «Inmuebl…» y «Contrat…» en la barra de abajo.
- Cámara, galería, escoger un PDF, compartir y WhatsApp; el teclado encima de los campos.
- Avisos al celular, y perder la señal de verdad (Wi-Fi a datos) en mitad de una foto grande.
- El botón de WhatsApp de Cobrar dentro del horario: esta vez se miró de noche, con el botón apagado y su razón.

## Pendiente
**PETICIÓN DE CAMBIO (`src/componentes/v6/Cabeceras.tsx`, compartido).** Con letra 1,6 y 360 de ancho «administración» no cabe
en un título y se parte: «Administració / n», «El recibo de la administració / n», «¿Quién paga la administraci / ón?».
Cambio: en `CabeceraTitulo`, `maxFontSizeMultiplier={/\S{14,}/.test(titulo) ? 1.4 : undefined}`; en `CabeceraMomento` (línea
152, columna angosta), `maxFontSizeMultiplier={/\S{14,}/.test(titulo ?? '') ? 1 : 1.3}`. Con la letra de siempre no cambia nada.
