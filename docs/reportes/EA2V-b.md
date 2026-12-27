# EA2-V · Agente B: personas, lugares y papeles

> En curso. Se escribe según avanza; lo que no esté aquí no está comprobado.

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
| Mala red | Ver la sección 6 | EN CURSO | |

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
| «hoy» en minúscula al empezar la línea de un arreglo | — | 67f536a | ea2vArreglos |

## 3. Del servidor (no se tocó)
