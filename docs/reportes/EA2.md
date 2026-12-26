# EA2 — Las pantallas de la etapa 4: reporte

Rama `claude/ea2-etapa-4`, desde `feat/ea1-etapas-1-3` (`3fc8c47`). B0 a B10 cerradas. Nada se subió a `main` ni a la base, no hay pull request y no cambiaron dependencias.

**Lo más importante para Jesús**
1. Falta probarlo en un teléfono y con el servidor real: todo se comprobó con el servidor de mentira y en un navegador.
2. Lo primero que conviene probar con el servidor real es pagar una cuota y la parte de un arreglo desde quien vive ahí (sección e, dudas 1 y 2).
3. La segunda vuelta encontró 48 errores y todos quedaron corregidos (sección f). El más serio: al tomar una invitación, el contrato podía nacer con años de deuda.

## a. Por fase

| Fase | Commits | Qué quedó | Rutas nuevas |
|---|---|---|---|
| B0 Base | `5d6ce4d`, `9321c5f` | Tipos, 26 avisos, errores, concepto de cada pago, R27 y piezas | — |
| B1 Lo de EA1 | `66cbd9e` | Recibo anulado, política al registrarse, varios pagos a la vez, 12 meses | `/inmueble/[id]/unidad/[unidadId]/historia`, `/mi-contrato/[id]/pagos-anotados` |
| B2 Un arreglo, quien arrienda | `a067428`, `bcf3ca5` | Título, visita, costo, notas, terminar y anotar uno propio | `/mantenimiento/nuevo`, `/mantenimiento/[id]/{datos,agregar,como-quedo,proponer,cobro}` |
| B3 Quien vive ahí y quién paga | `bcf3ca5` | «¿Quedó bien?», aceptar una parte, pedir descuento y otros cobros | `/solicitud/[id]/{agregar,sigue,descuento,cobro}`, `/{contrato,mi-contrato}/[id]/otros-cobros` |
| B4 Entrega | `15e9bcf`, `34278fe` | Armar, enviar, responder foto por foto, comparar, PDF | `/contrato/[id]/{entrega,acta,comparar}`, `/mi-contrato/[id]/{acta,comparar}` |
| B5 Acuerdo de pago | `8df821e` | Proponer, responder, cómo va, pagar la cuota, cambiar y terminar | `/{contrato,mi-contrato}/[id]/{acuerdo,proponer-acuerdo}` |
| B6 Papeles | `0d606ae` | Todo en un PDF, cartas, avisos de cobro, anular un paz y salvo | `/{contrato,mi-contrato}/[id]/{expediente,cartas,carta,guardar-carta,anular-paz}` |
| B7 «Mi arriendo» | `4308fad` | Llevarlo sin contrato, e invitar | `/mis-arriendos`, `/mi-arriendo/nuevo`, `/mi-arriendo/[id]` y sus `editar`, `pagos`, `mes`, `pago`, `danos`, `dano`, `fotos`, `invitar` |
| B8 Tomar una invitación | `ba1766b` | Abrir, marcar pagos, revisar, enviar y decir si es | `/invitacion`, `/invitaciones`, `/mi-arriendo/[id]/quien-arrienda` |
| B9 Unir y comprobar | `a228372`, `8136316`, `407f01a` | Inicio con lo que espera respuesta y cinco caminos completos | — |
| B10 Segunda vuelta | `ebe7a8f`, `c4de156`, `7148ea8` y el de cierre | Los errores de la sección f | — |

Son 46 pantallas nuevas: 20 de quien arrienda y 26 de quien vive ahí.

## b. Dónde quedó cada función
Está completo en `EA2-inventario.md`. Se compararon las rutas de `app/` con las de la base: **ninguna se borró y ninguna función falta**. Lo que no está en ese inventario sigue como en `EA1C-inventario.md`.

## c. Salida real de los comandos

| Comando | Línea base | Al cerrar B10 |
|---|---|---|
| `npm run lint` | 0 | 0 |
| `npx tsc --noEmit` | 0 errores | 0 errores |
| `npm test` | 205 suites, 4281 pruebas | 221 suites, 4884 pruebas, todas en verde |
| `npx expo-doctor` | no se corrió | 18 de 20. Las 2 que faltan necesitan internet |
| `npx expo export --platform android` | no se corrió | Bien: 2402 módulos, 7,1 MB. `dist-ea2` se borró |

```
> expo lint
(sin salida, código 0)

npx tsc --noEmit
(sin salida, código 0)

npm test
Test Suites: 221 passed, 221 total
Tests:       4884 passed, 4884 total
Time:        70.882 s, estimated 76 s

npx expo-doctor
Unexpected error while running 'Check Expo config (app.json/ app.config.js) schema' check:
TypeError: fetch failed
Error: getaddrinfo ENOTFOUND exp.host
Warning: Could not fetch bundled native modules
18/20 checks passed. 2 checks failed.
✖ Check Expo config (app.json/ app.config.js) schema
✖ Validate packages against React Native Directory package metadata
  Directory check failed with unexpected server response

npx expo export --platform android --output-dir dist-ea2
Android Bundled 45140ms node_modules/expo-router/entry.js (2402 modules)
_expo/static/js/android/entry-….hbc (7.1MB)
Exported: dist-ea2
```

La nube no deja llegar a `exp.host` ni a `api.expo.dev`. **Conviene repetir `npx expo-doctor` en el PC**: aquí tampoco pudo comparar las versiones de los paquetes de Expo, así que esa parte no está comprobada.

## d. Pruebas que cambiaron, y por qué
La lista completa está en `EA2-progreso.md`. No se borró ni se desactivó ninguna. Las de B10:

| Prueba | Por qué |
|---|---|
| `ea2Cola` | Una cuota vencida lleva a Cobrar solo si esa persona está en mora; si no, al acuerdo |
| `ea2Acuerdos` | La franja del acuerdo lleva el id del vigente |
| `ea2MiArriendo`, `ea2Papeles` | «Dejar de llevarlo» y «Retirarlo» llevan casilla y botón rojo: no se deshacen |
| `ea2Base` | En una cuota o un arreglo se pregunta «¿Cuánto pagaste?», no «abonaste» |
| `inventarioContrato` | Las fotos de entrega ahora se reducen antes de subir, y la prueba lo comprueba |
| `pagosInquilino`, `portalInquilino`, `navegacionArrendador` | El servidor de mentira responde la lista de «Mi arriendo». Sin ella, la pestaña ahora dice que no pudo cargar |

Pruebas nuevas de B10: `ea2SegundaVuelta` y `ea2CasosDificiles`, y un grupo «segunda vuelta» en Entrega, Arreglos, Papeles, Invitación y Mi arriendo.

## e. Decisiones, lo que no se pudo y dudas

**Decisiones de B10** (las de B0 a B9 están en `EA2-progreso.md`)
- **Un valor de más de $21.474.836:** el servidor no lo guarda. El campo lo dice en vez de fallar al enviar, en todos los campos de plata de la app.
- **Después de un error 409**, la app vuelve a pedir lo que se ve: algo cambió mientras se miraba.
- **Cuenta sin contrato:** las cuatro puertas son Tengo un código, Llevar mi arriendo, Mi perfil y Mis datos, como dice el encargo. Avisos pasa a texto subrayado.
- **Tomar una invitación:** las cuentas van desde el primer mes compartido, aunque se diga que vive ahí desde antes. Quien arrienda puede escoger otra cosa.
- **Notas de la entrega:** cada entrega guarda las suyas. Las que alguien tuviera a medias con la versión anterior de esta rama no se leen.

**Lo que no se pudo hacer**
- Probar en un teléfono y con el servidor real.
- Quitar una fecha de aviso o de arreglo ya guardada en «Mi arriendo»: el servidor solo deja cambiarla.
- Dos comprobaciones de `expo-doctor`, por la red de la nube.

**Dudas para Jesús** (respondidas en EA2-V, con el código del servidor y con pruebas contra un servidor local: ver `EA2V.md`)
1. `POST /pagos` (quien vive ahí) no documenta `concepto`, `cobro_arreglo_id` ni `cuota_id`, aunque el reporte del servidor dice que van así. Hay que probarlo. → **Sí los acepta;** solo faltaban en la documentación.
2. El OpenAPI no dice con qué nombre viene la cuota en `detalles` de `MES_EN_ACUERDO` y `CUOTA_ANTERIOR_PENDIENTE`. La app espera `cuota_id`; si no viene, lleva al acuerdo. → **Viene como `cuota_id`** en los dos.
3. Al borrar el nombre de quien arrienda en «Mi arriendo» se manda vacío. El OpenAPI lo admite, pero no dice que lo borre. → **Vacío lo borra.**
4. Al quitar un descuento, la app muestra como «ya no se descuenta» los meses sin pagar ni vencer. El corte exacto lo hace el servidor. → Ver `EA2V.md`.
5. ¿El tope de $21.474.836 está bien para locales y bodegas? Subirlo es del servidor. → **Se queda así por ahora.**

## f. Lo que encontró la segunda vuelta
Hubo tres lecturas del código, dos de ellas independientes, y una revisión en el navegador. Los errores de comportamiento tienen una prueba que falló antes del arreglo. En el 29 y en la Cuenta (48) la prueba se escribió después. Lo marcado con * se corrigió sin una prueba propia.

**Plata y acuerdos**
1. Si cambiaba cuánto se debía de los mismos meses, la propuesta se quedaba con la cuenta vieja y fallaba siempre.
2. Cambiar un acuerdo que ya iba partía de todas sus cuotas, también las pagadas.
3. A mano se podía llegar a una sola cuota, y el servidor pide dos.
4. Quien arrienda y pidió terminar no podía hacerlo de una vez si después se vencía una cuota.
5. Con un acuerdo vigente y un cambio propuesto, la franja del vigente abría la propuesta.
6. El saldo de antes que va en un acuerdo se ofrecía pagar aparte.
7. Una cuota vencida sin mora llevaba a Cobrar, que decía «No tiene saldo vencido».
8. Cobrar ofrecía otro acuerdo cuando ya había una propuesta sin responder: la reemplazaba sin avisar.
9. Inicio no decía «En acuerdo, vas al día», y la escena de un mes en acuerdo no llevaba a ninguna parte.
10. Una propuesta que nunca empezó decía «Lo que faltaba pasó al otro acuerdo».
11. Buscar «cuotas» decía «Nadie te debe» si el acuerdo iba al día.

**«Mi arriendo» e invitaciones**

12. Al corregir «Vive ahí desde», las cuentas se corrían a esa fecha y el contrato podía nacer con años de deuda.
13. «¿Es quien te arrienda?» no decía nada si la propuesta ya no valía.
14. Volver a los pagos borraba lo escrito, y el atrás del teléfono sacaba de todo sin preguntar.
15. Las pestañas decían «Aún no tienes contratos» mientras cargaba o si fallaba.
16. Borrar el nombre de quien arrienda parecía guardarse, y no.
17. El Inicio que quedaba abierto no cambiaba de día.
18. «Dejar de llevarlo» no llevaba casilla ni botón rojo.
19. Con una invitación creada en otro teléfono, no había cómo anularla.
20. Un medio de pago nuevo tumbaba la pantalla.
21. Decía «ya tienen recibo» aunque no hubiera ningún pago aceptado. Con otro contrato y mala señal, además, podía abrir el viejo*.
22. El mismo mes de dos años distintos se confundía.
23. Dos pagos completos del mismo mes daban un mensaje que no decía qué quitar.
24. La app sumaba los pagos de un mes en vez de usar el total del servidor.
25. La lista decía «Solo lo ves tú» con una invitación abierta.
26. Una fecha puesta por error no se podía quitar antes de guardar*.

**Entrega, arreglos y papeles**

27. De la entrega a las fotos y de vuelta se perdían llaves, contadores y observación, y se podía enviar sin ellos.
28. Repetir un envío que sí había llegado terminaba en un error confuso y armaba otra versión.
29. Las fotos de la entrega subían sin reducir.
30. Las notas de la entrega no se borraban al cerrar la sesión.
31. Solo cabían las notas de una entrega: la segunda borraba las de la primera.
32. Una foto propia sin respuesta había que tomarla otra vez, y podía quedar dos veces. Lo mismo al reducir de nuevo las de «Mi arriendo».
33. Una foto propia de la versión anterior se perdía sin avisar.
34. Si se quitaba parte de un descuento, seguía diciendo el valor completo.
35. Para aceptar que no se descontara más, no se veía qué meses cambiaban ni cuánto.
36. En «¿Cómo quedó?», lo corregido tras un fallo a medias no se guardaba.
37. Ahí mismo, borrar un dato no lo borraba.
38. También decía que la propuesta llegó aunque hubiera otra.
39. Un arreglo que anotó quien arrienda decía «Lo pediste» o «Lo reportó».
40. Se preguntaba «¿Quedó bien?» por arreglos de antes de esta etapa.
41. «Todo en un PDF» hablaba de «guardado» al agotarse el tiempo, y la descarga seguía por debajo*.
42. Anular un paz y salvo podía decir «no hay nada por responder» con datos viejos.
43. Retirar un papel no llevaba casilla ni decía que la otra persona ya no lo podría abrir.
44. «Anular y crear otro» un enlace podía dejar dos abiertos.
45. Después de un 409 la pantalla no se actualizaba.
46. Un valor demasiado grande fallaba sin decir en qué campo.

**En el navegador**

47. Con letra 1,6, la fecha debajo de cada foto se partía en dos renglones*.
48. La Cuenta sin contrato no tenía las puertas del encargo. De paso se corrigieron frases en plural para un solo pago*.

**Cómo se miró.** 61 vistas de las pantallas nuevas y de las que cambiaron, a 360 de ancho, con letra 1 y 1,6, y otra vez con nombres muy largos y ocho cifras; las que tienen captura se compararon con ella. El visor se armó fuera del repositorio con `react-native-web`. No reemplaza al teléfono: la letra grande se simuló, y teclado, cámara y compartir no se probaron. Tampoco se vieron con datos `/mi-contrato/[id]/pagos-anotados` ni la historia del lugar; esas dos solo tienen pruebas. En la web se cortan dos cosas que en el teléfono no deberían: las cifras de la cabecera, que se encogen solas, y las palabras de más de 17 letras.

**Casos difíciles con pruebas:** nombre de 45 letras, ocho cifras, 24 cuotas, 30 contratos, un arreglo reabierto tres veces, ocho listas vacías y un servidor de antes en cuatro pantallas.

## g. Recorrido manual en el teléfono
Con dos cuentas de prueba: una de quien arrienda (A) y una de quien vive ahí (V), unidas por un contrato.

1. **Arreglo.** V pide uno. A le pone visita y título, toca «Ya quedó arreglado», anota el costo y propone la mitad. V responde «¿Quedó bien?», acepta su parte y la paga. Revisa que no salga como el arriendo de un mes.
2. **Descuento.** V anota otro que pagó, con factura. A ve cuánto recibiría cada mes y acepta. El mes dice arriendo, descuento y a pagar.
3. **Entrega.** A: Contrato → Fotos de entrega → Revisar y enviar. Escribe un contador, entra a las fotos y vuelve: el contador sigue ahí. V anota una foto, cierra la app, vuelve a abrirla y acepta con esa nota.
4. **Acuerdo.** Con dos meses vencidos, A: Cobrar → Proponerle un acuerdo. V pide otro plazo; A acepta. V paga la primera cuota. Mira el Inicio de los dos.
5. **Papeles.** A: Contrato → Papeles. Guarda una carta, crea el PDF y cancélalo a la mitad. Pide anular un paz y salvo; V responde desde Inicio.
6. **«Mi arriendo».** Con una cuenta sin contrato: Cuenta → Llevar mi arriendo. Anota dos pagos y un daño, e invita a A por WhatsApp.
7. **Tomar la invitación.** A: Contratos → Nuevo contrato → Me mandaron una invitación. Marca un pago, cambia «Vive ahí desde» a un año antes y mira que las cuentas no se muevan. Usa el atrás del teléfono en cada paso. V dice que sí y entra a su contrato.
8. **Letra grande.** Repite 1 y 4 con la letra del teléfono al máximo.
9. **Sin internet.** Abre Mis pagos y Papeles en modo avión: lo dicen y dejan reintentar.
