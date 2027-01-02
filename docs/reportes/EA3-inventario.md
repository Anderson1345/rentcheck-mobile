# EA3 — Inventario: dónde quedó cada función

Parte de `EA2-inventario.md` y `EA1C-inventario.md`. Comprobado comparando las pantallas de `app/` con las de `01c10be`: **ninguna
ruta se borró y ninguna función falta**; solo hay nuevas. Todo lo de las secciones 2 a 5 existe solo con `portal.activo`.

**Sin portal** (el servidor publicado hoy) la app queda igual: `pruebas-servidor/sin-portal/` abre todas las pantallas y comprueba que
ninguna nombra ni pide nada del portal.

**Atajo:** Inicio → «Busca o pregunta algo» encuentra también lo nuevo, sin internet: «publicar», «letrero», «se me desocupa»,
«cita», «busco apartamento», «avísame», «bloquear».

## 1. Lo que ya existía y cambió de contenido

Lo que no está en esta tabla sigue igual que en `EA2-inventario.md`.

| Función | Qué cambió con el portal | Sin portal |
|---|---|---|
| Bienvenida | Se suma «Busco arriendo» | Igual |
| Crear cuenta de quien vive en arriendo | Si venía de preguntar, guardar, «Avísame» o reportar, lo dice, pide el celular (opcional) y sigue donde iba | Igual |
| Pestañas de quien vive en arriendo | Se suma Buscar. Sin contrato ni «Mi arriendo» son Buscar, Guardados, Mensajes y Cuenta, y cambian solas | Las cuatro de siempre |
| Cuenta de quien busca | «Mis búsquedas»; con contrato, al final, en texto subrayado | Igual |
| Unidad libre | El botón negro es «Publicar anuncio» o «Ver mi anuncio»; «Ya tengo a quién arrendarle» y «Ya le arriendo a alguien» siguen ahí | Igual |
| El lugar (unidad ocupada con fecha de salida) | «Publicar anuncio», al final | Igual |
| Inmuebles | «Ver mis anuncios», al final, solo si hay alguno | Igual |
| Fotos de la ficha | Escoger las que no salen en el anuncio; cada foto sube con su miniatura | Sube sola |
| Datos del inmueble y de la ficha | Localidad y ascensor | No salen |
| Mi perfil (quien arrienda) | Matrícula de arrendador | No sale |
| Inicio de quien arrienda y «Lo que te toca» | En la misma cola: visita de hoy, quién espera respuesta, «¿sigue libre?» y anuncio en revisión | Igual |
| Inicio de quien vive en arriendo | En la misma cola: visita de hoy y contrato por aceptar. «Buscar otro lugar» si avisó que se va | Igual |
| Inicio de un arriendo que no ha empezado | Se suma «Lo que sigue» | Igual |
| Nuevo contrato | Abre casi lleno desde una conversación; pide confirmar que es la misma persona | Igual |
| Contrato creado | Si salió de una conversación, vuelve a ella en lugar de mandar el código. El código sigue en el contrato | Igual |
| Quién ve lo tuyo / Mis datos | «Personas bloqueadas», al final. Lo que se borra al cerrar la cuenta incluye lo del portal | Igual |
| Avisos | Grupo «Mensajes» | No sale |
| Cobro de un arreglo | Si se perdonó lo que faltaba, lo dice | No pasa |

## 2. Lo nuevo de quien arrienda

| Función | Dónde se entra | Ruta |
|---|---|---|
| Lo que falta para publicar | Unidad libre → Publicar anuncio; El lugar; la búsqueda | `/inmueble/[id]/unidad/[unidadId]/publicar` |
| Así lo verán, título y descripción | Después de lo que falta, o de una vez | `…/vista-previa` |
| Ya está publicado | Al publicar | `/mi-anuncio/[id]/publicado` |
| Mi anuncio: sigue libre, pausar, volver a mostrarlo, contar tu versión, publicar otra vez | La unidad; Inicio; el aviso | `/mi-anuncio/[id]` |
| Cambiar el título y la descripción | Mi anuncio | `/mi-anuncio/[id]/textos` |
| Compartirlo, con el mensaje editable | Mi anuncio; al publicar | `/mi-anuncio/[id]/compartir` |
| Letrero con y sin precio | Mi anuncio → Compartir | `/mi-anuncio/[id]/letrero` |
| Quitarlo | Mi anuncio, al final | `/mi-anuncio/[id]/quitar` |
| Todos mis anuncios | Inmuebles, al final; la búsqueda | `/mis-anuncios` |
| Quién preguntó | Mi anuncio → Responderles; Inicio; la búsqueda | `/interesados` |
| El chat | Quién preguntó; Inicio; el aviso | `/interesado/[id]` |
| Proponer o cambiar una visita | El chat; la visita | `/interesado/[id]/proponer` |
| La visita, cancelarla y «No vino» | El chat; Inicio | `/interesado/[id]/visita` |
| Arrendarle a esa persona | El chat; después de la visita | `/interesado/[id]/contrato` |
| Personas bloqueadas | Quién ve lo tuyo; la búsqueda | `/bloqueados` |

## 3. Lo que se puede sin cuenta

| Función | Dónde se entra | Ruta |
|---|---|---|
| Buscar, ordenar y los filtros | Bienvenida → Busco arriendo | `/buscar`, `/filtros` |
| Un anuncio, sus fotos y su historia | La lista; un enlace | `/anuncio/[codigo]`, `…/{fotos,historia}` |
| Comparar dos | Guardados; un enlace | `/comparar` |
| Empezar a preguntar, a reportar, «Avísame» y «Dilo con tus palabras» | El anuncio; Buscar | `/anuncio/[codigo]/{preguntar,reportar}`, `/avisame`, `/decirlo` |

## 4. Lo nuevo de quien busca (pide la cuenta al enviar y sigue donde iba)

| Función | Dónde se entra | Ruta |
|---|---|---|
| Buscar | Pestaña | `/buscar-arriendo` |
| Guardar y quitar | El corazón, en la lista y en el anuncio | — |
| Guardados y marcar dos para comparar | Pestaña; con contrato, arriba en Buscar | `/guardados` |
| «Avísame» y Mis búsquedas: encender, apagar, cambiar y borrar | Buscar; Cuenta; el aviso | `/avisame`, `/mis-busquedas` |
| Mensajes y el chat | Pestaña; con contrato, arriba en Buscar; el aviso | `/mensajes`, `/charla/[id]` |
| Compartir mi WhatsApp y escribirle a quien lo compartió | El chat | — |
| Escoger horario, ninguno sirve, cómo llegar, agendar, casillas y cancelar | El chat; Inicio | `/charla/[id]/visita` |
| Leer el contrato, aceptarlo o decir que hay algo mal | El chat; Inicio; el aviso | `/charla/[id]/contrato` |
| Reportar un anuncio y bloquear | El anuncio; el chat → «···» | `/anuncio/[codigo]/reportar` |
| Personas bloqueadas | Mis datos; la búsqueda | `/mis-bloqueados` |

## 5. Lo que es igual para los dos
Cerrar la conversación, bloquear y quitar el bloqueo están en el chat → «···». El chat es una sola pieza.

## 6. Límites
- Ninguna sección nueva pasa de cuatro puertas. En la cuenta de quien busca hay cinco en dos grupos (2 y 3), como en la captura `l-cuenta`.
- Las cifras de plata del portal salen al buscar, en un anuncio, al comparar y en el contrato.
