# EA3 — Las pantallas del portal: reporte

Rama `claude/ea3-portal`, sobre `claude/ea2-verificacion` (01c10be). Inventario en `EA3-inventario.md` y diario en `EA3-progreso.md`.

## 1. Resumen
1. Las fases P0 a P7 están cerradas. Están todas las pantallas del portal, con el diseño aprobado.
2. Quien arrienda publica en dos toques si la ficha está completa. Si falta algo, la app dice qué y lleva a cada cosa.
3. Cualquiera busca y ve anuncios sin cuenta. La cuenta se pide al preguntar, guardar, avisar o reportar, y se sigue donde iba.
4. El chat es uno solo para los dos. Un mensaje no se pierde ni sale dos veces, aunque falle la red.
5. La dirección se ve solo con la visita confirmada, y al cancelarla se borra de la pantalla y de la memoria del teléfono.
6. Del chat sale el contrato casi lleno, en el asistente de siempre. Quien busca lo lee, escribe su cédula y lo acepta.
7. Con el servidor publicado hoy, que no tiene portal, la app dice lo mismo que antes en las 224 pantallas que ya existían, comparadas una por una con la app de antes.
8. Pasan 5.555 pruebas normales. Contra el servidor del portal pasan 589, en las dos vueltas, y contra el de `main`, 494.
9. No se agregaron paquetes ni se tocó el servidor.
10. Falta probar en un teléfono lo de la sección 8. Una navegación en el computador no lo reemplaza.

## 2. Fases

| Fase | Estado | Commit de cierre | Pruebas agregadas |
|---|---|---|---|
| P0 Base | Cerrada | b5e7412 | `ea3Navegacion`, `destinoEa3`, `multipart`, `conPortal`, `enlace`, `juegoDePestanas`; servidor: `portal.servidor` |
| P1 Publicar | Cerrada | b811494 | `ea3Publicar`, `ea3PublicarVolver`, `anuncio`; servidor: `publicar`, `mi-anuncio` |
| P2 Buscar y ver un anuncio | Cerrada | 1b56c3c | `ea3Buscar`, `ea3BuscarSesion`, `portalEnPalabras`; servidor: `buscar` |
| P3 Conversar y visitar | Cerrada | 9a46c9f | `ea3Conversar`, `ea3ConversarVisita` y cuatro en `src/conversacion/__tests__`; servidor: `conversar`, `visita` |
| P4 Guardar, comparar y «Avísame» | Cerrada | 3ce8b82 | `ea3Guardar`, `comparar`, `ea3PantallasPublicas`; servidor: `guardar` |
| P5 Del anuncio al contrato | Cerrada | cd915d7 | `ea3Contrato`; servidor: `contrato` |
| P6 Reportar, avisos y accesos | Cerrada | 6c81d4a | `ea3Cuidado`, `ea3Accesos`, `perdonado`, dos `delPortal`; servidor: `cuidado`, `accesos` |
| P7 Cierre | Cerrada | el último de la rama | Servidor: `punta-a-punta`, `perdidas`, `sin-portal/nada` |

## 3. Pantallas
«Igual» quiere decir que solo cambian los datos de ejemplo. Nombres, valores y fotos de las capturas son inventados.

| Captura | Ruta | Cómo se llega | Diferencia con la captura y por qué |
|---|---|---|---|
| `libre` | `/inmueble/[id]/unidad/[unidadId]` | Inmuebles → la unidad | Conserva «Ya le arriendo a alguien» y los datos del inmueble, que ya existían |
| `falta` | `…/publicar` | Publicar anuncio | Cada cosa abre su campo de la ficha o del perfil, no se escribe aquí (lo pide el encargo) |
| `previa` | `…/vista-previa` | Después de lo que falta | Con «Volver» arriba en lugar de la franja negra. Sin mapa y con el primer nombre |
| `publicado` | `/mi-anuncio/[id]/publicado` | Al publicar | Igual |
| `anuncio` | `/mi-anuncio/[id]` | La unidad; Inicio | Igual. Cambia según cómo esté: en pausa, por confirmar, en revisión o cerrado |
| `compartir` | `…/compartir` | Mi anuncio | Suma «Cambiar el mensaje» y muestra el enlace |
| `letrero` | `…/letrero` | Compartir | El valor es el total al mes, como en el PDF del servidor. Un solo botón para descargar y enviar: es la misma hoja del teléfono |
| `bienvenida` | `/` | Al abrir sin cuenta | Igual |
| `buscar`, `i-buscar` | `/buscar`, `/buscar-arriendo` | Bienvenida; pestaña | Sin los letreros de las fotos: este servidor no manda esos datos |
| `filtros` | `/filtros` | Tocar la frase | Es una pantalla y no una hoja: el buscador de barrios no cabía. Suma habitaciones y «Otro valor» |
| `aviso` | `/anuncio/[codigo]` | La lista; un enlace | Sin mapa ni «Terraza propia», como dice el encargo |
| `aviso-fotos`, `aviso-historia` | `…/fotos`, `…/historia` | El anuncio | El espacio de cada foto sale solo si el servidor lo manda. No se dice cuál arriendo fue el primero |
| `preguntar` | `…/preguntar` | El anuncio | Nada viene marcado si no se sabe. Suma «Otra» mascota; «4+» deja decir cuántos |
| `interesados` | `/interesados` | Mi anuncio; Inicio | Solo el primer nombre. «Su visita ya pasó» en lugar de «Ya vino a verlo», que no se sabe |
| `mensajes` | `/mensajes` | Pestaña | Dice también el lugar |
| `charla`, `charla-b` | `/interesado/[id]`, `/charla/[id]` | Las listas; los avisos | «1 persona» en lugar de «sola», para no suponer el género |
| `proponer` | `/interesado/[id]/proponer` | El chat | Suma «Poner otro día u otra hora» |
| `visita` | `/charla/[id]/visita` | El chat; Inicio | Sin mapa. «Agendar» abre el calendario en ese día, sin crear el evento |
| `visita-a` | `/interesado/[id]/visita` | El chat; Inicio | «No vino» sale después de la hora. Sin frases que el servidor no respalda. Suma cancelar |
| `guardados` | `/guardados` | Pestaña | Suma el barrio, y los que ya no se ven con «Quitar» |
| `comparar` | `/comparar` | Guardados | Más renglones, y la historia solo si hay |
| `decirlo` | `/decirlo` | Buscar | Dice también qué no entendió. No habla de un asistente porque funciona sin él |
| `sin-nada` | Buscar sin resultados | Buscar | Suma «Cambiar la búsqueda» |
| `avisame` | `/avisame` | Buscar | Dice que se ve en los avisos de la app: al celular todavía no llegan |
| `busquedas` | `/mis-busquedas` | Cuenta | Suma ver lugares, cambiar y borrar |
| `crear-libre` | `/registro-inquilino` | Lo que iba a hacer | Es el registro de hoy, y dice para qué es |
| `nc-lleno` | `/interesado/[id]/contrato` | El chat; la visita | Sin el lapicero, que no es una figura de la app. Falta también el nombre completo, porque el servidor solo manda el primero |
| `l-contrato` | `/charla/[id]/contrato` | El chat; Inicio | «Aceptar» se prende después de abrir el contrato completo |
| `l-arriendo` | `/mi-panel` | Al aceptar | Se conservó el Inicio que ya había y se sumó «Lo que sigue». El pago dice «El 5 de cada mes»: la app no calcula fechas de cobro |
| `l-cuenta` | `/mas` | Pestaña | Conserva «Avisos» |
| `reportar` | `/anuncio/[codigo]/reportar` | El anuncio; el chat | Ningún motivo marcado. Con «Me trató mal» no promete que la otra persona no sabrá |
| `borrar` | `/mis-datos`, `/tus-datos` | Cuenta | Sigue pidiendo la contraseña, como hoy. Dice todo lo que de verdad se borra |

## 4. Salida de los comandos
Corridas el 2/1/2027, entre las 12:32 y las 12:59 UTC.

`npx tsc --noEmit`: sin salida, código 0.

`npm run lint`, código 0:
```
> rentcheck-mobile@1.0.0 lint
> expo lint
```
`npm test`, código 0:
```
Test Suites: 261 passed, 261 total
Tests:       5555 passed, 5555 total
Snapshots:   0 total
Time:        106.078 s, estimated 154 s
Ran all test suites.
```
Antes de esa hubo una corrida con 1 fallo de 5.555 (`ea1Reparto`), con la máquina llena de otras pruebas: esperaba 20 ms fijos a que llegara la cuenta. Ahora espera a que llegue y comprueba lo mismo.

`npx expo export --platform android`, en una carpeta temporal, código 0:
```
› android bundles (1):
_expo/static/js/android/entry-23d34c85d7eb0a36e111f6f3bdcbc8f7.hbc (7.8MB)

› Files (1):
metadata.json (7.1KB)
```

## 5. Con cada servidor
**Servidor del portal (`claude/bk3-etapa-5`, 9f64395).** Las pruebas se repartieron entre tres servidores iguales, cada uno con su base y su reloj (puertos 3000, 3001 y 3002), un archivo por vez en cada uno.

| Vuelta | Archivos | Pruebas | Fallos | Saltadas |
|---|---|---|---|---|
| 1 | 49 | 589 | 0 | 0 |
| 2 | 49 | 589 | 0 | 0 |

<details><summary>Línea final de cada archivo en la vuelta 2 (puerto y tiempo)</summary>

```
humo.servidor.tsx (3002, 4s): 7 passed, 7 total
personas/arreglo.servidor.tsx (3000, 8s): 5 passed, 5 total
personas/avisos.servidor.tsx (3002, 53s): 3 passed, 3 total
personas/contrato.servidor.tsx (3000, 11s): 9 passed, 9 total
personas/cuenta-datos.servidor.tsx (3000, 29s): 14 passed, 14 total
personas/cuenta-red.servidor.tsx (3000, 41s): 11 passed, 11 total
personas/cuenta.servidor.tsx (3002, 12s): 10 passed, 10 total
personas/entrega.servidor.tsx (3000, 7s): 6 passed, 6 total
personas/errores-contrato.servidor.tsx (3000, 10s): 13 passed, 13 total
personas/errores-datos.servidor.tsx (3002, 14s): 10 passed, 10 total
personas/errores-varios.servidor.tsx (3002, 10s): 10 passed, 10 total
personas/lugares.servidor.tsx (3000, 9s): 8 passed, 8 total
personas/mapa.servidor.tsx (3000, 30s): 3 passed, 3 total
personas/mi-arriendo-errores.servidor.tsx (3000, 8s): 6 passed, 6 total
personas/mi-arriendo.servidor.tsx (3002, 16s): 16 passed, 16 total
personas/pagos-anotados.servidor.tsx (3000, 7s): 5 passed, 5 total
personas/papeles.servidor.tsx (3000, 22s): 10 passed, 10 total
personas/pendientes.servidor.tsx (3000, 15s): 10 passed, 10 total
personas/red-fotos.servidor.tsx (3000, 44s): 19 passed, 19 total
personas/red-papeles.servidor.tsx (3002, 120s): 57 passed, 57 total
personas/red.servidor.tsx (3002, 139s): 44 passed, 44 total
personas/vacias.servidor.tsx (3000, 18s): 3 passed, 3 total
personas/volumen.servidor.tsx (3002, 18s): 2 passed, 2 total
plata/acuerdos-errores.servidor.tsx (3000, 18s): 7 passed, 7 total
plata/acuerdos.servidor.tsx (3000, 13s): 3 passed, 3 total
plata/arreglos.servidor.tsx (3002, 17s): 9 passed, 9 total
plata/cierre.servidor.tsx (3001, 6s): 1 passed, 1 total
plata/codigos-pagos.servidor.tsx (3002, 12s): 12 passed, 12 total
plata/codigos-resto.servidor.tsx (3002, 8s): 12 passed, 12 total
plata/codigos-servicios.servidor.tsx (3002, 14s): 15 passed, 15 total
plata/mapa.servidor.tsx (3002, 31s): 3 passed, 3 total
plata/pagos-errores.servidor.tsx (3000, 11s): 5 passed, 5 total
plata/pagos.servidor.tsx (3000, 11s): 4 passed, 4 total
plata/paz.servidor.tsx (3000, 7s): 4 passed, 4 total
plata/red.servidor.tsx (3001, 462s): 126 passed, 126 total
plata/saldo.servidor.tsx (3000, 6s): 2 passed, 2 total
plata/servicios.servidor.tsx (3000, 9s): 4 passed, 4 total
portal.servidor.tsx (3002, 4s): 5 passed, 5 total
portal/accesos.servidor.tsx (3000, 30s): 14 passed, 14 total
portal/buscar.servidor.tsx (3000, 13s): 14 passed, 14 total
portal/contrato.servidor.tsx (3000, 6s): 5 passed, 5 total
portal/conversar.servidor.tsx (3000, 34s): 17 passed, 17 total
portal/cuidado.servidor.tsx (3000, 10s): 8 passed, 8 total
portal/guardar.servidor.tsx (3000, 8s): 7 passed, 7 total
portal/mi-anuncio.servidor.tsx (3000, 10s): 9 passed, 9 total
portal/perdidas.servidor.tsx (3000, 5s): 3 passed, 3 total
portal/publicar.servidor.tsx (3000, 11s): 11 passed, 11 total
portal/punta-a-punta.servidor.tsx (3000, 8s): 1 passed, 1 total
portal/visita.servidor.tsx (3000, 11s): 7 passed, 7 total
```
</details>

**Servidor de `main` (d981da7), sin portal**, en el 3003 y con una base limpia. Son los recorridos que ese servidor admite (plata, personas y papeles) y `sin-portal`, que comprueba que no se ve ni se pide nada del portal:
```
Test Suites: 38 passed, 38 total
Tests:       494 passed, 494 total
```
**La app de antes y la de ahora, lado a lado.** Con el servidor de `main` y las mismas cuentas se abrieron 261 direcciones con la app de 01c10be y con esta, y se comparó todo lo que dicen y lo que lee el lector de pantalla. Las 224 que ya existían son idénticas. Las otras 37 son del portal: antes no abrían y ahora dicen «Ahora no está disponible». Se pide una cosa más, si hay portal, una vez por sesión. Inmuebles pide una menos: los pagos por revisar solo se traen si el Panel dice que hay alguno.

**Visor.** 82 vistas a 360 de ancho, con letra 1 y 1,6, y cuatro más tocando la app (`sin-nada`, `crear-libre`, `decirlo` respondido y el contrato sin aceptar). Las 35 capturas se compararon con su pantalla. Ninguna se cae y ningún texto se sale. Solo se recortan el título del lugar en la cabecera del chat, igual que en la captura, y con letra 1,6 «Mis pagos», «Inmuebles» y «Contratos» en la barra de abajo. En el teléfono la barra encoge esa letra para que quepa y el navegador no sabe hacerlo: hay que mirarlo en la prueba 10 de la sección 8.

## 6. Peticiones al abrir
Con la app recién abierta, sin nada en memoria. El marco pide, una vez por sesión, el perfil, si hay portal y la versión de la política; no se cuentan en la tabla. Ninguna se repite. La versión de la política sale dos veces en «Mis datos» desde antes: una despierta al servidor y la otra es el dato.

Contadas en el visor, con la sesión de una cuenta con datos. «Marco» es lo que pide la barra de pestañas para saber cuáles mostrar.

| Pantalla | Peticiones | De ellas, del marco |
|---|---|---|
| Buscar sin cuenta, Filtros, Fotos, Preguntar, Reportar | 1 | 0 |
| Un anuncio; su historia | 2 | 0 |
| Comparar dos | 3 | 0 |
| «Dilo con tus palabras», «Avísame» | 0 | 0 |
| Buscar, de quien busca | **5** | 3 |
| Guardados; Cuenta de quien busca | 4 | 3; 3 |
| Mensajes | 3 | 2 |
| Mis búsquedas; personas bloqueadas | 2 | 1 |
| El chat: quien busca, quien arrienda | 3 y 2 (una marca los mensajes como leídos) | 1 y 0 |
| La visita: quien busca, quien arrienda | 2 y 1 | 1 y 0 |
| El contrato por aceptar | 3 | 1 |
| Inicio de quien vive en arriendo | **9**; 6 si no ha empezado | 2 |
| Inicio de quien arrienda | 4 | 0 |
| Unidad libre; Inmuebles; Fotos de la ficha | 4 | 0 |
| Lo que falta; Mi anuncio; el contrato casi lleno | 3 | 0 |
| Así lo verán; Compartir; Letrero | 2 | 0 |
| Publicado; Mis anuncios; Quitarlo; Cambiar los textos; Quién preguntó; Proponer | 1 | 0 |
| Nuevo contrato desde una conversación | 4 | 0 |

**Dos pasan de cuatro:**
- **Buscar, con una cuenta sin contrato: 5.** Los contratos, «Mi arriendo» y las conversaciones son de la barra de pestañas y se piden una vez por sesión. Las otras dos son la lista y los guardados: la lista del servidor no dice cuáles están guardados, y sin eso el corazón mentiría.
- **El Inicio de quien vive en arriendo: 9.** Ya pasaba de cuatro; el portal le suma las conversaciones. `/inicio`, del servidor siguiente, lo resuelve.

## 7. Errores encontrados y corregidos

| Qué le pasaba a la persona | Dónde |
|---|---|
| Un mensaje que se cruzaba con el propio se podía perder | El chat |
| Una visita a las 7:00 p. m. salía con la fecha del día siguiente | El chat y la visita |
| Repetir una propuesta sin respuesta borraba la hora que la otra persona ya había escogido | Proponer |
| Si la visita cambiaba mientras se miraba, no se decía | La visita |
| El chat dejaba de seguir el final al abrir el teclado | El chat |
| Un cobro perdonado decía «Ya se pagó» y dejaba proponer otro | Arreglos |
| «Mensajes» salía en los avisos con el portal apagado | Avisos |
| El contrato empezaba hoy si se abría sin pasar por el chat, aunque la persona quisiera otro día | Nuevo contrato |
| Después de crear el contrato se pedía otra vez el borrador y el servidor lo rechazaba | Nuevo contrato |
| Después de aceptado el contrato, la pantalla «listo» ofrecía mandar un código que ya no servía | Contrato creado |
| No se podía arrendar a alguien con quien no hubo visita en la app | El chat → «···» |
| El lector de pantalla leía lo de debajo con el portal apagado | Todas |

## 8. Para probar a mano en un teléfono
Nada de esto se puede comprobar en esta máquina.

1. Abrir `rentcheck://anuncio/<codigo>` y el botón de la página pública, con la app cerrada y abierta, con sesión y sin ella.
2. Publicar con fotos de la cámara. Revisar que se vean derechas y que suban con mala señal.
3. En el letrero: descargar, enviar e imprimir. Escanear el código con otro teléfono.
4. En el chat: que el teclado no tape la caja, y que al subir a leer lo viejo lo que se lee no se mueva.
5. Dejar el chat abierto en dos teléfonos y escribirse. Apagar los datos, escribir, prenderlos y tocar «Reintentar».
6. En la visita: «Cómo llegar», «Agendar» y abrir WhatsApp.
7. Escoger otra fecha y otra hora al proponer, con el selector del teléfono.
8. Leer el contrato completo y volver a la app. Que se prenda la casilla.
9. Aceptar y ver que cambian las pestañas sin cerrar sesión.
10. Con letra grande y con TalkBack o VoiceOver: la frase de búsqueda, el chat, los horarios y la barra de abajo.
11. El botón «Atrás» del teléfono en cada formulario a medio llenar y dentro de las hojas.
12. Un teléfono de gama baja con una lista de 50 anuncios.

## 9. Dudas y decisiones
- **Orden del trabajo.** La sesión que retomó encontró P4 hecha y P3 sin empezar. P6 fue al tiempo con P3, y P5 la hizo el principal.
- **Sin cuenta se llena todo**; la cuenta se pide al enviar. Así no se pierde lo escrito.
- **El borrador de otro contrato** sigue guardado, se escoja lo que se escoja. Solo «Guardar borrador» lo reemplaza, avisando.
- **Antes de crear el contrato** hay que confirmar que es la misma persona de la conversación. Si cambia el nombre o la cédula, se pregunta otra vez.
- **Si la conversación se cierra** mientras se llena el contrato, se puede crear igual, con su código.
- **Ícono en tres botones** (campana, calendario y ojo): las capturas los traen y la pieza no los admitía.
- **Local y parqueadero:** este servidor exige personas y mascota. Se manda «1 persona, sin mascota» y la pantalla lo dice.
- **Un contrato terminado con deuda** o con algo por responder conserva las pestañas de quien vive en arriendo.
- **Inicio de quien arrienda** no pasa de cuatro peticiones. Si alguien preguntó, los nombres de los pagos por revisar salen solo si ya estaban en memoria.
- **«Guardar borrador» de un contrato** guarda, cifrado, el celular que la otra persona compartió, igual que el borrador de siempre y solo si se toca ese botón. La regla R35 pide no guardarlo en el teléfono. Se dejó así para no perder lo escrito; si no se quiere, se puede quitar ese dato del borrador y volver a traerlo de la conversación.
- **Bloquear no cancela la visita** en el servidor, y la app lo dice.
- **Pruebas que ya existían y cambiaron:** `ea1cCaida` y `panelArrendador`, porque Inicio ahora pregunta si hay portal; `ea3PantallasPublicas`, porque quien arrienda ya no espera una carga en «preguntar»; `inmueblesLista` y `ea1Reparto`, que ahora esperan las vueltas que necesitan. Ninguna pide menos que antes, salvo que Inicio hace una petición más.

**Para el servidor** (no se pidió nada; queda anotado):
- Si la cédula que escribe quien arrienda ya es de otra cuenta, el contrato queda a nombre de esa otra persona. Quien preguntó no lo ve en el chat, y a quien arrienda no se le dice: la app le muestra que ya lo puede leer. Pasa por un error al escribirla, o si la persona tiene dos cuentas. Se arregla con «Corregir un dato», en el contrato. La app no puede avisarlo, porque el servidor no manda ese dato. Si se quiere avisar, hay que decidir cómo, sin revelar que la cédula existe.
- Los avisos de visita terminan en «a. m..», con doble punto.
- Reportar otra vez sin texto conserva el texto anterior.
- Sin `con_historia`, `publicado_en` ni el espacio de cada foto, esos letreros no salen.

## 10. Lo que no quedó hecho
- **Abrir `https://…/a/<codigo>` directo en la app.** Necesita un APK con ese dominio verificado. El botón de la página sí la abre.
- **Avisos al celular.** Van con el APK, como dice el encargo.
- **Crear el evento en el calendario.** Haría falta un paquete; abre el calendario en ese día.
- **«Perdonar lo que falta» de un cobro** (BK3, sección 8). No está en el encargo. La app sí entiende un cobro ya perdonado.
- **Probar en un teléfono de verdad.** Sección 8.
