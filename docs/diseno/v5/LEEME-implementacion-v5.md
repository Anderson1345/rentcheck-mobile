# RentCheck · Implementación del rediseño v5 en la app

Versión 1.0 · 8 de diciembre de 2026. Aprobado por Jesús el 8/12: «este diseño me convence, implementarlo ya».

Este documento sirve para dos cosas:
- es el plan de entregas del chat guía;
- es la especificación que leen Claude Code y Codex. Se copia a `rentcheck-mobile/docs/diseno/v5/LEEME-implementacion-v5.md`.

Si choca con el Contexto (documento 1) o con el Plan Técnico (documento 2), ganan ellos.

Referencias:
- Diseño completo: `RentCheck_Plan_Rediseno_v5.md`, copiado en `docs/diseno/v5/` (principios, señales y cambios por pantalla).
- Lienzo: https://claude.ai/artifact/TuhkSLez1EeyERWz2tpsGz, página «Rediseño v5».
- Copia en el PC: `C:\Users\osiom\Downloads\Rentcheck2\_diseno\v5\`: 23 archivos `.dc.html` y `capturas-completas\` con 50 capturas.

---

## 0. Punto de partida

- La app ya tiene el rediseño v2 (entregas RD1 a RD4). Ya existen:
  - `src/tema.ts` con los objetos `v2` y `tipografiaV2`;
  - las fuentes Bricolage Grotesque, IBM Plex Mono y Manrope cargadas;
  - `src/componentes/v2/**`: `Ventana`, `Fila`, `AccionPrincipal`, `AccionTexto`, `PestanasTexto`, `BarraInferiorTexto`, `HojaInferior`, `DeslizarParaConfirmar`, `MantenerParaConfirmar`, `Fachada`, `Rayado`, `CifraAnimada` y otros;
  - la pantalla de pruebas Galería, solo visible en desarrollo.
- La v5 usa la misma paleta y las mismas fuentes que la v2, así que **no se empieza de cero**. Cambian tres cosas:
  - la composición de cada pantalla (7 arquetipos);
  - los objetos reales: captura, papel con troquel, sello y tarjeta de la llave;
  - las fotos reales y el movimiento.
- No se instala Reanimated. Basta con `Animated` de React Native, como en la v2, usando `useNativeDriver` para opacidad y transformaciones.
- La única dependencia nueva es `expo-haptics`. Funciona en Expo Go y no cuesta nada.

## 1. Reglas para quien programa

1. **No inventar datos.** Cada cifra, fecha o estado sale de la API.
   - Si la API no lo da, la pieza se oculta o muestra un estado de borde, y se anota como PETICIÓN DE CAMBIO o hueco G-x (§5).
   - El diseño usa datos de ejemplo: Rodrigo, Andrés y $ 1.300.000. Nunca se copian al código.
2. **La lógica no cambia.** Se reutilizan los hooks, las mutaciones, la idempotencia y los mensajes de error que ya existen:
   - `useReportarPago`, `useAccionPago`, `useAccionContrato`, `useConversacion`, `useCrearSolicitud`;
   - `cobro/*` (Ley 2300), `borradorIdempotente`, `lecturaComprobante`.
   - Lo que se rediseña es la presentación.
3. **Pruebas.** Cada entrega lista qué archivos de prueba puede modificar. Solo cambian textos y estructura visibles. Nunca se relaja una aserción de lógica y cada cambio se explica en el reporte.
4. **Accesibilidad.**
   - Todo lo tocable mide al menos 48 dp y tiene `accessibilityLabel` si no tiene texto.
   - Texto y placeholder con contraste de al menos 4,5:1.
   - Con «reducir movimiento» no hay animaciones (`useReducirMovimiento`, que ya existe).
5. **Textos** en español de Colombia, concretos y con nombre, mes y monto. Nada como «Gestiona tus arriendos fácilmente».
6. **Fotos.**
   - Las de inmuebles, unidades y comprobantes salen de la API (URL firmada).
   - Si falla la URL, se pide otra una vez y luego se muestra el respaldo: franja tinta con ventanas apagadas.
   - Las únicas fotos empaquetadas en la app son las 3 de la bienvenida, en `assets/bienvenida/`.
7. **Componentes nuevos** van en `src/componentes/v5/**`. Los de `v2/` se siguen usando donde sirvan (Ventana extendida, HojaInferior, VisorImagen). Los componentes viejos que queden sin uso se borran en RD5-9.

## 2. Sistema v5 (tokens y piezas)

### 2.1 Colores que se agregan a `tema.ts`

Se agregan en un objeto `v5` que reutiliza los valores de `v2` y suma los nuevos.

| Token | Valor | Uso |
|---|---|---|
| `papel` | `#FFFDF8` | recibo, contrato, fichas del asistente |
| `sello` | `#8A5A00` | sellos PAGADO y ABONO sobre papel (contraste 5,8:1) |
| `campoFondo` / `campoBorde` | `#FBF8F2` / `#CFC4B2` | campos de formulario |
| `segmentoFondo` | `#E9E2D5` | segmento sin elegir, botones claros |
| `resaltado` | `#FBEFC8` | fila resaltada («sigue»), opción elegida |
| `navTexto` | `#AEBBB5` | texto inactivo de la barra inferior |
| `insignia` | `#E36A3C` | contador de la barra inferior |
| `emergenciaFondo` / `emergenciaTexto` | `#F7DED3` / `#5E2410` | aviso 123/164 |
| `tintaSuave` | `#C9D3CE` | texto secundario sobre tinta |
| `anotacion` | `#2F5A86` | solo en la Galería, para marcar «necesita backend» |

Los colores que ya existen siguen igual: crema `#F4EEE4`, tinta `#0F1A17`, ámbar `#F6C453`, ladrillo `#B3441D`/`#9C3A17`, texto `#3E4A45`/`#56625D` y divisor `#E2D9CA`.

### 2.2 Tipografía (con `tipografiaV2`)

| Estilo | Fuente | Tamaño | Uso |
|---|---|---|---|
| Titular | Bricolage 800, interletra −1 | 28–46 | una frase o cifra dominante por pantalla |
| Título de sección | Bricolage 800 | 20–26 | «Por hacer», «Cuaderno de pagos» |
| Cifra | Plex Mono 500/600, tabular | 13–24 | montos, fechas, numeración 01/02/03 |
| Ceja | Plex Mono 500, 12, mayúsculas, interletra 0,7 | — | encima del titular y en grupos |
| Cuerpo | Manrope 500–800 | 13–17 | lectura |

### 2.3 Señales (no se usa ninguna para otra cosa)

Es la tabla del Plan v5 §5. Lo más importante:

- **Ventanas de mes:**
  - Pagado: ámbar con ✓.
  - En revisión: rayado.
  - Parcial: mitad ámbar (estado `PARCIAL` del estado de cuenta, que ya existe).
  - Por pagar: contorno.
  - Vencido: ladrillo con «!».
  - Fuera del contrato o sin inquilino: punteada.
- **Comprobante rechazado:** contorno ladrillo con «×». Solo se usa en listas de comprobantes; nunca pinta un mes.
- **Ladrillo** solo para vencido, rechazo y efecto legal. «Cerrar sesión» y «Salir sin guardar» van en neutro.

### 2.4 Piezas nuevas (RD5-0)

| Pieza | Qué es |
|---|---|
| `Ventana` (se extiende la de v2) | Estados nuevos `parcial`, `fuera` y `rechazado`. Tamaños hasta 34×46. Prop `animarCambio`: al pasar de un estado a otro se rellena de abajo arriba en 600 ms. |
| `Ceja`, `Titular`, `Cifra` | Textos del sistema. |
| `FilaCola` | Número mono 01/02, ícono u objeto de 56 px, título, subtítulo y flecha. Toda la fila es tocable. |
| `FilaLibro` | Ventana al margen, mes, estado y monto. Se expande en el sitio: el detalle aparece debajo y gira la flecha. |
| `Segmento` | Pestañas con fondo `segmentoFondo`; la activa va en tinta (`role=tab` o `radio`). |
| `Papel` | Superficie papel con sombra suave y borde troquelado arriba y abajo (SVG, círculos de 5 px cada 14 px). |
| `Sello` | PAGADO, ABONO (línea discontinua), RECHAZADO (ladrillo) o REGISTRADO (tinta). Lleva una línea pequeña de fecha y una rotación de −9°. Animación al aparecer: escala 1,9 → 1 en 550 ms. Vibración: éxito para PAGADO, ABONO y REGISTRADO; advertencia para RECHAZADO. |
| `MesaCaptura` | Fondo tinta con la imagen del comprobante, inclinada −2° y con sombra, más el botón «Ampliar» (abre `VisorImagen` con botones + y −). Si el comprobante es un PDF, muestra una hoja con el ícono y «Abrir PDF». |
| `TarjetaLlave` | Tarjeta tinta con ceja «LLAVE BRE-B», la llave en mono 24, el titular y «Copiar» (expo-clipboard). |
| `FranjaFoto` | Foto de 150–300 px, degradado hacia crema o tinta y botón Atrás encima. Sin foto, muestra el respaldo de ventanas apagadas. |
| `Boton` v5 | Variantes tinta, ámbar (acción principal del inquilino), línea y ladrillo (legal). Mide 54 px y tiene estado «cargando». |
| `BotonTexto` | Acción de texto de 48 px con ícono opcional. |
| `AvisoEmergencia` | Caja `emergenciaFondo` con este texto exacto: «¿Huele a gas, hay fuego o se está inundando? Llama primero al 123, o al 164 si es gas.» |
| `BarraInferior` v5 | Fondo tinta, 5 ítems (o 4 en el inquilino) con ícono y texto. El actual va en píldora ámbar y lleva insignia. Reemplaza a `BarraInferiorTexto` en los dos layouts. |
| Estados de borde | `Conectando`: fachada de ventanas que se encienden una a una y «Despertando el servidor. Puede tardar hasta un minuto». `SinConexion`: barra fina. `Vacio`: ventana punteada, frase y acción. |

### 2.5 Movimiento

Solo hay movimiento cuando algo cambia de estado:
- la ventana se rellena;
- cae el sello;
- la hoja inferior sube;
- el carrusel funde de una foto a otra con un leve acercamiento;
- la luz pasa sobre el comprobante al leerlo.

No hay entradas escalonadas al abrir una pantalla. Con «reducir movimiento», todo aparece en su estado final y el carrusel no avanza solo.

## 3. Pantallas: de la v5 a la app

La captura indica el número de archivo en `capturas-completas`. Los datos ya existen salvo donde se marca **G-x** (§5).

| v5 | Ruta actual | Arquetipo | Datos | Captura |
|---|---|---|---|---|
| Bienvenida | `app/(auth)/index.tsx`; `rol.tsx` sale del flujo | carrusel de fotos | 3 fotos locales | 01–02 |
| Ingreso | `login-arrendador`, `login-inquilino`, `activar`, `registro-arrendador` | formulario | endpoints de auth por rol (nunca se adivina el rol) | 03–04 |
| Inicio arrendador | `(pestanas)/panel.tsx` | cola de tareas | `GET /arrendadores/panel` (recaudo, pendientes, morosos, ocupación, por_inmueble) + inmuebles con portada | 05 |
| Cobrar | nueva: `(arrendador)/cobrar.tsx` | lista densa | `panel.morosos` + estado de cuenta por contrato (meses vencidos) + `cobro/*` | 06–08 |
| Pagos | `(pestanas)/pagos-arrendador.tsx` | cola | pagos por estado + estado de cuenta por contrato para «Por inquilino» (G-5) | 09–11 |
| Cuaderno de pagos (arrendador) | `contrato/[id]/estado-cuenta.tsx` | cuaderno | estado de cuenta + pagos + recibos (N1) | 12–13 |
| Revisar comprobante | `pago/[id].tsx` | mesa de decisión | pago + `periodo_cuenta` + comprobante + lectura IA + recibo | 14–16 |
| Ingresos | `(arrendador)/ingresos.tsx` | cuaderno con gráfico | `panel.anio`; por inmueble solo del año (G-4) | 17–18 |
| Inmuebles | `(pestanas)/inmuebles.tsx` | foto + unidades | inmuebles + `ocupacion.unidades_detalle` | 19 |
| Edificio | `inmueble/[id]/index.tsx` | foto + unidades | ídem; sin pisos (G-6): rejilla de 3 por fila | 20–21 |
| Unidad | `inmueble/[id]/unidad/[unidadId].tsx` (confirmar en V5-D) | estado personal | contrato activo, estado de cuenta, solicitudes, inventario | 22 |
| Contratos | `(pestanas)/contratos-arrendador.tsx` | lista agrupada | `GET /contratos` + borrador local | 23 |
| Contrato | `contrato/[id]/index.tsx` | documento | detalle + documentos + gestión | 24–25 |
| Acción legal | `contrato/[id]/terminacion.tsx` (y aviso, incremento, prórroga con el mismo estilo) | mesa de decisión | lo actual; texto obligatorio de la Ley 820 | 26–27 |
| Nuevo contrato | `contrato/nuevo.tsx` + `componentes/contratos/Paso*` + `contrato/[id]/creado.tsx` | paso a paso | lo actual; tipo de documento (G-1); primer cobro (G-3) | 28–34 |
| Arreglos | `mantenimiento/index.tsx`, `mantenimiento/[id].tsx` | cola | solicitudes (ALTO se muestra como «Urgente») | 35–37 |
| Asistente | `PantallaAsistente` (los dos roles) | conversación con fichas | `POST /asistente/mensaje`; «Consultado a las 10:30 a. m.» = hora de la respuesta | 38–40 |
| Cuenta | `(pestanas)/mas-arrendador.tsx` + `perfil.tsx` | lista | perfil y llave Bre-B; preferencia de IA local (G-7) | 41 |
| Inicio inquilino | `(inquilino)/(pestanas)/mi-panel.tsx` | estado personal | panel del inquilino, llave, referencia, recibos, motivo de rechazo; foto de la unidad (G-2) | 42–43 |
| Reportar pago | `(inquilino)/reportar-pago.tsx` | paso a paso | lo actual (períodos, lector IA, Idempotency-Key) | 44–47 |
| Mis pagos | `(inquilino)/(pestanas)/pagos.tsx` | cuaderno | estado de cuenta + pagos + recibos | 48 |
| Arreglos inquilino | `(pestanas)/solicitudes.tsx`, `nueva-solicitud.tsx`, `solicitud/[id].tsx` | cola + formulario | lo actual | 49–50 |

Las pantallas sin maqueta v5 se ajustan en RD5-9 con las mismas piezas:
- de los dos roles: alertas;
- del arrendador: perfil, incremento, prórroga, aviso, corregir, inventario, código de acceso, documentos y formularios de inmueble y unidad;
- del inquilino: mi-contrato (estilo documento), mis-contratos, agregar-contrato, mi-perfil, estado de cuenta y recibos;
- de acceso: recuperar, restablecer y verificar correo.

Decisiones de implementación (cambian algo frente al lienzo; ya están tomadas):

1. **Aprobar un pago** sigue pidiendo confirmación, porque la app no puede deshacer una aprobación (B-45 pendiente). «Aprobar pago» abre una hoja con el resumen («Aprobar $ X de Nombre para mes») y el botón «Sí, aprobar». Después cae el sello.
2. **Nuevo contrato:**
   - no calcula la fecha del primer cobro en la app;
   - explica la regla: «Se cobra el arriendo completo, sin dividir por días. El primer cobro es el primer día de pago desde que empieza el contrato»;
   - muestra la fecha real en «Contrato creado», a partir de lo que responda el servidor;
   - si hay G-3, también la muestra antes de crear.
3. **Tipo de documento:** mientras no exista G-1 solo hay cédula y no se muestra el selector.
4. **Edificio por pisos:** mientras no exista G-6, las unidades van en una rejilla ordenada por nombre, sin la etiqueta «PISO».
5. **Por inmueble en Ingresos:** muestra el total del año con el título «En 2026», aunque el rango elegido sea de 3 o 6 meses. Hasta G-4 no se prorratea.
6. **Borrador de contrato:** se guarda uno solo, en `expo-secure-store` (cifrado; lleva cédula y teléfono), con la clave `borrador_contrato_v1`. Pesa menos de 2 KB y se borra al crear el contrato o al tocar «Salir sin guardar».
7. **Preferencia «Leer comprobantes con IA»:** se guarda en el teléfono (secure-store, `pref_lector_ia`, por defecto sí). Es el valor inicial de la casilla «Escribir los datos yo» en Reportar pago.
8. **«Descargar mis datos»** no se muestra hasta que exista en el servidor (G-8).

## 4. Entregas y reparto

Las entregas se reparten así:
- **A · Claude Code (Sonnet 5.5, esfuerzo alto):** trabaja en la carpeta principal `rentcheck-mobile`. Es el dueño de los compartidos (tema, componentes existentes, layouts, package.json, docs) y hace lo de dinero, legal y lógica delicada.
- **B · Codex (GPT 6.2 Sol, esfuerzo medio):** trabaja en `carriles\mobile-B`. Toma pantallas completas con zona cerrada. Crea componentes nuevos en `src/componentes/v5/<área>/**` y puede modificar las pruebas que nombre su prompt.

Se trabaja en flujo continuo: cada carril toma la siguiente tarea de su cola en cuanto el chat guía aprueba la anterior. Una pantalla solo se empieza cuando RD5-0 está integrada en `main`.

| Orden | Código | Carril | Contenido | Archivos aprox. | Depende de |
|---|---|---|---|---|---|
| 0 | **RD5-0** Base v5 | A | Referencias en `docs/diseno/v5/`, tokens, `expo-haptics`, piezas §2.4, barra inferior v5 en los dos layouts, estados de borde y `galeria-v5` (solo en desarrollo) | 22–26 | — |
| 0 | **V5-D** Diagnóstico | B | Solo lectura, en los dos repos: cada pantalla con su archivo real, sus componentes, los campos de API, los huecos G-x y las pruebas afectadas. Reporte en `_reportes/V5-D.md` | 0 | — |
| 1 | **RD5-1** Pagos y revisión | A | Revisar comprobante (mesa, hoja de aprobar, sello y recibo, rechazo con los 4 motivos), Pagos (3 pestañas) y Cuaderno de pagos del arrendador. Crea `CuadernoPagos` en v5 para reutilizarlo | 20–25 | RD5-0 |
| 1 | **RD5-2** Acceso | B | Bienvenida con carrusel (3 fotos), Ingreso (correo o código) y registro | 12–16 | RD5-0 + fotos |
| 2 | **RD5-3** Inicio arrendador | A | Panel como cola de tareas, Cobrar (pantalla nueva) e Ingresos | 15–20 | RD5-1 |
| 2 | **RD5-4** Inmuebles | B | Inmuebles, Edificio y Unidad | 12–18 | RD5-0 |
| 3 | **RD5-5** Nuevo contrato | A | Asistente de 6 pasos, borrador, salir y código final | 18–24 | RD5-0 |
| 3 | **RD5-6** Contratos | B | Lista, detalle tipo documento, hoja «Cambiar o terminar» y acciones legales (terminación, aviso, incremento, prórroga) | 15–20 | RD5-0 |
| 4 | **RD5-7** Inquilino: inicio y pago | A | Inicio del inquilino (6 estados) y Reportar pago (mes, foto, IA o a mano, enviado) | 18–24 | RD5-1 |
| 4 | **RD5-8** Arreglos, asistente y cuenta | B | Arreglos de los dos roles, asistente de los dos roles, Cuenta y Mis pagos del inquilino (reutiliza `CuadernoPagos`) | 18–24 | RD5-1 |
| 5 | **RD5-9** Barrido y cierre | A | Pantallas sin maqueta, borrar componentes sin uso, suite completa, recorrido completo en el teléfono | 20–25 | todo |
| 6 | **BV5-x** Backend | A o B | Huecos G-x que Jesús apruebe; cada uno con su ajuste en la app | — | RD5-9 |
| 7 | **A3** APK | Jesús + A | `chore-expo` si hace falta, compilar con EAS (gratis) y probar | — | — |

**Zonas (prueba de independencia).** Cada pareja que trabaja al mismo tiempo usa archivos distintos:

| Fase | A | B |
|---|---|---|
| 1 | `app/(arrendador)/pago/**`, `(pestanas)/pagos-arrendador.tsx`, `contrato/[id]/estado-cuenta.tsx`, `src/componentes/v5/pagos/**` | `app/(auth)/**` (salvo `_layout`), `src/componentes/v5/acceso/**`, `assets/bienvenida/**` |
| 2 | `(pestanas)/panel.tsx`, `cobrar.tsx`, `ingresos.tsx`, `v5/inicio/**` | `(pestanas)/inmuebles.tsx`, `inmueble/**`, `v5/inmuebles/**` |
| 3 | `contrato/nuevo.tsx`, `contrato/[id]/creado.tsx`, `Paso*`, `v5/nuevo-contrato/**` | `contratos-arrendador.tsx`, `contrato/[id]/{index,aviso,terminacion,incremento,prorroga}.tsx`, `v5/contratos/**` |
| 4 | `(inquilino)/(pestanas)/mi-panel.tsx`, `reportar-pago.tsx`, `v5/inquilino/**` | `mantenimiento/**`, `(inquilino)/(pestanas)/{solicitudes,pagos}.tsx`, `nueva-solicitud.tsx`, `solicitud/**`, asistente, `mas-arrendador.tsx`, `perfil.tsx`, `v5/{arreglos,asistente,cuenta}/**` |

Hay dos cosas que solo puede tocar el dueño (A):
- **Una ruta nueva** (como `cobrar.tsx`) necesita registrarse en `_layout.tsx`. Si la entrega es de A, lo hace A. Si es de B, lo pide como PETICIÓN DE CAMBIO.
- **Las pruebas que mezclan pantallas de dos zonas** (`pantallas.test.tsx`, `navegacionArrendador.test.tsx`). Las ajusta A en su entrega o en RD5-9; B las nombra como PETICIÓN DE CAMBIO si fallan.

**Cómo se verifica cada entrega:**
- **A:** `npx tsc --noEmit; npm run lint; npx expo-doctor; npx jest --maxWorkers=3`, más `verificar-zona.ps1 -Dueno`.
- **B:** `tsc`, `lint`, `jest --maxWorkers=1` sobre su zona y sus pruebas nombradas, más `verificar-zona.ps1`.
- Al integrar, B usa `integrar-desde-carril.ps1` si la carpeta principal está ocupada.
- Después de cada entrega visible, una prueba corta en el Infinix con Expo Go. La guía la escribe el chat guía.

## 5. Huecos del backend (G-x)

Este registro es preliminar y V5-D lo confirma. No bloquea el diseño: cada pantalla tiene su respaldo (§3).

| ID | Hueco | Impacto | Propuesta |
|---|---|---|---|
| G-1 | Tipo de documento del inquilino (CC, CE, pasaporte) | Nuevo contrato y plantilla del PDF | Migración + DTO + texto de la plantilla |
| G-2 | Foto de la unidad para el inquilino | Franja del Inicio del inquilino | `foto_principal_url` firmada en el detalle del contrato del inquilino |
| G-3 | Fecha y monto del primer cobro antes de crear el contrato | Nuevo contrato, paso 4 | Vista previa (como B-90), o mostrarla solo después de crear |
| G-4 | Ingresos por inmueble y por mes | Ingresos con rango de 3 o 6 meses | Agregar `meses[]` a `por_inmueble` del panel |
| G-5 | Estado de cuenta de varios contratos en una llamada | Pagos › Por inquilino y Cobrar (hoy son N llamadas) | Opcional a esta escala (menos de 10 contratos) |
| G-6 | Piso de la unidad | Edificio por pisos | Campo opcional `Unidad.piso` |
| G-7 | Preferencia de lector IA guardada en el servidor | Cuenta | Opcional; por ahora se guarda en el teléfono |
| G-8 | Descargar mis datos (Ley 1581) | Cuenta | Junto con B-46, antes de usuarios reales |

**Ya existen** (corrección al Plan v5 §10.2): el estado `PARCIAL` del período y los 4 motivos de rechazo con mensaje de hasta 200 caracteres (B-59).

## 6. Estado

| Código | Estado |
|---|---|
| RD5-0 | prompt entregado (8/12) |
| V5-D | prompt entregado (8/12) |
| resto | en cola |
