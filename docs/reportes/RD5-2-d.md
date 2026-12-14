# RD5-2-d — Bienvenida e Ingreso según la maqueta v5 aprobada

Rama: `claude/eager-wright-qw5nk1` (la que asignó el entorno), creada desde `origin/main` (6d43e87, que ya incluye RD5-2 y RD5-2-c). Al terminar, `origin/main` no había cambiado: no hizo falta fusionar.

## 1. Resumen
La Bienvenida y el Ingreso se rehicieron con la estructura de `V5Bienvenida.dc.html` y `V5Ingreso.dc.html` (capturas 01–04). Solo cambió lo visual y la navegación; la sesión, los servicios, los esquemas, las validaciones y los mensajes de error siguen igual.

- **Bienvenida** (`app/(auth)/index.tsx` + `CarruselBienvenida`): foto arriba con esquinas inferiores redondeadas (carrusel con fundido, leve acercamiento y pausa), pastilla «RentCheck» con ventanita y botón de pausa sobre la foto; abajo, panel crema con las 3 ventanitas, ceja, titular y subtítulo de cada escena, dos tarjetas tinta con icono y el enlace «Ya tengo cuenta · Entrar». «Elegir rol» salió del flujo (`rol.tsx` sigue en el repositorio para el barrido RD5-9).
- **Entrar**: una sola pantalla (`PantallaEntrar`) con franja de foto y botón atrás, ceja «RENTCHECK», título «Entrar» y el selector «Con correo / Con código de inquilino». Las rutas `/login-arrendador`, `/login-inquilino`, `/activar` y `/activar/[codigo]` quedaron como entradas delgadas con su pestaña y rol iniciales. `_layout.tsx` no se tocó.
- **Rol nunca adivinado**: la pestaña de correo siempre tiene un rol explícito y llama al endpoint de ese rol (`iniciarSesionArrendador` / `iniciarSesionInquilino`). El enlace «¿Eres inquilino? Entra con tu correo de inquilino» (y su inverso) cambia el rol; nunca se prueba un rol y luego el otro.
- **Registro**: mismo marco que Entrar (franja de foto, panel crema, título); campos y validación intactos. Sigue sin selector de tipo de documento (solo cédula, G-1).
- **Textos**: «Ver mi contrato» en todo el flujo de código, incluida la ayuda «Listo. Lo revisamos al tocar «Ver mi contrato».».

## 2. Comparación con cada captura
No pude abrir la app en un teléfono ni en un emulador desde la nube; la comparación es contra las capturas y el HTML de la maqueta, y la estructura/textos están cubiertos por pruebas.

**01 — Bienvenida (foto 1)**
| Elemento de la captura | Estado |
|---|---|
| Foto arriba con esquinas inferiores redondeadas (28) | Igual |
| Pastilla tinta «RentCheck» con ventanita ámbar, arriba a la izquierda | Igual |
| Botón de pausa (icono ‖) tinta, arriba a la derecha | Igual (se oculta con «Reducir movimiento») |
| Panel crema; 3 ventanitas con la actual encendida | Igual (las ya vistas también encendidas, como en la maqueta; la actual se llena durante los 6 s) |
| Ceja «ARRIENDOS EN COLOMBIA» a la derecha de las ventanitas | Igual |
| Título «Tus arriendos, en orden» | Igual |
| Subtítulo «Contratos, pagos y recibos de todos tus inmuebles en un solo lugar.» | Igual |
| Dos tarjetas tinta con icono ámbar (edificio / llave): «Soy arrendador · Tengo inmuebles», «Soy inquilino · Tengo un código» | Igual |
| «Ya tengo cuenta · Entrar» centrado | Igual |

**02 — Bienvenida en pausa (foto 2)**: botón con ícono ▶, dos primeras ventanitas encendidas, ceja «PARA LOS DOS LADOS», título «El inquilino reporta, tú apruebas» y subtítulo «Llega la foto del comprobante, la revisas y el recibo sale solo.». Igual. La tercera escena usa los textos de la maqueta («De un vistazo»).

**03 — Entrar, «Con correo»**: franja de foto con botón atrás cuadrado de tinta; ceja «RENTCHECK»; título «Entrar»; selector con «Con correo» elegido; campos Correo (placeholder «nombre@correo.com») y Contraseña con «Mostrar»; botón «Entrar» tinta; «Olvidé mi contraseña» debajo del botón; fila «¿Primera vez? / Crea tu cuenta de arrendador gratis ›» entre dos divisores. Igual. Añadido por el encargo (no está en la captura): la línea-enlace de cambio de rol bajo la fila.

**04 — Entrar, «Con código de inquilino»**: etiqueta «Código que te dio tu arrendador», campo grande en Plex Mono, ayuda debajo, «Pegar código» (contorno, con icono) antes de «Ver mi contrato» (ámbar), nota «El código tiene 8 letras o números y sirve por 7 días. Si ya venció, pídele uno nuevo a tu arrendador.». Igual en estructura y textos.

**Diferencias que quedan, y por qué**
1. Código con guion: la app muestra `RC-4F7K-2M9Q` (la captura `RC-4F7K 2M9Q`, con espacio). El formato con guion es el canónico que valida y envía la lógica existente y lo prueban `activacion.test.tsx` y `codigo`; cambiarlo sería tocar lógica.
2. «Ver mi contrato» no se atenúa hasta tener 8 caracteres: queda activo para poder avisar «Revisa el código: tiene el formato RC-XXXX-XXXX.» sin llamar al servidor (comportamiento y pruebas existentes). La ayuda «n de 8» y «Listo…» sí sigue a la maqueta.
3. Tamaños de letra: las notas de 13 y 13,5 px de la maqueta están en 14 px porque la app exige mínimo 14 sp (lo comprueba `pantallas.test.tsx`; no se aflojó).
4. La foto de la Bienvenida ocupa el espacio que sobra (mínimo 260) en vez de 470 fijos, para que el panel quepa en pantallas bajas; en un teléfono de 844 dp queda casi igual.
5. La franja de Entrar mide 150 más la barra de estado (la captura no tiene barra de estado).
6. El campo enfocado cambia el borde a tinta, pero no dibuja el halo ámbar de 4 px de la maqueta (no hay un equivalente fiel sin sombras en Android).
7. No están las zonas táctiles izquierda/derecha sobre la foto de la maqueta; sí el deslizar, las acciones de accesibilidad y tocar una ventanita para ir a esa foto.
8. El texto de cada escena aparece con fundido (la maqueta lo desliza).
9. Pasos que la maqueta no dibuja (crear cuenta del inquilino y «Ya tienes una cuenta») usan el mismo marco nuevo.
10. El botón «Entrar» es tinta para los dos roles (antes el inquilino lo tenía ámbar); el ámbar queda para «Ver mi contrato», como en las capturas.

## 3. Mapa de entradas
| Ruta o botón | Pestaña | Rol de la pestaña de correo |
|---|---|---|
| Bienvenida «Soy arrendador» → `/login-arrendador` | Con correo | arrendador |
| Bienvenida «Soy inquilino» → `/activar` | Con código de inquilino | inquilino, solo si pasa a «Con correo» (viene de «Soy inquilino»; se ve en el enlace «¿Eres arrendador?…») |
| Bienvenida «Ya tengo cuenta · Entrar» → `/login-arrendador` | Con correo | arrendador |
| `/login-arrendador` (también al volver de verificar/restablecer con `correo`) | Con correo | arrendador |
| `/login-inquilino` (con `correo` y/o `codigo`) | Con correo | inquilino (con `codigo` válido avisa «Al iniciar sesión agregaremos tu código…» y lo guarda en memoria) |
| `/activar` | Con código de inquilino | inquilino (ver arriba) |
| `/activar/[codigo]` / `rentcheck://activar/<codigo>` | Con código de inquilino, código escrito, sin enviarlo | inquilino |
| «Ya tienes una cuenta → Iniciar sesión» | `/login-inquilino` con `codigo` | inquilino |
| Enlace «¿Eres inquilino? Entra con tu correo de inquilino» (y su inverso) | cambia el rol dentro de «Con correo», sin navegar | el opuesto |

Cambiar de rol conserva lo escrito en Correo y Contraseña y borra el error del rol anterior. «Olvidé mi contraseña» y «Verificar mi correo» usan el rol vigente.

## 4. Archivos tocados (`git diff --stat origin/main...HEAD`)
```
 app/(auth)/activar.tsx                           |   6 +-
 app/(auth)/activar/[codigo].tsx                  |  17 +-
 app/(auth)/index.tsx                             |  44 ++-
 app/(auth)/login-arrendador.tsx                  |  46 +--
 app/(auth)/login-inquilino.tsx                   |  71 +----
 app/(auth)/registro-arrendador.tsx               |  10 +-
 src/__tests__/acceso.test.tsx                    |   6 +-
 src/__tests__/accesoRediseno.test.tsx            | 353 +++++++++++++++++++++--
 src/__tests__/activacion.test.tsx                |  90 ++++--
 src/__tests__/apkDemo.test.tsx                   |   2 +-
 src/__tests__/loginE2b.test.tsx                  |  20 +-
 src/__tests__/pantallas.test.tsx                 |   6 +-
 src/componentes/v5/acceso/ActivacionV5.tsx       | 141 +++------
 src/componentes/v5/acceso/CampoAcceso.tsx        |  68 +++--
 src/componentes/v5/acceso/CarruselBienvenida.tsx | 313 +++++++++++++++-----
 src/componentes/v5/acceso/EnlacesEntrar.tsx      |  67 +++++
 src/componentes/v5/acceso/FormularioIngreso.tsx  |  54 ++--
 src/componentes/v5/acceso/PantallaAccesoV5.tsx   |  92 +++---
 src/componentes/v5/acceso/PantallaEntrar.tsx     | 175 +++++++++++
 src/componentes/v5/acceso/PieIngreso.tsx         |  26 --
 src/componentes/v5/acceso/TarjetaRol.tsx         |  46 +++
 21 files changed, 1178 insertions(+), 475 deletions(-)
```
(+ este reporte, `docs/reportes/RD5-2-d.md`.) Todo está dentro de la zona; no se tocó `_layout.tsx`, `rol.tsx`, servicios, sesión, esquemas, tokens, `package.json` ni dependencias (`react-native-svg` ya estaba).

Componentes nuevos en `src/componentes/v5/acceso/`: `PantallaEntrar` (pantalla única), `TarjetaRol`, `EnlacesEntrar` (fila «¿Primera vez?» y enlace de rol). `PieIngreso` se eliminó (ya nadie lo usa). `ActivacionV5.tsx` conserva el nombre pero ahora solo exporta las piezas del flujo de código (`FormularioCodigo`, `PasoCuenta`, `PasoYaTengoCuenta`).

## 5. Salidas
- `npx tsc --noEmit`: exit 0, sin salida.
- `npm run lint`: exit 0, 0 problemas (durante el trabajo salió una advertencia por una importación sin usar y un error de `set-state-in-effect`; ambos corregidos).
- Suites de acceso (`accesoRediseno`, `acceso`, `loginE2b`, `activacion`), corrida 1: 4 suites / **110 pruebas** pasan. Corrida 2: 4 suites / **110 pruebas** pasan.
- Suite completa (`EXPO_NO_DOTENV=1 CI=true npx jest --maxWorkers=2`): **175 suites / 3176 pruebas, todas pasan** (≈64 s). Antes: 175 / 3154 (+22 pruebas).
- `git fetch origin`: `main` sin cambios respecto a la base; no hizo falta fusionar.
- Aviso, no cambio: el proxy bloquea `cdp.expo.dev` (telemetría de Expo) durante lint/jest; no afecta resultados.

## 6. Pruebas modificadas y agregadas
Modificadas (solo textos o estructura; ninguna aserción aflojada, sin `.skip/.only`, sin subir timeouts):
- `accesoRediseno.test.tsx`: bienvenida reescrita (escena 1, ventanitas, textos por foto, pausa buscada por su etiqueta accesible porque ahora es un botón de solo icono); login → «Entrar». El caso con temporizadores falsos conserva `doNotFake: ['queueMicrotask', 'setImmediate', 'nextTick']`. Las pruebas de `rol.tsx` quedan (la pantalla sigue en el repositorio).
- `activacion.test.tsx`: etiqueta «Código que te dio tu arrendador», botón «Ver mi contrato»; el caso «queda en el pie anclado» (R4-D) pasó a comprobar el orden campo → Pegar código → Ver mi contrato → nota, y que ya no va en el pie ni dentro del campo (la captura 04 lo pone bajo «Pegar código»).
- `loginE2b.test.tsx`: el enlace «Tengo un código de activación» ya no existe; ahora se prueba que la pestaña «Con código de inquilino» muestra el campo sin navegar.
- `acceso.test.tsx`: se quitó la nota «Tu arrendador te dará un código de activación» (ya no está en pantalla).
- `pantallas.test.tsx` y `apkDemo.test.tsx`: texto esperado de la bienvenida y de las pantallas de Entrar/Activar.
- `galeriaV5.test.tsx`: no necesitó cambios (el enlace «Galería v5» sigue siendo un botón).

Agregadas (`accesoRediseno.test.tsx`, `activacion.test.tsx`):
- Mapa de entradas: «Soy arrendador», «Soy inquilino» y «Ya tengo cuenta · Entrar» empujan su ruta y esa ruta abre la pestaña y el rol correctos, sin llamar a ningún servicio; las tres rutas directas; `/activar/[codigo]` con el código escrito y sin enviarlo (y luego «Ver mi contrato» lo envía); enlace con código mal formado; «Con correo» desde `/activar` usa rol inquilino a la vista.
- Cambio de rol: arrendador → inquilino llama solo al endpoint del inquilino (y al revés, conservando lo escrito); un 401 no prueba el otro rol; el error del rol anterior se borra; «Olvidé mi contraseña» usa el rol vigente.
- «Elegir rol» ya no aparece (con `__DEV__` verdadero y falso); entradas de desarrollo (Diagnóstico, Galería, Galería v5) ocultas fuera de `__DEV__`.
- Escena 1 completa, ventanitas que llevan a su foto, textos por foto, aviso de sesión vencida, marco del registro («Atrás», franja), ayuda «n de 8» / «Listo…», estructura de Entrar y de ambas pestañas.

## 7. Dudas y decisiones tomadas sin consultar
- **Rol al pasar de «Con código» a «Con correo» en `/activar`:** se decidió `inquilino` (la persona llegó por «Soy inquilino») y se muestra el enlace «¿Eres arrendador? Entra con tu correo de arrendador». Es el rol explícito de esa entrada, no una suposición del servidor. Alternativa descartada: pedir que elija (añade un paso que la maqueta no tiene).
- **«Soy arrendador» y «Ya tengo cuenta · Entrar»** van a la misma ruta (`/login-arrendador`), como pide el encargo.
- **Lo escrito al cambiar de pestaña** (correo ↔ código) se pierde; al cambiar de rol dentro de «Con correo» se conserva. Decisión conservadora: no guardar contraseñas ni códigos en estado compartido.
- **Textos de las escenas:** se usan los de la maqueta (`V5Bienvenida.dc.html`) y no los del encargo de RD5-2 (el reporte de RD5-2-c ya anotaba que diferían).
- **La fila «¿Primera vez? Crea tu cuenta de arrendador gratis»** se muestra también cuando el rol es inquilino (el texto dice «de arrendador» y la pestaña de código está a un toque). No la oculté para no alejarme de la captura 03.
- **`rol.tsx`:** no se borró ni se tocó; nada del flujo lleva a `/rol`. Sus pruebas quedan hasta RD5-9.
- **Código pendiente (`/login-inquilino?codigo=`):** ahora solo está vigente mientras se ve «Con correo» con rol inquilino; si se cambia de rol o de pestaña, se limpia (para que no se vincule a la cuenta de otro rol) y vuelve a guardarse si se regresa.
- **Mensaje «ya tiene cuenta»** del paso de activación se toma de `MENSAJES_ERROR.REQUIERE_INICIO_SESION`, como antes.
- **Sin captura comparada píxel a píxel:** ver sección 2.

## 8. PETICIONES DE CAMBIO
Ninguna que bloquee. Para RD5-9 (otro carril): borrar `app/(auth)/rol.tsx` y su bloque de pruebas en `accesoRediseno.test.tsx`.

## 9. Recorrido para la prueba final en el celular
1. **Bienvenida** (sin sesión): arriba, la foto de la calle de ladrillo con esquinas inferiores redondeadas, la pastilla «RentCheck» a la izquierda y el botón de pausa a la derecha. Abajo, panel crema con tres ventanitas (la primera llenándose), «ARRIENDOS EN COLOMBIA», «Tus arriendos, en orden», las dos tarjetas oscuras y «Ya tengo cuenta · Entrar». No debe verse «Elegir rol». Esperar ~6 s: cambia de foto y de texto («PARA LOS DOS LADOS»). Tocar el botón de pausa: se detiene, el icono pasa a ▶ y la ventanita actual queda llena. Tocar la ventanita 3: salta a esa foto. Deslizar a los lados cambia de foto. Con «Reducir movimiento» activado: no hay botón de pausa ni avance solo. En el APK no deben verse Diagnóstico ni Galería.
2. **Soy arrendador** → «Entrar» en «Con correo»; debajo de «Entrar» está «Olvidé mi contraseña» y la fila «¿Primera vez? Crea tu cuenta de arrendador gratis» (lleva al registro, que tiene la misma franja de foto y panel crema). Escribir correo y contraseña con «Mostrar», tocar «Entrar» dos veces rápido: solo envía una vez. Probar una contraseña mala: aviso en español.
3. **Cambio de rol:** tocar «¿Eres inquilino? Entra con tu correo de inquilino»: los campos se conservan, el aviso de error desaparece y «Entrar» inicia sesión como inquilino. Repetir en sentido inverso.
4. **Ya tengo cuenta · Entrar:** vuelve a la Bienvenida y toca ese enlace: abre «Con correo» con rol arrendador.
5. **Soy inquilino** → «Entrar» en «Con código de inquilino». Copiar un código RC-XXXX-XXXX y tocar «Pegar código»: llena el campo y **no** envía; la ayuda dice «Listo. Lo revisamos al tocar «Ver mi contrato».». Tocar «Ver mi contrato» (ámbar): valida con el servidor. Con un código mal formado avisa el formato sin llamar al servidor. Tocar «Con correo»: aparece el correo con rol inquilino y el enlace «¿Eres arrendador?…».
6. **Activación:** con un código válido aparece «Hola, <nombre>» con unidad y dirección; crear la cuenta. Con una cuenta existente aparece «Ya tienes una cuenta» → «Iniciar sesión», que abre «Con correo» con rol inquilino y el aviso «Al iniciar sesión agregaremos tu código…».
7. **Enlace** `rentcheck://activar/<codigo>`: abre la pestaña de código con el código escrito y sin enviarlo; con un código malo, aviso «El enlace no es válido. Escribe tu código.».
