# EA1-C — El diseño aprobado, en la app (C2 a C9)

Rama `feat/ea1-etapas-1-3`, desde `6e69ea2`. Un commit y una etiqueta por fase. Sin push ni merge.
**Las ocho fases están hechas y no falta ninguna función.** Pasan las 4281 pruebas, `tsc`, `lint` y el export de Android.
`expo-doctor` queda en 19 de 20: hay 12 paquetes con versión más nueva, igual que al cerrar EA1. No se agregó ni se actualizó ninguna dependencia.
**Falta probarla en un teléfono y contra el servidor de verdad:** todo se probó con un servidor de mentira y se miró en un navegador.

## 1. Por fase

| Fase | Commit | Etiqueta | Pantallas | Rutas nuevas |
|---|---|---|---|---|
| C2 Figuras y piezas | `6ec8304` | `ea1c-c2` | Barra, botones, escena, puertas, caras, fachada, respuesta puesta | — |
| C3 Inicio y buscar | `f32189f` | `ea1c-c3` | Inicio de los dos roles, «Busca o pregunta algo» | `/que-hacer`, `/que-hacer/[momento]`, `/de-quien`, `/pendientes`, `/mi-que-hacer` |
| C4 Inmuebles | `47c3cef` | `ea1c-c4` | Inmuebles, el inmueble, la unidad, agregar y editar | `/inmueble/[id]/unidad/[unidadId]/lugar` |
| C5 Pagos y el mes | `c0607b7` | `ea1c-c5` | Pagos, un mes, anotar, cómo pagar, enviar comprobante, Mis pagos | `/contrato/[id]/mes/[periodo]`, `/mi-contrato/[id]/mes/[periodo]` |
| C6 Contratos | `8489670` | `ea1c-c6` | Contratos, el contrato, corregir, el que ya existe | `/contratos-terminados`, `/contrato/ya-vive`, `/contrato/[id]/{papeles,cambiar,como-termina}` |
| C7 Arreglos, Cuenta y lo demás | `ffc8ede` | `ea1c-c7` | Arreglos, servicios, Cuenta, revisar un pago, avisos | `/quien-ve` |
| C8 Que cualquiera la use | `7383cc2` | `ea1c-c8` | Todas: letra grande, toques, contraste, no perder lo escrito | — |
| C9 Cierre | el de la etiqueta | `ea1c-c9` | Inventario, seis caminos, limpieza, reglas | — |

## 2. Funciones que cambiaron de lugar

El detalle, código por código y ruta por ruta, está en `EA1C-inventario.md`: los 135 códigos de RV6 y las rutas de EA1. **No falta ninguna** y ningún archivo de ruta se borró.

| Función | Antes | Ahora |
|---|---|---|
| Recaudo del mes y total que te deben | Inicio y Pagos | Pagos → Lo que has recibido |
| Pagos que no aprobaste | Pagos | Pagos → Lo que has recibido |
| Asistente | Botón propio | Inicio → Busca o pregunta algo |
| Todo al día y Cierre del mes | Dos pantallas | Una por mes; los avisos y enlaces viejos llegan ahí |
| Fotos, datos, servicios e historia del lugar | La unidad | Unidad → El lugar |
| Paz y salvo, hoja para la empresa y código para entrar | El contrato | Contrato → Papeles |
| Cambiar o terminar | Una hoja | Páginas propias |
| Corregir el contrato y corregir a la persona | Dos pantallas | Una |
| Contratos terminados | Dentro de la lista | Contratos → Ver los terminados |
| Enlaces que enviaste y Tus datos | Pagos y Cuenta | Cuenta → Quién ve lo tuyo |
| Permiso del lector con IA | Cuenta | Cuenta → Mis datos, y al subir un comprobante |

## 3. Salida de los comandos

```
> npm run lint
> expo lint
(sin errores ni avisos, código 0)

> npx tsc --noEmit
(sin salida, código 0)

> npm test
A worker process has failed to exit gracefully and has been force exited. (…)
Test Suites: 205 passed, 205 total
Tests:       4281 passed, 4281 total
Snapshots:   0 total
Time:        219.12 s

> npx expo-doctor
19/20 checks passed. 1 checks failed.
✖ Check that packages match versions required by installed Expo SDK
  Menores: expo 58.0.26 → ~58.1.5, expo-router 58.0.32 → ~58.1.2, react-native-screens 4.30.1 → ~4.31.0
  Parches: expo-file-system, expo-image, expo-linking, expo-secure-store, expo-sharing,
           expo-splash-screen, expo-status-bar, react-native 0.88.1 → 0.88.2, jest-expo
12 packages out of date.   (código 1)

> npx expo export --platform android --output-dir dist-ea1c
_expo/static/js/android/entry-422f2c11b121d84abf329fc66cf9ddca.hbc (6.5MB)
Exported: dist-ea1c        (código 0; la carpeta se borró)
```

| | Línea base (`6e69ea2`) | Ahora |
|---|---|---|
| Lint y `tsc` | 0 y 0 | 0 y 0 |
| Suites | 196 | 205 |
| Pruebas | 4088, con 19 en rojo por tiempo agotado | 4281, todas pasan |

Las 19 eran de `ea1PagosArrendador`, con el equipo ocupado: solas pasaban 21 de 21, y ese commit ya había dado 4088 de 4088.
El aviso «A worker process has failed to exit gracefully» ya salía en corridas anteriores. No hace fallar nada y no se investigó.

## 4. Pruebas que cambiaron

La lista por archivo, con su motivo, está en `EA1C-progreso.md`. En resumen:

| Motivo | Cuáles |
|---|---|
| La función se prueba donde quedó | Las de Inicio, unidad, contrato, mes, cierre, Cuenta y asistente |
| El dato sale puesto y se toca «Cambiar» | Anotar y reportar un pago, crear inmueble y unidad, el arriendo que ya existe |
| Aspecto nuevo de una pieza | `piezas`, `barraInferior`, `letraGrande`, `PortadaInmueble`, `piezasContrato` |
| Menos peticiones | `ea1cCaida` |
| Solo la navegación simulada | `acceso`, `accesoRediseno`, `activacion`, `recuperacion` |
| Quitadas, porque el texto o el cálculo ya no existe | Las de `plazoDePago`, `textoFechaLimite`, `diaMesCorto` y `FRASE_ESTADO` |

Nuevas: `piezasEa1c`, `momento`, `buscar`, `ea1cBuscar`, `ea1cMes`, `nombreDeArreglo`, `ea1cQuienVe`, `escrito`, `contraste` y `ea1cCaminos`.

**Criterios de aceptación y qué los comprueba**

| Criterio | Comprobación |
|---|---|
| Buscar sin internet y con la IA apagada | `ea1cBuscar`, `buscar` |
| Un doble toque no crea dos pagos | `ea1PagosArrendador`, `ea1cCaminos`, `reportar` |
| Enlaces viejos a `al-dia` y `cierre` | `ea1cMes`, `ea1cCaminos` (los dos roles) |
| Letra 1,6 a 360 dp y toques de 48 dp | 294 vistas de 133 rutas medidas en el navegador al cerrar C8 |
| Contraste de 4,5 a 1 | `contraste` y la misma medición |
| Seis caminos de punta a punta | `ea1cCaminos` |

## 5. Peticiones y peso

| Al abrir | Antes | Ahora |
|---|---|---|
| Inicio de quien arrienda | 5 | 4 |
| Inmuebles | 5 | 5 |
| Pagos | 4 | 4 |
| Contratos | 4 | 4 |
| Cuenta de quien arrienda | 3 | 2 |
| Inicio de quien vive ahí | 9 | 8 |
| Mis pagos | 6 | 5 |
| Arreglos de quien vive ahí | 3 | 3 |
| Cuenta de quien vive ahí | 3 | 2 |

`assets/v6`: de 695.202 a **1.543.614 bytes** (tope: 1,8 MB).

## 6. Decisiones, límites y dudas

**Lo que decidí** (todas, en `EA1C-progreso.md`). Las que más se notan:
- Quien vive ahí busca en `/mi-que-hacer`: los dos roles no pueden compartir la misma ruta.
- «Te pagó» queda sin responder al anotar un pago: nadie ha dicho cómo fue, y no se supone.
- El saldo vencido no se dice en la lista de Contratos; está en Pagos, en la unidad y en Terminados.
- Al crear un inmueble o una vivienda siguen a la vista la matrícula, el área, las habitaciones, los baños y las personas: el servidor los exige.
- «Volver» y el atrás del teléfono preguntan antes de perder lo escrito. Una opción escogida sin escribir nada no cuenta.
- Con letra grande, los botones dobles se apilan. En un recibo con letra 1,6 la cifra se achica un 8 % para no partirse.

**Lo que no se pudo, porque el servidor no da el dato:**
- El título de un arreglo: el nombre sale de las palabras que usaron.
- «Dinos si quedó bien» en un arreglo.
- Quién falta por dar su parte, en la lista de recibos que se reparten, sin pedir más cosas.
- El nombre de quien paga cada servicio: se guarda por unidad y no por persona.
- «Está bien» en el mes que corre: solo se acepta en meses terminados.

**Lo que no se probó:** un teléfono, TalkBack, el servidor real, ni una cuenta con muchos inmuebles y fotos de verdad.
Las pantallas `aviso`, `fotos` y `leer` de quien vive ahí se probaron con pruebas, pero no se miraron en el visor.

**Duda para Jesús:** en «¿Qué vas a agregar?» no hay una opción para quien tiene un solo apartamento. ¿Se agrega?

## 7. Recorrido en el teléfono

(G) = repetirlo con la letra del teléfono al máximo.

**Quien arrienda**
1. Abrir la app con el servidor dormido: un solo aviso de conexión, y luego Inicio con una cosa grande y las puertas. (G)
2. Con un pago por revisar: Inicio → Revisar → Ver los datos del pago → Aprobar. Vuelve a Inicio y ya no está.
3. Pagos → Anotar un pago → una persona. Ver las respuestas puestas, cambiar la fecha y tocar dos veces rápido el botón: queda uno. (G)
4. Pagos → una persona → un mes: arriendo, servicios y resumen en la misma pantalla. (G)
5. Abrir el recibo de un pago → Enviar por enlace, y abrirlo en otro teléfono. Luego Pagos → Lo que has recibido: recaudo, por cobrar, lista y gráfica, y los que no aprobaste.
6. Inicio → Busca o pregunta algo → escribir «aumento» → escoger a quién → llega a subir el arriendo. Repetir en modo avión: también lo encuentra.
7. Inmuebles → una unidad: Pagos, Contrato, Arreglos y El lugar. En El lugar, cambiar una foto y ver los servicios. (G)
8. Agregar una unidad con lo mínimo; después completarla en El lugar → Datos.
9. Contratos → uno → Papeles, y Cambiar o terminar. Entrar a «¿Cómo termina?» y devolverse sin confirmar.
10. Contratos → Nuevo contrato → ya vive alguien. Llenar la mitad, salir y volver: sigue ahí.
11. En Editar un inmueble, escribir algo y usar el atrás del teléfono: pregunta antes de salir.
12. Cuenta → Quién ve lo tuyo: enlaces, tus datos y el asistente.
13. Tocar un aviso viejo de cierre o de servicios: abre ese mes.

**Quien vive ahí**
1. Inicio: el mes que manda con su botón Pagar, y las puertas Servicios, Contrato e Historia. (G)
2. Pagar → transferencia → subir el comprobante: mes, fecha y valor salen puestos. Cambiar el valor y enviar.
3. Pagar → efectivo. Con la otra cuenta, contestar que no lo recibió; volver, ver las dos versiones y aclararlo.
4. Mis pagos → un mes pagado → su recibo → Comprobar que es auténtico.
5. Si hay un recibo que se reparte: la tira de Inicio lleva a tu parte.
6. Arreglos → contar un daño con foto y con video. (G)
7. Contrato → Leer o enviar, Fotos de entrega, Paz y salvo y Me quiero ir (devolverse sin confirmar).
8. Cuenta → Mis datos: prender y apagar el lector de comprobantes.
9. Inicio → Busca o pregunta algo → «paz y salvo», también en modo avión.

**En los dos:** con TalkBack, recorrer Inicio y un mes; con «quitar animaciones» prendido, abrir y cerrar pantallas y fotos.
