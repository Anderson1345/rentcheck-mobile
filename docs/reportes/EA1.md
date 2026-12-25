# EA1 — App de las etapas 1 a 3

Rama `feat/ea1-etapas-1-3`, desde `main` (152208d). Un commit y una etiqueta por fase. Sin push ni merge. El detalle de cada fase está en `EA1-progreso.md`.

## 1. Resumen
Las 13 fases (A0 a A12) están hechas: lo que el servidor hace en las etapas 1 a 3 se puede usar desde la app, salvo lo que se lista en el punto 7.
Pasan 190 suites y 3766 pruebas (la línea base era 174 y 3485); `tsc`, `lint` y el export de Android también pasan.
`expo-doctor` queda en 19 de 20: Expo publicó versiones nuevas de 12 paquetes y no se actualizaron. No se agregó ninguna dependencia.
**Falta probarla en un teléfono y contra el servidor nuevo de verdad:** todo se probó con un servidor de mentira que usa los tipos de `openapi.json`.
Ninguna función del inventario de RV6 se perdió. El texto de la política de datos sigue siendo un borrador.

## 2. Por fase
`{a,b}` son rutas distintas con el mismo comienzo. «Los dos» = `/contrato/[id]/…` y `/mi-contrato/[id]/…`.

| Fase | Commit | Pantallas y rutas |
|---|---|---|
| A0 Base | `9b331d5` | Tipos, 14 alertas, códigos de error, `useEnvio`, piezas nuevas en la galería |
| A1 Pagos de quien arrienda | `6667a41` | Nuevas `/me-pago`, `/pago/[id]/anular`. Cambian `/pago/[id]`, el recibo, Pagos y `/pagos-no-aprobados` |
| A2 Pagos de quien vive ahí | `6f5bc65` | Cambian `/como-pagar`, `/reportar-pago`, `/enviado/[id]`, Inicio, Mis pagos y el recibo |
| A3 Arriendo que ya existe | `734ca71` | `/contrato/existente`, saldo de antes (los dos: `saldo`), `/mi-contrato/[id]/abonar` |
| A4 Enlaces privados | `53831e7` | `/enlaces` y la hoja «Enviar por enlace» del recibo |
| A5 Cuenta y datos | `78d4c93` | `/registro-inquilino`, `/tus-datos`, `/mis-datos`, puerta de la política, bienvenida |
| A6 Ficha del lugar | `76d5f28` | `/inmueble/[id]/unidad/[unidadId]/{ficha,fotos,foto}` y la entrega desde la ficha |
| A7 Ingresos y avisos | `266e988` | 12 meses en Ingresos; `/avisos-celular`, `/mis-avisos` |
| A8 Todo al día | `22dbea9` | Los dos: `{al-dia,servicio,subir-recibo,pago-recibo,anular-recibo}`; `/inmueble/[id]/unidad/[unidadId]/{servicios,quien-paga}` |
| A9 Recibo que se reparte | `fa3c4d3` | `/inmueble/[id]/{compartidos,compartido,regla,repartir}`, `/recibo-compartido/[id]` y `/{repartir,parte,reclamo,pago,anular}`, `/mi-contrato/[id]/{partes,parte,reclamar}` |
| A10 Historia y cierre | `7249362` | Los dos: `{historia,cierre}` |
| A11 Por decidir y paz y salvo | `ebf1b29` | `/por-decidir`, `/contrato/[id]/{decidir,paz-completo,hoja-empresa}` |
| A12 Pulido | `6b06cdc` | «Hoy te toca», cuatro caminos de punta a punta, 46 pantallas revisadas en una tabla, documentos |

## 3. Inventario
**Lo que ya existía.** Las funciones de `RV6-inventario.md` siguen donde ese documento dice. Se comprobó de tres formas: las pruebas que ya existían pasan (los cambios están en el punto 6), ningún archivo de pantalla se borró, y se compararon con `main` las rutas, los títulos y los `testID`. Lo que cambió de lugar o de nombre:

| Cód. | Antes | Ahora |
|---|---|---|
| E-01, E-06 | «Soy inquilino» abría `/activar` | «Vivo en arriendo» → «Tengo un código» → `/activar` |
| A-65, A-86 | «Hacer un contrato nuevo» abría `/contrato/nuevo` | Pregunta si ya vive alguien ahí → «No, hacer un contrato nuevo» |
| A-53 | La unidad llevaba a «Pagos y recibos» | Lleva a «Todo al día», y «Pagos y recibos» está adentro. Con el servidor viejo, como antes |
| A-77 | Paz y salvo del arriendo | Igual, más la fila «Uno completo» |
| I-05, I-09 | Pagar con comprobante | Igual, más Efectivo |

**Lo nuevo:** el punto 2.

## 4. Salida de los comandos (cierre de A12)
```
> npx tsc --noEmit
(sin salida, código 0)

> npm run lint
> expo lint
(sin errores ni avisos, código 0)

> npx jest --maxWorkers=2
Test Suites: 190 passed, 190 total
Tests:       3766 passed, 3766 total
Snapshots:   0 total
Time:        279.349 s

> npx expo-doctor
19/20 checks passed. 1 checks failed.
✖ Check that packages match versions required by installed Expo SDK
  Menores: expo 58.0.26 → ~58.1.5, expo-router 58.0.32 → ~58.1.2, react-native-screens 4.30.1 → ~4.31.0
  Parches: expo-file-system, expo-image, expo-linking, expo-secure-store, expo-sharing,
           expo-splash-screen, expo-status-bar, react-native 0.88.1 → 0.88.2, jest-expo
12 packages out of date.

> npx expo export --platform android --output-dir <carpeta temporal>
Android Bundled 29357ms node_modules\expo-router\entry.js (2256 modules)
_expo/static/js/android/entry-….hbc (6.4MB)
(código 0; la carpeta se borró)
```
| Cierre | Suites | Pruebas | Nota |
|---|---|---|---|
| Línea base | 174 | 3485 | |
| A2 | 179 | 3566 | 1 en rojo que venía de A0, corregida y vuelta a correr |
| A5 | 182 | 3613 | |
| A9 | 186 | 3681 | |
| A12 | 190 | 3766 | |

**Una prueba inestable, corregida.** Al correr las pruebas de EA1 con letra grande fallaron 18 de `ea1Reparto`; las dos corridas siguientes pasaron. Se repitió el fallo cargando el PC: la primera prueba pasaba de 5 s y arrastraba a las demás. Se subió el límite de tiempo en los tres archivos de caminos largos, sin tocar lo que comprueban. Con la misma carga pasan 74 de 74.

## 5. Roturas a propósito (todas revertidas)
| Fase | Rotura | La detectan |
|---|---|---|
| A1 | Mandar siempre `confirmar_duplicado` | 3 pruebas de `ea1PagosArrendador` |
| A2 | `mesQueManda` sin «por confirmar» ni «no coinciden» | 2 de `ea1PagosInquilino` |
| A8 | Contar `SIN_RECIBO` como deuda | 3 de `ea1Servicios` |
| A9 | Dejar enviar con la cuenta anterior a la vista | 1 de `ea1Reparto` |
| A9 | Contar una parte en reclamo como dada | 2 de `ea1Reparto` |

## 6. Pruebas existentes modificadas
| Fase | Prueba | Antes | Después | Motivo |
|---|---|---|---|---|
| A0 | `alertas/presentacion` | 19 tipos | 33 | El servidor tiene 14 más |
| A0 | `unidadesPantallas` | «Escribe el canon base.» | «Escribe el arriendo.» | A0.6 |
| A0 | `api/errores` | Ejemplo de 404 con «Cannot GET /x» | «El pago no existe.» | «Cannot GET» ahora significa que el servidor no conoce la ruta |
| A0 | `galeriaV6` | 9 secciones | 13 | Piezas nuevas |
| A1 | `cuadernoArrendador` (2) | Mes sin acciones | Con «Ya me pagó» y «Ver el recibo» | La pantalla ganó esas acciones |
| A2 | `contratos/lectura` | 3 tipos de documento | 4, con «Contrato escrito» | `CONTRATO_APORTADO` |
| A3 | `contratosLectura` (2), `navegacionArrendador` (1) | Abría `/contrato/nuevo` directo | Toca además «No, hacer un contrato nuevo» | Se pregunta primero si ya vive alguien ahí |
| A5 | `accesoRediseno` (2), `pantallas` (1), `apkDemo` (1) | Textos de la bienvenida | Los de la captura 1, y «Tengo un código» | Dos formas de entrar |
| A12 | `inicio/cola` | — | Suma 3 pruebas; las que había quedan igual | Tareas nuevas |

Ninguna se borró, se saltó ni se debilitó.

## 7. Diferencias con las capturas y el encargo
**El servidor no da el dato, así que se quitó:**
- 143: la hora en que se entregó la plata y «no lo ha visto». 141: «Era de otra persona».
- 152: «Lo abrió hoy». 156: «Debe $3.300.000» en el botón.
- 164: cuánto te han dado y cuánto falta en pesos. Dice «Te dieron 1 de 2» y quién falta.
- 108: foto del lugar. 109: las ventanas de los meses; van cuántos a tiempo, tarde y sin pagar.
- 42: cuántos juegos de llaves. 170: guardar la respuesta de la empresa. 38: «Todo en un PDF».
- 22: los 12 meses juntos comparados con el año anterior. Cada mes sí se compara.
- 26: «Historia del lugar»: la historia es de cada contrato.

**Se decidió distinto:**
- «Cerrar mi cuenta» en vez de «Borrar»: el servidor conserva contratos, pagos y recibos.
- Efectivo sin la cita de la Ley 820: también hay contratos de local y de parqueadero.
- 152: sin «Ver cómo lo abre…»: abrirlo gastaría el enlace.
- 156, 160 y 163: sin lectura con IA de los recibos de servicios.
- 41: las fotos traídas de la ficha conservan el día en que se tomaron.
- 185: cada interruptor de avisos rige al tocarlo, sin «Guardar».
- 108: una sola lista por fecha límite, como la ordena el servidor, y no por mes de fin.
- No van «Proponerle un acuerdo» ni «Lo que has gastado».

**Sin comprobar:** que ningún texto se corte con letra grande. Las pruebas confirman que con letra 1,6 y 360 de ancho nada se cae ni pierde sus botones; cómo se ve hay que mirarlo en el teléfono (pasos con (G)).

## 8. Peticiones para el servidor
**Cambian lo que la persona puede hacer**
1. Recibir la aceptación de la política en `registro` de quien arrienda y en `completar-registro`. Hoy se manda después de entrar, en otra petición.
2. Dejar descargar el recibo de un pago anulado, marcado «Anulado». Hoy responde 409 `PAGO_NO_APROBADO`.
3. Aceptar `Idempotency-Key` al crear un enlace y al subir una foto de la ficha. Sin respuesta, hoy hay que mirar la lista antes de repetir.
4. Dónde guardar la respuesta de la empresa de servicios (170).
5. Recibir cuántos juegos de llaves se devolvieron en el paz y salvo (42).

**Datos que faltan en una respuesta**

6. Las alertas de una parte: el id de la factura, para abrir esa y no la lista.
7. El reparto: el total recibido (164).
8. El contrato de quien vive ahí: `cuentas_desde`.
9. La factura de servicio: si el archivo es foto o PDF, si ya confirmaron el pago y de qué inmueble es.
10. Los meses de quien arrienda: cuáles tienen un desacuerdo abierto. Hoy solo se ve al abrir el mes.
11. `por-decidir`: la foto del lugar y cómo se pagó cada mes (108, 109).
12. Los últimos 12 meses: el total comparable del año anterior.
13. Un pago anotado y un enlace: si la otra persona ya los vio.

**Para más adelante**

14. La historia por unidad, no solo por contrato (26).
15. Un solo PDF con todo lo del arriendo (38).

## 9. Decisiones y dudas
**Decisiones**
1. Con el servidor viejo, lo nuevo dice «Esto todavía no está disponible» o no aparece; lo de siempre sigue. El efectivo todavía pide foto ahí, y la app lo dice.
2. Un pago por confirmar o en desacuerdo nunca se ve como pagado y conforme, aunque el servidor lo cuente en el mes: se dicen las dos cosas.
3. Un recibo con foto y comprobante va en dos envíos. Si falla el segundo, el recibo ya quedó y solo se repite el comprobante.
4. «Tus datos» se comparte como JSON, tal como lo da el servidor.
5. En «Hoy te toca», con una sola cosa por responder se abre esa; con varias, Pagos. Un contrato por decidir no se repite en «terminan pronto».
6. La pantalla de avisos dice que todavía no llegan, porque esta versión no registra el celular. Al agregarlo se cambia `REGISTRA_EL_CELULAR` en `src/cuenta/avisos.ts`.

**Dudas para resolver**
1. **Política de datos:** el texto es un borrador y la app lo muestra así. Lo debe revisar una persona experta antes de publicar.
2. **Orden de publicación:** conviene publicar primero el servidor. La app aguanta el viejo, pero casi todo lo nuevo diría que no está disponible.
3. **Dependencias:** 12 paquetes de Expo tienen versión nueva, tres de ellas menores (`expo`, `expo-router` y `react-native-screens`). Conviene actualizarlas aparte y con su propia prueba.

## 10. Recorrido para el teléfono (unos 38 minutos)
Hace falta el servidor nuevo publicado, un inmueble con dos unidades arrendadas y dos celulares (o cerrar sesión entre roles). Los pasos con (G) se miran también con la letra del teléfono en grande.

**Quien arrienda (17 min)**
1. Entra. Si aparece la política, léela y acéptala. Mira «Hoy te toca». (G)
2. Contratos → Hacer un contrato nuevo → «Sí, ya le arriendo a alguien». Llena los tres pasos con saldo de antes. En el segundo, cierra la app y retómalo. Guarda el código. (G)
3. En ese contrato: «Saldo de antes» → anota un abono.
4. Pagos → «Ya me pagaron» → alguien → efectivo → Anotar. Abre el recibo. (G)
5. En el recibo: «Enviar por enlace», ábrelo en otro celular y responde. Mira «Enlaces que enviaste».
6. Una unidad → «Fotos»: sube tres de una vez. → «Datos y lo que incluye»: responde dos y guarda. (G)
7. La unidad → «Todo al día» → quién paga cada cosa → el agua «se reparte» en las dos unidades. (G)
8. El inmueble → «Recibos que se reparten» → la regla por personas → Repartir un recibo → mira la cuenta → Enviar. (G)
9. Ingresos → «12 meses»: arrastra el dedo por la gráfica. (G)

**Quien vive ahí (11 min)**
10. Bienvenida → «Vivo en arriendo» → «Tengo un código». Usa el del paso 2. (G)
11. En la cuenta del pago del paso 4: el inicio pregunta por ese pago. Toca «No fue así» y cuenta por qué. (G)
12. Pagar → Efectivo → «Ya se la entregué». Debe decir que falta que lo confirmen.
13. «Todo al día» → sube un recibo de luz ya pagado, sin comprobante.
14. Tu parte del agua: mira que las demás digan «Otra unidad», sin nombres. Toca «Algo no me cuadra» y envía. (G)
15. Historia del arriendo → filtra y descarga el PDF.
16. Cuenta → tus datos → descárgalos. No cierres la cuenta.

**Otra vez quien arrienda (10 min)**
17. «Hoy te toca» debe mostrar el desacuerdo, el reclamo y el servicio. Cada uno abre su pantalla. (G)
18. Desacuerdo: mira las dos versiones y anula el pago. El recibo debe decir «Anulado».
19. El efectivo del paso 12 → «Sí, los recibí».
20. Reclamo: cambia las personas, mira cómo queda y corrígelo. En el otro celular debe cambiar la parte.
21. Todo al día → «Cómo cerró» el mes pasado → «Estoy de acuerdo». Acéptalo también en el otro celular; luego anula un recibo de ese mes y vuelve: debe decir que cambió. (G)
22. Un contrato que termina pronto → Decidir → mira las tres opciones sin confirmar. → Paz y salvo → «Uno completo»: revisa la vista previa sin crearlo.
23. Pon el celular en modo avión y abre Todo al día y Pagos: debe verse lo último cargado con el aviso. Usa el botón atrás en cada pantalla.
