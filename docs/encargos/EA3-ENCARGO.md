# EA3 — Las pantallas del portal

> Lo escribe el chat guía (1/1/2027). Es de solo lectura para la IA de programación.
> Repositorio: `rentcheck-mobile`. Solo app: no toca el servidor ni pide rutas nuevas.
> Base: `claude/ea2-verificacion` (01c10be), todavía sin fusionar. Rama de entrega: `claude/ea3-portal`.
> Servidor de esta etapa: rama `claude/bk3-etapa-5` de `rentcheck-backend`, sin publicar. La app tiene que seguir funcionando igual con el servidor publicado hoy, que no lo tiene.
> Lee también `REGLAS.md` (R1 a R24), las reglas R26 a R30 de `EA2-ENCARGO.md` (la R25 ya solo vale para opiniones, historial compartido, gastos, ayudantes y pago en línea), `BK3-para-la-app.md` y `docs/diseno/ea3/LEEME.md`.
> Una fase = uno o más commits; el que la cierra dice `EA3 P<N> cerrada`. La app queda usable al cerrar cada fase.

## 0. Cómo se trabaja

Tú eres el **principal**. Haces P0 y P7. Para las olas 1 a 3, lanza dos agentes en el mismo mensaje, en segundo plano, cada uno en su git worktree (`claude/ea3-a` y `claude/ea3-b`), con su `npm ci` y su servidor local. No más de dos.

| Ola | Agente A | Agente B |
|---|---|---|
| 1 | **P1** Publicar | **P2** Buscar y ver un anuncio |
| 2 | **P3** Conversar y visitar | **P4** Guardar, comparar y «Avísame» |
| 3 | **P5** Del anuncio al contrato | **P6** Reportar, avisos y accesos |

**Solo los cambia el principal:** `src/api/cliente.ts`, `errores.ts`, `tipos.gen.ts`, `dibujos.ts`, `pestanas.ts`, los `_layout.tsx`, `src/pruebas/**`, `pruebas-servidor/**` compartido, `src/busqueda/**` y las piezas de `src/componentes/v6/` que ya existen. Los agentes piden el cambio con el texto exacto. Las piezas nuevas de cada uno van en `src/componentes/v6/portal/` (B) y `src/componentes/v6/conversacion/` y `anuncio/` (A).

Al cerrar cada ola: lee el código de los dos, únelo, corre tipos, lint y todas las pruebas, haz push y ponlos al día con `git merge --ff-only`.

### Reglas que se agregan
**R31. El diseño está aprobado.** Nada de colores, figuras, tarjetas ni tamaños nuevos. Si algo no cabe en una pieza que ya existe, se usa la más parecida y se anota.

**R32. Sin portal, nada se nota.** Si `portal.activo` no viene o es falso, no aparece ninguna entrada, pestaña, alerta ni acción de búsqueda, y las pantallas de hoy quedan idénticas. Si se apaga con la app abierta, lo que se abra dice «Ahora no está disponible» y ofrece volver.

**R33. Mirar no pide cuenta.** Buscar, ver un anuncio, sus fotos, su historia y comparar funcionan sin sesión. Guardar, preguntar, «Avísame» y reportar la piden, y al crearla o entrar **se sigue justo donde iba**, con lo escrito.

**R34. Cada valor dice de dónde sale.** «Lo dice Rodrigo», «Es un estimado, puede variar» o «Sale de RentCheck», según `origen`. El total lo suma el servidor.

**R35. La dirección y el celular solo cuando tocan.** La dirección, con la visita confirmada. El celular, si esa persona lo comparte. Ni en la memoria guardada del teléfono, ni en registros, ni en una ruta. Al cancelarse la visita se borran de la pantalla y de las consultas.

**R36. Nada sobre cómo es una persona.** Los interesados van por orden de llegada. Sin puntajes, filtros ni preguntas que el servidor no tenga.

**R37. Plata antes de firmar, no.** El aviso «No pagues antes de ver el lugar y firmar» sale en la visita de quien busca y en el chat cuando `aviso_no_pagues` lo diga. La app no tiene dónde mandar un anticipo.

**R38. Gastar pocos datos.** En listas, `miniatura_url`. La foto grande, solo al abrir. Al subir una foto de la ficha, la app hace y manda su `miniatura` (hasta 100 KB).

### Dónde vive cada cosa

| Quién | Pestañas |
|---|---|
| Quien arrienda | Las 5 de hoy. El portal entra por **la unidad libre** y por Inicio |
| Quien vive en arriendo, con contrato o con «Mi arriendo» | Inicio, Mis pagos, Arreglos, **Buscar**, Cuenta. Guardados y Mensajes, arriba en Buscar (`i-buscar`) |
| Cuenta sin contrato ni «Mi arriendo» | **Buscar, Guardados, Mensajes, Cuenta** (`l-cuenta`) |
| Sin cuenta | Bienvenida → «Busco arriendo» → Buscar, sin barra de pestañas, con «Entrar» arriba |

Al recibir un contrato o empezar «Mi arriendo», las pestañas cambian solas a las de quien vive en arriendo; al terminar todo, al revés. Sin cerrar sesión y sin perder dónde iba.

| Función de quien arrienda | Dónde |
|---|---|
| Publicar | Unidad libre: el botón negro. Ocupada con salida segura: en «El lugar», texto subrayado al final |
| Mi anuncio | La misma unidad, que ahora dice cómo va; y en Inicio si espera algo |
| Todos los anuncios | Inmuebles, texto subrayado al final, solo si hay alguno. Lista sencilla |
| Quién preguntó y conversaciones | Mi anuncio → «Responderles», y en Inicio |
| Letrero | Mi anuncio → Compartir |

### Correcciones a las capturas
| Captura | Qué cambia |
|---|---|
| `previa`, `aviso` | No hay mapa: «Dónde queda» dice barrio, localidad y ciudad, con la figura `pin`, y que la dirección llega al confirmar la visita. El nombre es solo el primero. «Terraza propia» no existe como dato |
| `aviso`, `previa` | Las fotos dicen el espacio («Sala») solo si el servidor lo manda |
| `buscar` | «Con historia» y «Nuevo aquí» solo si vienen `con_historia` y `publicado_en` (los manda el servidor siguiente). Sin eso, la foto va sin letrero |
| `filtros` | El barrio sale de `GET /portal/zonas`, con buscador; se pueden escoger varios. «Y cerca» no existe. El valor también se puede escribir |
| `anuncio` | Son cuatro puertas: Sigue libre, Compartir, Verlo como lo ven, Fotos y datos. «Pausar» arriba; «Quitar el anuncio», subrayado al final. «4 personas buscan algo así» solo si el servidor da un número |
| `falta` | Cada cosa que falta lleva a su campo de la ficha. La matrícula se guarda en el perfil. «Todavía no la tengo» guarda lo demás y vuelve |
| `compartir` | El mensaje se puede editar antes de mandarlo |
| `proponer` | De 1 a 3 horarios, también con otra fecha y hora |
| `visita` | Sin mapa: la dirección completa, «Cómo llegar» abre la app de mapas del teléfono y «Agendar» usa lo que la app ya tenga para el calendario; si no hay nada, abre el calendario del teléfono sin agregar paquetes |
| `visita-a` | «No vino» solo sale después de la hora |
| `charla`, `charla-b` | Es la misma pieza para los dos roles |
| `nc-lleno` | «Completar» abre el asistente de contrato de siempre, lleno. No se hace otro |
| `l-arriendo` | Es cómo queda Inicio en un contrato que no ha empezado. Si ya existe algo así, se conserva y se completa |
| `crear-libre` | Se llega desde lo que la persona quería hacer, y lo dice. Es el registro de hoy sin código, no otro |
| `comparar` | La historia se pide aparte y solo se muestra si hay datos |
| `bienvenida` | «Busco arriendo» se suma a lo que hay hoy. No cambia nada más |

---

## P0 · Base (principal)
1. `openapi-bk3.json` pasa a `docs/api/openapi.json`; `npm run api:tipos`. Lo que el servidor publicado no manda sigue siendo opcional.
2. Textos de todos los códigos de error nuevos, los enums con su `Record`, y las alertas de la sección 10 de `BK3-para-la-app.md` con su destino.
3. Las cinco figuras. Las pestañas nuevas, el cambio solo entre un juego y otro, y las rutas públicas sin sesión, en un grupo que las protege bien: quien arrienda y abre un anuncio desde un enlace también lo ve.
4. El enlace `rentcheck://anuncio/<codigo>` y el de la página pública, con la app cerrada, abierta, con y sin sesión.
5. «Seguir donde iba» (R33), como pieza única: la usan P2, P3 y P4.
6. La política cambió de versión: que se pida aceptar otra vez, por el camino que ya existe.
7. `Idempotency-Key` también al crear un inmueble, una unidad, una foto de entrega y un acuerdo. El servidor de hoy la ignora; el siguiente la usa. Lo que la app ya hace para no repetir se queda.
8. `pruebas-servidor/levantar.sh` con el servidor de esta etapa, y ayudas para crear una unidad lista para publicar, un anuncio y una conversación.

## P1 · Publicar (A)
`libre`, `falta`, `previa`, `publicado`, `anuncio`, `compartir`, `letrero`.
- Un solo camino: **Publicar anuncio → lo que falta (si falta algo) → así lo verán → Publicar**. Con la ficha completa son dos toques.
- Título y descripción opcionales, en «así lo verán», con «Cambiar algo». Si el texto trae un celular o una dirección, se dice cuál parte quitar y no se borra lo escrito.
- Las fotos que no salen se explican: «Esta se tomó cuando alguien vivía ahí». Se muestra una por una, después de verla grande.
- El anuncio según `situacion`: visible, pausado, por confirmar («¿Sigue libre?» como lo primero), en revisión (qué pasa y dar tu versión una vez) y cerrado («Publicar otra vez»).
- Quitarlo cierra las conversaciones: casilla y botón rojo.
- Letrero con y sin precio: descargar, compartir e imprimir con lo que la app ya tiene.
- «Ya tengo a quién arrendarle» lleva al contrato nuevo de siempre.

## P2 · Buscar y ver un anuncio (B)
`bienvenida`, `buscar`, `i-buscar`, `filtros`, `aviso`, `aviso-fotos`, `aviso-historia`.
- La frase de búsqueda es una pieza (`FraseDeBusqueda`): la usan Buscar, «Dilo con tus palabras», «Avísame» y Mis búsquedas. Cada parte se toca y abre los filtros en ese punto. Con lector de pantalla se lee como una frase y cada parte dice que se puede cambiar.
- La última búsqueda se recuerda en el teléfono. Sin ninguna, empieza abierta: no inventa un barrio ni un valor.
- Lista por cursor sin repetidos, con 20 por página, orden y volver al mismo punto al regresar de un anuncio.
- El anuncio: fotos que se deslizan, total al mes grande, de dónde sale cada renglón, sin depósito solo si `sin_deposito`, el lugar, historia con «Ver toda la historia» y «Preguntar o pedir visita» siempre a mano.
- Ya arrendado, no disponible y código inventado tienen cada uno su texto y a dónde seguir.
- Un dato sin responder no se muestra como «No».

## P3 · Conversar y visitar (A)
`preguntar`, `interesados`, `mensajes`, `charla`, `charla-b`, `proponer`, `visita`, `visita-a`.
- **Preguntar:** lo que se sabe va puesto. Para lo que no es vivienda, personas y mascota no se preguntan si el servidor las acepta vacías; con el de esta etapa todavía se piden.
- **El chat** es una sola pieza para los dos roles: arriba, tres pasos (Pregunta, Visita, Contrato) que dicen en cuál va. Mensajes del más viejo al más nuevo, abre al final, no salta al llegar uno nuevo si se está leyendo arriba.
- Trae lo nuevo con `despues_de` cada 10 segundos solo con el chat a la vista, más despacio si no pasa nada, y se detiene al salir, sin conexión o con el servidor dormido. Nunca vuelve a pedir toda la conversación.
- Un mensaje sale de inmediato como «Enviando»; si falla queda ahí con «Reintentar», con la misma clave. No se pierde al salir del chat. Nunca sale dos veces.
- Visita: proponer, escoger, ninguna sirve, cambiar, cancelar y «No vino». La tarjeta de la visita vive en el chat y abre su pantalla.
- «Mira esto cuando estés allá» son casillas solo en el teléfono.
- Compartir mi WhatsApp pide confirmar: no se puede deshacer. Después, abrir WhatsApp con esa persona.
- Cerrada o bloqueada: se lee, no se escribe, y dice por qué sin culpar.

## P4 · Guardar, comparar y «Avísame» (B)
`guardados`, `comparar`, `decirlo`, `sin-nada`, `avisame`, `busquedas`, `crear-libre`.
- El corazón responde al instante y se devuelve si falla. Uno guardado que ya no se ve sigue en la lista y lo dice.
- Comparar: marca dos. Sin decir cuál es mejor.
- «Dilo con tus palabras»: muestra lo que entendió como frase para corregir y dice qué no entendió. No busca hasta «Buscar así». Sin IA disponible funciona igual. Pide cuenta.
- Sin resultados: el más barato de esa zona y «Subir a …» solo si el servidor lo da; siempre «Avísame».
- Mis búsquedas: encender, apagar, editar y borrar. Hasta 5.

## P5 · Del anuncio al contrato (A)
`nc-lleno`, `l-contrato`, `l-arriendo`.
- «Arrendarle a Marta» abre el asistente de contrato de siempre con lo que trae `contrato-lleno` puesto (R22) y abre en lo primero que falta. Manda `conversacion_id`. Si ya había un borrador de otro contrato, pregunta cuál seguir; nunca lo borra solo.
- El contrato creado se ve en el chat de los dos. Quien busca lo lee completo antes de poder aceptar, escribe su cédula y marca la casilla. «Hay algo mal» vuelve al chat con el mensaje empezado.
- La cédula no se guarda en el teléfono. Si no coincide, el mismo mensaje de un código que no sirve.
- Al aceptar cambia a las pestañas de quien vive en arriendo y abre su Inicio nuevo.
- El anuncio y las demás conversaciones se ven cerrados sin recargar a mano.

## P6 · Reportar, avisos y accesos (B)
`reportar`, `borrar`.
- Reportar y bloquear desde el anuncio y desde el chat. «La otra persona no sabrá que fuiste tú» solo donde es cierto. Lista de personas bloqueadas, para quitar el bloqueo, en Mis datos o «Quién ve lo tuyo».
- Todas las alertas nuevas llevan a su lugar, y el grupo `MENSAJES` sale en los avisos.
- **Inicio de quien arrienda:** en la cola de siempre, quien espera respuesta, visita de hoy, «¿sigue libre?» y anuncio en revisión. Sin una tarjeta ni una sección nueva.
- **Inicio de quien vive en arriendo:** visita de hoy y contrato por aceptar. Cuando avisa que se va, «Buscar otro lugar».
- Las acciones nuevas en «Busca o pregunta algo», con las palabras de la gente: «publicar», «letrero», «se me desocupa», «busco apartamento» y «cita».
- Mis datos y la baja dicen lo que se borra del portal.

## P7 · Cierre (principal)
1. **Contra el servidor real**, con dos cuentas, de punta a punta: publicar → buscar sin cuenta → crear cuenta al preguntar → visita → contrato → aceptar. Y además: anuncio por confirmar, reportes que ocultan, búsqueda que avisa, bloqueo, servidor lento y respuesta perdida en cada envío.
2. **Con el servidor de `main`**, que no tiene portal: la app se comporta igual que hoy.
3. **Cada pantalla en el visor** a 360 de ancho con letra normal y 1,6, y comparada con su captura. Lista de diferencias y por qué.
4. Cuántas peticiones hace cada pantalla al abrir: máximo cuatro, ninguna repetida.
5. Revisión cruzada: datos de R35 que se escapan, rutas sin sesión mal protegidas, mensajes dobles y vueltas atrás que pierden lo escrito.
6. Inventario: todo lo que se podía hacer se puede seguir haciendo (`EA2-inventario.md` más lo nuevo, en `EA3-inventario.md`).
7. Reporte en `docs/reportes/EA3.md`.

## Fuera de este encargo
| Qué | Dónde se retoma |
|---|---|
| Opiniones, historial que se comparte, gastos, alguien que te ayude, tipo de documento, pago en línea | EA4, con el servidor BK4 |
| Inicio de quien vive ahí en una sola petición (`/inicio`) | EA4: el servidor lo trae en BK4 |
| Avisos que llegan al celular | APK: en Expo Go no se pueden probar |
| Mapa | No va por ahora |
