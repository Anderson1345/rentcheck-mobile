# EA2-V · Agente B: personas, lugares y papeles

> Lo que no esté aquí no está comprobado. Lo que quedó sin hacer está en la sección 10.

## 1. Recorridos
Todos son pruebas de `pruebas-servidor/personas/`, contra el servidor local y con dos cuentas.

| Recorrido | Qué se probó | Resultado | Qué se corrigió |
|---|---|---|---|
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
| Volumen | 30 contratos, 36 meses, 300 avisos y 60 arreglos | Bien | Listas por partes (58ef2d2) |
| Mala red | Sección 4 | Bien | Fotos de la entrega (81b6cf8) |

## 2. Errores de la app corregidos
La prueba normal está en `src/__tests__/`.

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
| El Inicio pedía responder una entrega ya respondida | El servidor cuenta las versiones viejas (sección 3) | ace08e6 | ea2vInicios |
| Decía que sigue dañado con mala señal, repetía y leía «Todavía no han dicho que el arreglo quedó listo» | El primero sí había llegado | e128484 | ea2vArreglos |
| «Estás al día» en Avisos con avisos sin leer | Los sin leer estaban en la página siguiente | 16ba7b9, a9283d7 | ea2vAvisos |
| Los contratos por decidir salían dos veces en el Inicio | Se comparaban solo los cinco que nombra el Panel | a9283d7 | ea2vInicios |
| Una unidad mostraba el pago o el arreglo que ya se respondió | Lo guardado en memoria mandaba sobre el Panel | 3621f5a | unidadesPantallas |
| «Apto 201 pide terminar» | Un lugar no pide nada: ahora dice qué pasa y dónde | 58ef2d2 | ea2vInicios |
| Creaba la cuenta con mala señal y después no podía entrar ni crearla | El correo o el código ya estaban usados por ese mismo intento | e47772a | ea2vCuenta |
| Cerraba la cuenta con mala señal y la app decía que no | La sesión ya no servía | e47772a | ea2vCuenta |
| Quien entró sin código no podía cambiar su nombre | La app le exigía un celular | e47772a | ea2vCuenta |
| Un inmueble o una unidad quedaban dos veces | El servidor no reconoce el repetido (sección 3); la app ahora busca antes de repetir | 6a1d99e, a5d251a | ea2vLugares |
| Borrar otra vez lo ya borrado decía que no existe | Respuesta perdida | 6a1d99e | ea2vLugares |
| Un avalúo de más de $21 millones se leía como error | El campo usaba el tope de los arriendos | 6a1d99e | ea2vLugares |
| Le pedían terminar antes y el Inicio no lo decía | Faltaba ese pendiente | 20e2b96 | ea2vPapeles |
| Una carta retirada desde otro celular dejaba la hoja abierta con un error | No se miraba el código | 20e2b96 | ea2vPapeles |
| Con letra grande, una opción larga se partía | Ancho igual para todas | 45c252c | letraGrande |
| Cinco cosas distintas salían como «Ocurrió un error inesperado» | Códigos sin texto | d4f6040 | erroresEa2 |
| Subía una foto de la entrega con mala señal, tocaba «Reintentar» y quedaba dos veces; esas fotos no se pueden quitar después de enviarla | El servidor no reconoce la repetida (sección 3); la app ahora mira si ya quedó | 81b6cf8 | ea2vFotos |
| «hoy» en minúscula al empezar la línea de un arreglo | — | 67f536a | ea2vArreglos |

## 3. Del servidor (no se tocó)
Las cuatro primeras se comprobaron con la petición y la respuesta de verdad.

| Petición | Qué respondió | Qué se esperaba | Cómo queda en la app |
|---|---|---|---|
| `POST /inmuebles` dos veces, igual y con la misma `Idempotency-Key` | 201 y 201, con dos ids | El mismo inmueble | La app busca antes de repetir (6a1d99e) |
| `POST /inmuebles/:id/unidades`, igual | Dos unidades «Apto 9» | La misma | Igual (6a1d99e) |
| `POST /contratos/:id/fotos-inventario`, igual | Dos fotos | La misma | La app mira si quedó (81b6cf8). Si dos celulares suben a la vez a la misma zona, puede confundirlas |
| `GET /inquilino/contratos`, con la versión 1 sin responder y la 2 `ACEPTADA` | `entregas_por_responder: { cantidad: 1 }`, con la versión 1 | 0: solo se puede responder la última | La app pide las versiones y quita la vieja (ace08e6), con una petición más |
| `POST /pagos/:id/anular` con motivo `OTRO` y sin mensaje | 400 `MENSAJE_REQUERIDO`, el mismo código que al no aprobar un pago | Bien, pero el código sirve para varias cosas | El texto de la app habla de «el rechazo» (sección 9) |
| `POST /contratos/:id/entrega/ENTREGA/enviar` con llaves o contadores y sin fotos | Lo acepta: `ENTREGA_VACIA` solo sale sin nada (visto en el código, no enviado) | — | La app exige una foto. No es un error: son dos reglas distintas |

## 4. Mala red
Cada envío se hizo sin servidor, perdiendo la respuesta después de guardar, y lento con dos toques. La app lo dice, conserva lo
escrito y queda uno solo.
- `red` (11): inmueble, unidad, ficha, corrección, prórroga, aumento, no seguir, pedir terminar, nota de un arreglo, carta, agregar un contrato. También las 9 pestañas, el expediente y cerrar la cuenta.
- `red-papeles` (19): contrato nuevo, arriendo que ya existe, no seguir de quien arrienda, aceptar que termine, pedir un arreglo con foto, visita, cómo quedó, sigue dañado, arreglo propio, enviar la entrega, aceptarla con nota, devolución, retirar una carta, enlace privado, empezar «Mi arriendo», pago con foto, daño, tomar la invitación, decir que sí.
- `red-fotos` (6, sin el caso lento): entrega, ficha, portada, cómo recibió el lugar, daño, la suya al responder. Y la invitación con la respuesta perdida: su dirección no se puede recuperar, y la app dice que se anule y se cree otra.
- `cuenta-red`: entrar, crear y cerrar la cuenta.

La espera de estas pruebas era de verdad: los 8 segundos de cada envío lento. En los envíos solo se mira el primer segundo, así
que uno por archivo espera los 8 y los demás 1,5. `red` pasó de 307 s a unos 140 s (medido por partes, no entero después del último recorte). Lo que queda son los 4,2 s de cada
pestaña y los 12 s sin señal, que sí se miran, y los 6 s de `cuenta-datos` al salir de los otros celulares.

## 5. Peticiones por pantalla
Llegando desde el Inicio, sin contar la versión de la política ni el perfil (`mapa` y `volumen`). De 105 rutas, ninguna pasa de 4 ni repite.

| Pantalla | Antes | Después |
|---|---|---|
| Una unidad con contrato, sin pagos ni arreglos por ver | 6 (41045b3) | 4 |
| Inicio de quien arrienda, con unidades | Una más: pedía los inmuebles (03a9047) | Sin medir aparte |
| Un inmueble | Sin medir | 4 |
| Avisos de quien arrienda, con 300 | Sin medir | 4: trae más páginas hasta tener varios sin leer |
| Contrato nuevo | Sin medir | 4 |
| Contratos | Sin medir | 2 |
| Historia de un contrato o de un lugar | Sin medir | 3 |

Abriendo la app desde cero, contando todo: el Inicio de quien arrienda pide 4 y el de quien vive ahí, 11 (7 son del contrato
y 1 de sus anotaciones). Se puede bajar solo si el servidor junta el panel, la cuenta y el detalle.

## 6. Volumen
30 contratos con 36 meses, 300 avisos por persona, 60 arreglos y 35 pagos propios. Todo se armó en menos de 110 ms por
pantalla en la última corrida (en este computador, no en un teléfono).
- Las listas largas entran de a doce (58ef2d2). En Avisos se ven 20 y sigue «Cargar más».
- Se vio completa en el navegador: nada cortado ni listas vacías de más.
- El Inicio dice «Marta anotó 34 pagos tuyos». Esa lista con 34 no se miró; con 7, sí.

## 7. Códigos
Los de la lista pendiente se provocaron, casi todos en `errores-datos`. En su pantalla: `DOCUMENTOS_SIN_GENERAR`,
`YA_TIENE_CONTRATO` (vuelve al paso del lugar), `NO_ENCONTRADO`, `DEMASIADOS_EXPEDIENTES`, `DEMASIADOS_PAGOS` y `DEMASIADOS_DANOS`.
Los demás, con la función de `src/api`, comprobando el texto.

No se pudieron provocar:

| Código | Por qué |
|---|---|
| `CORREO_NO_VERIFICADO` | Solo sale con un proveedor de correo activo; aquí está apagado, como en producción |
| `CODIGO_INVALIDO` | Con el correo apagado, verificar y restablecer responden antes `CORREO_NO_DISPONIBLE` |

`SIN_AVALUO`, `UNIDAD_OCUPADA`, `FECHAS_CHOCAN`, `FECHAS_CONTRADICTORIAS` y `SUPERA_TOPE` no son errores: son avisos dentro del
borrador de contrato del asistente. Traen su `mensaje` en español y la app lo muestra (`BorradorContratoChat`). Se vio en el código:
aquí el asistente está apagado.

## 8. En el navegador
Todas las rutas de personas y papeles a 360, con letra 1 y 1,6: con datos, con volumen, sin sesión y con cuentas vacías. De las
vacías se miraron las imágenes con letra 1; con 1,6, solo el control de textos cortados. Los
botones se tocan en las pruebas, no uno por uno en el navegador. Quedan a la vista:
- Con letra 1,6 el navegador corta «Inmuebles» y «Contratos» en la barra y el código «RC-…» en «El contrato está listo». En el teléfono esos textos se encogen (`adjustsFontSizeToFit`), que el navegador no hace.
- «Mis contratos» sin ninguno dice «Agregar otro con código». Se entiende; no se cambió.

## 9. Cambios que hacen falta en archivos compartidos
- `src/api/errores.ts`, `MENSAJE_REQUERIDO`: de «Escribe un mensaje que explique el rechazo.» a «Escribe un mensaje que explique por qué.», porque también sale al anular. La app ya pide el mensaje antes de enviar.

## 10. Lo que solo se ve en un teléfono, y lo que falta
- En un teléfono: la barra y el código con letra 1,6 (arriba); cámara, galería y permisos; compartir por WhatsApp; el calendario; el teclado encima de los campos; avisos al celular; y las listas largas al deslizar.
- Sin hacer: las fotos con el servidor lento, y la lista de pagos anotados con 34 en el navegador.
