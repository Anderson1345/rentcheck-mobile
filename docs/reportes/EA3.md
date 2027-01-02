# EA3 — Las pantallas del portal: reporte

Rama `claude/ea3-portal`, sobre `claude/ea2-verificacion` (01c10be). Inventario en `EA3-inventario.md` y diario en `EA3-progreso.md`.

## 1. Resumen
1. Las fases P0 a P7 están cerradas. Están todas las pantallas del portal, con el diseño aprobado.
2. Quien arrienda publica en dos toques si la ficha está completa. Si falta algo, la app dice qué y lleva a cada cosa.
3. Cualquiera busca y ve anuncios sin cuenta. La cuenta se pide al preguntar, guardar, avisar o reportar, y se sigue donde iba.
4. El chat es uno solo para los dos. Un mensaje no se pierde ni sale dos veces, aunque falle la red.
5. La dirección se ve solo con la visita confirmada, y al cancelarla se borra de la pantalla y de la memoria del teléfono.
6. Del chat sale el contrato casi lleno, en el asistente de siempre. Quien busca lo lee, escribe su cédula y lo acepta.
7. Con el servidor publicado hoy, que no tiene portal, la app dice lo mismo que antes en las 259 pantallas comparadas.
8. Pasan @@NORMALES@@ pruebas normales. Contra el servidor del portal pasan @@SERVIDOR@@, en las dos vueltas.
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
@@SALIDAS@@

## 5. Con cada servidor
@@SERVIDORES@@

## 6. Peticiones al abrir
Con la app recién abierta, sin nada en memoria. El marco pide, una vez por sesión, el perfil, si hay portal y la versión de la política; no se cuentan en la tabla. Ninguna se repite. La versión de la política sale dos veces en «Mis datos» desde antes: una despierta al servidor y la otra es el dato.

@@PETICIONES@@

Dos pasan de cuatro si se cuenta todo lo del marco: Mensajes y Guardados, porque las pestañas de quien busca preguntan por sus contratos y por «Mi arriendo» para saber cuáles mostrar. El Inicio de quien vive en arriendo ya pasaba de cuatro y suma una. `/inicio`, del servidor siguiente, lo resuelve.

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
10. Con letra grande y con TalkBack o VoiceOver: la frase de búsqueda, el chat y los horarios.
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
- **Bloquear no cancela la visita** en el servidor, y la app lo dice.
- **Pruebas que ya existían y cambiaron:** `ea1cCaida` y `panelArrendador`, porque Inicio ahora pregunta si hay portal; `ea3PantallasPublicas`, porque quien arrienda ya no espera una carga en «preguntar»; y `inmueblesLista`, que ahora espera las vueltas que necesita. Ninguna pide menos que antes, salvo que Inicio hace una petición más.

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
