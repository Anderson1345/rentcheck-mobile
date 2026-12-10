# RentCheck · Plan del rediseño v5

Fecha: 8 de diciembre de 2026. Estado: **ronda 2 publicada: las 22 pantallas + hoja de sistema** en la página «Rediseño v5», en el mismo orden por filas de la v4. v1 a v4 siguen intactos en el lienzo.
Lienzo: https://claude.ai/artifact/TuhkSLez1EeyERWz2tpsGz · Copia local: `C:\Users\osiom\Downloads\Rentcheck2\_diseno\v5\` (23 archivos `.dc.html`, `capturas\` de la ronda 1 y `capturas-completas\` con 50 capturas numeradas por estado).

---

## 0. En una frase

La v4 resolvió la navegación y las confirmaciones, pero **todas las pantallas usan el mismo molde** (bloque oscuro + hoja crema + tarjetas con borde + chips). Ese molde repetido es lo que la hace ver de plantilla. La v5 cambia la composición según la tarea de cada pantalla, quita contenedores, da identidad con fotos reales, tipografía y objetos reales (comprobante, recibo, sello) y mueve las cosas solo cuando algo cambia de estado.

**Regla de Jesús (8/12):** se puede combinar lo que funcione mejor, pero siempre debe haber algo que se vea **real** (fotos reales), no solo dibujado. El dibujo de las ventanas es un detalle de marca encima de lo real, nunca lo reemplaza.

---

## 1. Revisión de ChatGPT: qué tomo, qué ajusto y qué no

| # (imágenes) | Lo que señala | Veredicto | Qué hago |
|---|---|---|---|
| 16–17 | Los ✓ ámbar de «Igual al arriendo / A tiempo / Tu llave» parecen una autorización | **Tomo** | Las comparaciones se muestran como comparación (reportado vs. esperado, en texto), sin ✓ ámbar. El ✓ ámbar queda solo para «mes pagado». Junto al botón: «Mira en tu banco que el dinero llegó». Botón con estado «Aprobando…» y bloqueo de doble toque. |
| 18–20 | Hoja de rechazo alta con teclado; tras aprobar el comprobante sigue ocupando todo; zoom solo con pellizco | **Tomo** | Hoja desplazable; resultado compacto; botones + y − para el zoom (WCAG 2.5.1). |
| 49–53 | En el inicio del inquilino la foto y «Hola, Andrés» pesan más que el estado del pago | **Tomo** (prioridad 1) | El primer bloque es el mes, su estado y la acción. La foto real se mantiene, pero como franja, no como portada. |
| 53, 54–58 | «Rechazado» puede leerse como «vuelve a pagar»; «Pago enviado» parece una transferencia; el mes desaparece al revisar | **Tomo** | «Comprobante rechazado», «Comprobante enviado». El mes y el destinatario quedan fijos arriba durante todo el reporte. «Ver foto» y «Cambiar foto». |
| 54–57 | La salida manual aparece tarde | **Tomo** | «Escribir los datos a mano» visible desde que se adjunta la foto y durante la lectura. |
| 05–07 | Para llegar a «Revisar comprobantes» hay que atravesar un resumen contable | **Tomo y amplío** | El Inicio del arrendador se vuelve una **cola de tareas** con el resumen del mes compacto arriba (ver §4). |
| 08–10 | Íconos sin texto (calendario ambiguo); no queda claro a quién le toca al volver de WhatsApp | **Tomo** | Acciones con texto; al volver de WhatsApp se marca «Abierto en WhatsApp» y se señala el siguiente. |
| 11–13 | Párrafo repetido en las 3 pestañas; miniaturas genéricas; botón idéntico en cada tarjeta | **Tomo** | Filas tocables completas, sin párrafo, sin miniatura de documento. |
| 14–15, 29, 59 | No queda claro si las ventanas son un resumen o abren un mes | **Tomo** | Regla: la ventana grande se toca y abre el mes; la ventana pequeña es solo resumen y no se toca (§5). |
| 21–22 | «Ver como lista» se mueve; no se sabe si el desglose por inmueble usa el mismo periodo | **Tomo** | Selector Gráfico/Lista junto al de periodo; el desglose se titula con el rango real. |
| 23–25 | Detalle de inmueble y unidad parecen portal inmobiliario; «Crear contrato» parece otra unidad | **Tomo y ajusto** | Combinación: foto real del edificio arriba y, debajo, la **franja de unidades** (cada unidad es una ventana con su estado). Ya no es una rejilla de tarjetas con foto (§4). |
| 26–31 | «Cambiar o terminar» es lo más llamativo en todas las pestañas | **Tomo** | Pasa a acción secundaria. El resumen del contrato pasa a filas con divisores. |
| 32, 40, 48 | Cortes junto al pie fijo | **Tomo en parte** | Parte del corte fue de mis capturas de página completa, pero la regla vale: todo el contenido debe poder quedar por encima del pie. |
| 34–36 | «¿Quién va a vivir…?» no sirve para local o parqueadero; falta tipo de documento | **Ajusto** | La pregunta cambia según el tipo de unidad. Tipo de documento: ver §9. |
| 37–40 | Sugerido repetido; 14 opciones visibles a la vez; no se explica qué cubre el primer cobro | **Tomo** | Ver §6. El primer cobro se explica con la regla D-3 (§9). |
| 40–42 | No se ve cómo retomar un borrador; tras crear, la fachada pesa más que el código | **Tomo** | Fila «Continuar borrador · paso 3 de 6» en Contratos. El código es el protagonista del éxito. |
| 18 (semántica) | Ámbar, tinta, borde grueso y ✓ significan cosas distintas según la pantalla; ladrillo en «Cerrar sesión» | **Tomo** | Tabla única de señales (§5). «Cerrar sesión» neutro. |
| 43–44, 60–61 | Arreglos con demasiadas etiquetas; título y descripción repiten; fuga de gas como «urgente» que solo avisa al arrendador | **Tomo** | Una línea de estado; un solo distintivo («Urgente»). Si se marca urgente: aviso «¿Fuga de gas o alguien en peligro? Llama al 123 o a la línea de gas 164». |
| 45–48 | El asistente es la pantalla más de plantilla (chispa, vacío centrado, burbujas) | **Tomo** | Sin chispa ni vacío centrado: el asistente abre con 3 preguntas completas como filas y las respuestas son «fichas» con cifra, fecha y acción. En Cuenta, primero los datos. |
| 24 (accesibilidad) | Placeholders y numeral de la insignia con contraste bajo; botones de 42–45 px | **Tomo** | Todo texto, incluido el placeholder, a 4,5:1. Todo lo tocable a 48 dp reales. |
| Movimiento | Quitar la cascada de ventanas cada vez que se abre algo | **Tomo** | El movimiento se usa para explicar un cambio de estado (§7). |
| 01–04 | La bienvenida con historias de fotos es una fórmula; las 8 ventanitas del código parecen validar antes de tiempo | **Ajusto (decidido con Jesús)** | Se mantiene el **carrusel con fotos reales**, mejorado (§6, Acceso). Se quitan las ventanitas del código. |

**Lo que no tomo:**
- Cambiar la pregunta del inquilino a «¿Quién va a tomar en arriendo esta unidad?», porque es larga. Uso «¿Quién va a vivir en el Apto 301?» (vivienda) y «¿A quién le arriendas el Local 12?» (local o parqueadero).
- Cambiar la bienvenida por una escena dibujada: las fotos reales atraen más en la primera impresión (recomendación de los instructores de Jesús) y el dibujo ya se probó en la v2 sin convencer.

---

## 2. Lo que encontré yo (y ChatGPT no vio)

1. **El vocabulario de la v4 no coincide con el doc 1 (§5.15).** Los estados reales de un periodo son *Pagado, En revisión, Parcial, Por vencer y Vencido*. «Rechazado» no es un estado del periodo: es un estado del **comprobante**. Con un comprobante rechazado, el mes vuelve a «Vencido» o «Por pagar». En la v5:
   - Mes: **Pagado · En revisión · Parcial · Por pagar · Vencido · Fuera del contrato**. «Parcial» no existía en la v4 (ya diseñado en la ronda 1).
   - Comprobante: **Enviado · Aprobado · Rechazado · Reemplazado**.
2. **Los motivos de rechazo de la v4 no son los del doc 1 (§5.10, B-59).** La lista fija es: el monto no coincide, no se ve el pago, el comprobante es ilegible y otro. El mensaje es opcional (hasta 200 caracteres) y obligatorio con «otro». La v5 usa exactamente esa lista (ya aplicado en la ronda 1).
3. **Urgencia y estado de los arreglos.** En el doc 1 (§5.14) son Baja/Media/Alta y Pendiente/En proceso/Resuelto. En la app se muestran como «Urgente», «Pronto», «Puede esperar» y «Sin iniciar», «En arreglo», «Resuelto», con correspondencia 1 a 1.
4. **Faltan los estados de borde, y son de los primeros que delatan una plantilla.** Hay que diseñar:
   - **Conectando** (el servidor gratis tarda hasta 1 minuto, doc 1 §14);
   - **sin conexión** y **en cola** (reporte enviado cuando vuelva la señal);
   - **vacíos**: sin inmuebles, sin pagos por revisar, sin arreglos;
   - **error al leer el comprobante**.
5. **Los íconos de lista (estilo Lucide) aparecen en casi todas las filas.** Eso también es una seña de plantilla. Se quitan donde el texto basta.

---

## 3. Por qué se ve de plantilla (lo que encontré investigando)

- Las guías recientes sobre el «aspecto IA» coinciden en las mismas señas:
  - todo es una tarjeta igual;
  - cada pantalla tiene la misma composición;
  - espaciado uniforme sin ritmo;
  - componentes con su estilo por defecto;
  - estados de borde genéricos;
  - textos de relleno;
  - ninguna acción principal clara.
- La v4 tiene sobre todo las tres primeras.
- **El arreglo recomendado:** elegir la composición según la tarea (lista, decisión, asistente paso a paso, documento), dejar que un elemento domine, juntar lo relacionado y separar los grupos con más aire.
- **Movimiento:** quitar la animación decorativa y poner microinteracciones con propósito en la acción principal.
- **Cards vs. listas (NN/g):** las listas se escanean y comparan mejor y ocupan menos espacio. Las tarjetas sirven para agrupar contenido mixto.
- **Material 3 Expressive (Google):** la investigación muestra que color, forma, tamaño, movimiento y contención usados con intención mejoran el reconocimiento sin perder usabilidad.
- **Apps de referencia** (qué se toma de cada una):
  - Airbnb (rediseño 2025): texto debajo de la foto, no encima; profundidad y textura en vez de todo plano.
  - Monzo: pequeños «momentos mágicos» en acciones importantes → el sello PAGADO al aprobar.
  - Copilot Money (finalista Apple Design Award 2024): una cifra grande y calma, sin adornos que compitan.
  - CapWords (Apple Design Award 2025): una foto se vuelve objeto con animación → el comprobante como objeto.
- **Viabilidad en Expo SDK 58:**
  - Reanimated permite animar entradas, salidas y cambios de diseño, y respeta «reducir movimiento» del sistema;
  - expo-haptics da vibraciones de éxito y error.

Fuentes al final (§11).

---

## 4. Dirección v5: «Lo real, con marca»

Lo real primero (fotos reales de inmuebles y lugares, el comprobante como captura, el recibo, el sello) y, encima, los detalles propios de RentCheck:
- **Las ventanas:** marcan los meses y las unidades con su estado.
- **El cuaderno de cuentas:** las cifras en letra de máquina, las filas con divisores, el sello «PAGADO».

### Principios

**P1. Composición según la tarea.** Cada pantalla toma uno de estos 7 arquetipos. Ninguna toma el «bloque oscuro + tarjetas» por defecto.

| Arquetipo | Pantallas | Cómo se ve |
|---|---|---|
| Cola de tareas | Inicio arrendador, Pagos › Por revisar, Arreglos | Lista densa, una fila = una tarea, numeradas en letra de máquina. Arriba, el resumen del mes compacto. |
| Mesa de decisión | Revisar comprobante, Acción legal | El objeto (comprobante o contrato) sobre fondo tinta como una mesa. Debajo, la comparación y una sola acción. |
| Cuaderno (libro) | Pagos de un contrato, Mis pagos, Ingresos | Filas con divisores, cifras en Plex Mono alineadas a la derecha, ventanas como margen del cuaderno. Sin tarjetas. |
| Foto + unidades | Inmuebles, Inmueble | Foto real grande para reconocer el inmueble. En el detalle, debajo de la foto, la franja de unidades como ventanas tocables con su estado. |
| Paso a paso | Contrato nuevo, Reportar pago | Una pregunta, respuestas grandes, pie fijo, el resumen de lo elegido arriba. |
| Documento | Contrato | Se ve como un documento: título, partes, cláusulas clave en filas. «Cambiar o terminar» al final, como acción secundaria. |
| Estado personal | Inicio inquilino | Franja con la foto real de su vivienda y, debajo, una sola frase grande del estado («Diciembre está en revisión») y la siguiente acción. |

**P2. Menos contenedores.** Tarjeta solo donde hay una decisión o un objeto (comprobante, recibo, código). Lo demás va en filas con divisores finos y aire entre grupos. Se usan menos chips: solo para estados.

**P3. La tipografía como estructura.**
- Bricolage Grotesque en escala grande para la cifra o la frase dominante (una por pantalla).
- Manrope para leer.
- **IBM Plex Mono para cifras, fechas, numeración y cejas.** Da el aire de cuaderno y alinea los números en columna.
- Títulos alineados a la izquierda, nada centrado salvo los éxitos.

**P4. La ventana con reglas claras.**
- Ventana grande y tocable: abre un mes o una unidad.
- Ventana pequeña: solo resumen, no se toca.
- La fachada animada de ventanas solo aparece en «Conectando» y en los vacíos. Nunca reemplaza una foto real.

**P5. Objetos reales en lugar de tarjetas.**
- El comprobante se ve como la captura de pantalla que manda el inquilino, inclinada sobre la mesa.
- El recibo es de papel con borde troquelado.
- Al aprobar, cae un **sello «PAGADO»** (o «ABONO» si es parcial) sobre el recibo; al rechazar, un sello «RECHAZADO» sobre el comprobante.
- La llave Bre-B del arrendador se ve como una tarjeta para copiar.

**P6. Movimiento solo cuando algo cambia** (§7). Nada de entradas escalonadas cada vez que se abre una pantalla. Vibración de éxito al aprobar y al enviar, de advertencia al rechazar.

**P7. Una acción principal por pantalla.** Botón tinta (o ámbar en el inquilino); lo demás en texto o con contorno.

**P8. Estados de borde diseñados con el mismo cuidado** (vacío, cargando, conectando, sin conexión, error).

**P9. Voz.** Frases concretas con nombre, mes y monto. Prohibidas frases genéricas tipo «Gestiona tus arriendos fácilmente».

---

## 5. Tabla única de señales (no se reutiliza ninguna para otra cosa)

| Señal | Significado único |
|---|---|
| Ventana ámbar con ✓ | Mes pagado (y nada más) |
| Ventana rayada | Mes en revisión |
| Ventana mitad ámbar | Mes parcial |
| Ventana con contorno | Mes por pagar |
| Ventana ladrillo con «!» | Mes vencido |
| Ventana punteada | Fuera del contrato; en una unidad, sin inquilino |
| Radio marcado (círculo lleno) | Opción elegida en una lista |
| Segmento con fondo tinta | Pestaña o filtro activo |
| Píldora ámbar en la barra inferior | Sección actual |
| Distintivo tinta con texto ámbar «Urgente» | Arreglo urgente |
| Ladrillo | Vencido, comprobante rechazado y acciones con efecto legal. No se usa para «Cerrar sesión» ni para «Salir sin guardar» (estos van en neutro) |
| Comparación «Reportado / Esperado» en texto | Datos leídos del comprobante (sin ✓) |
| Tinta de sello #8A5A00 | Sellos PAGADO y ABONO sobre papel |

---

## 6. Cambios por pantalla

**Acceso**
- **Bienvenida (decidido):** carrusel de fotos reales, mejorado:
  - fotos de lugares reales que se sientan de Colombia (edificios, apartamentos, llaves, una entrega de llaves), sin personas posando;
  - avanza solo, pero se puede pasar con el dedo y pausar con un toque;
  - el indicador de avance son ventanitas que se encienden (el detalle de marca va encima de lo real);
  - las dos entradas con el mismo peso visual: «Arriendo mis inmuebles» y «Tengo un código de mi arrendador».
- Ingreso con código: el campo y «Pegar código» van primero. Las ventanitas desaparecen y solo hay validación cuando el servidor confirma.

**Inicio del arrendador (cola de tareas)** — *hecho en la ronda 1*
- Arriba, sobre tinta con la foto real de un edificio de noche muy atenuada: la cifra aprobada del mes, lo esperado y una barra de tres tramos con «En revisión» y «Sin reportar» en una línea.
- Debajo, «Por hacer» numerado: revisar 2 comprobantes (miniatura de dos capturas), cobrar a 3 personas (ventanas vencidas), arreglo urgente. Cada fila abre su tarea.
- Inmuebles al final: fotos reales con el texto debajo y una fila de ventanitas por unidad.

**Cobrar**
- Lista densa por persona con acciones de texto: «Escribir», «Llamar», «Ver pagos».
- Al volver de WhatsApp: «Abierto en WhatsApp ✓» y la siguiente persona resaltada.

**Pagos**
- Por revisar: una fila por comprobante (persona, mes, monto) y la fila entera se toca.
- Por inquilino: estado en texto más ventanas pequeñas de resumen.
- Sin párrafo introductorio.

**Revisar comprobante (mesa de decisión)** — *hecho en la ronda 1*
- Arriba, la captura inclinada sobre fondo tinta, con «Ampliar» (botones + y −).
- Debajo: Reportado / Esperado en dos columnas, una frase de comparación (o «Faltan $ 300.000; si apruebas, queda pagado en parte»), fecha y destino en una línea, el aviso «Mira en tu banco que el dinero llegó» y los botones «Rechazar | Aprobar pago».
- Aprobando: botón con giro y «Aprobando…». Aprobado: recibo de papel con sello PAGADO (o ABONO), la ventana del mes cambia y aparece «Siguiente: Natalia · enero».
- Rechazo: hoja con los 4 motivos del doc 1, contador 0/200 y mensaje obligatorio con «Otro motivo». Rechazado: sello RECHAZADO sobre la captura y el mes vuelve a vencido.

**Pagos de un contrato, Mis pagos e Ingresos (cuaderno)**
- Filas por mes: ventana al margen, mes, estado, monto en Plex Mono alineado y «Recibo».
- La ventana del mes elegido se resalta y el detalle cambia en el sitio.
- Los adelantos de otro año aparecen si existen.
- Ingresos: selector «Gráfico / Lista» junto al periodo, y el desglose titulado con el rango.

**Inmuebles e Inmueble (foto + unidades)**
- Inmuebles: fotos reales grandes, porque sirven para reconocer.
- Inmueble: la foto real del edificio arriba y, debajo, la **franja de unidades**: cada unidad es una ventana con su nombre y su estado. Al tocar una ventana se abre la unidad. Reemplaza la rejilla de tarjetas con foto.
- La unidad libre muestra «Crear contrato» dentro de su ficha.

**Unidad**
- La foto real baja a una franja.
- Primero el saldo y la acción, luego el contrato y los arreglos.

**Contratos y Contrato (documento)**
- Fila «Continuar borrador».
- El detalle se ve como documento: partes, arriendo, día de pago, vigencia y cláusulas en filas.
- «Cambiar o terminar» como botón con contorno al final.
- Pestañas sin la acción encima.

**Acción legal**
- La casilla de acuerdo pegada al botón, ambos siempre visibles.
- El texto obligatorio de la Ley 820, igual que en la v4.

**Contrato nuevo**
- Pregunta según el tipo de unidad. Tipo de documento marcado «necesita backend».
- Monto: «Usar valor sugerido» solo si se cambió.
- Fechas: inicio, duración, día y primer cobro visibles; las opciones completas en sus selectores. El primer cobro se explica en una línea: «Se cobra el arriendo completo de enero el 5 de enero».
- Revisión: muestra qué se crea y cuándo empieza ANTES del botón. El acordeón se llama «Garantías y condiciones».
- Éxito: la tarjeta-llave con el código protagonista, «Enviar por WhatsApp» y la vigencia de 7 días.

**Arreglos (los dos roles)**
- Asunto, unidad y una línea de estado; si el inquilino envió foto, se muestra la foto real.
- Solo el distintivo «Urgente», con el aviso de emergencias (123 y 164 para gas).
- Detalle sin repetir el texto.
- El inquilino ve «Enviado · sin iniciar».

**Asistente**
- Sin chispa ni vacío centrado.
- Abre con 3 preguntas completas como filas.
- Respuestas como fichas con cifra, fecha de corte y acción. La fuente legal va junto a la frase legal.

**Cuenta**
- Orden: perfil, dónde te pagan, seguridad, privacidad e IA, herramientas.
- «Cerrar sesión» neutro.

**Inicio del inquilino (estado personal)** — *hecho en la ronda 1*
- Franja con la foto real de su vivienda; debajo, una ventana grande con el estado y una frase de 31 px.
- 6 estados: en revisión (miniatura de lo que envió), por pagar y vencido (1. tarjeta de la llave Bre-B con «Copiar»; 2. «Enviar comprobante»), pagado (recibo con sello y «Descargar recibo»), parcial (lo que falta y la llave) y comprobante rechazado (motivo y mensaje de Rodrigo, «revisa en tu banco», «Enviar otro comprobante»).
- Debajo, «Tu cuaderno de pagos» con los últimos 4 meses y la fila del contrato.

**Reportar pago**
- Barra fija «Comprobante de diciembre · para Rodrigo» en todos los pasos.
- «Escribir a mano» desde el principio; «Ver foto» y «Cambiar foto».
- Éxito: «Comprobante enviado» y «Ver mi reporte».

**Estados de borde nuevos** — *definidos en la hoja de sistema*
- Conectando: la fachada de ventanas encendiéndose, con «Despertando el servidor. Puede tardar hasta un minuto».
- Sin conexión: barra y reporte en cola.
- Vacíos de inmuebles, pagos y arreglos.

---

## 7. Movimiento (microinteracciones, viables con Reanimated y expo-haptics)

1. **Aprobar.** El botón pasa a «Aprobando…»; al confirmar, la ventana del mes pasa de rayada a ámbar con ✓ en el mismo sitio y cae el sello «PAGADO» sobre el recibo, con vibración de éxito. Luego aparece «Siguiente».
2. **Cambiar de mes en el cuaderno.** El resaltado se desliza a la ventana elegida y el detalle cambia con un fundido corto. Los montos aparecen completos (sin conteo).
3. **Leer el comprobante.** La foto se queda en su sitio y se reduce a miniatura cuando aparecen los campos. Una sola pasada de luz al empezar; si tarda, «Leyendo…» y «Escribir a mano».
4. **Avanzar en el contrato.** El encabezado queda fijo; solo avanza el tramo del progreso y el contenido se desliza. Si se entra desde un lápiz de la revisión, al guardar vuelve a esa fila con el valor resaltado un instante.
5. **Hojas.** Suben desde la acción que las abrió; el foco va a su título y vuelve al botón al cerrar.
6. **Bienvenida.** Las fotos cambian con un fundido y un leve acercamiento; la ventanita del indicador se enciende al pasar cada foto.
7. **Conectando.** Las ventanas de la fachada se encienden una a una mientras el servidor despierta; es la única cascada que queda.

Con «reducir movimiento», todo llega a su estado final sin animar (Reanimated lo hace por defecto) y el carrusel no avanza solo.

---

## 8. Lo que se queda de la v4 (no se toca)

- El carrusel de bienvenida con fotos reales (mejorado).
- La ventana como mes y su historial consultable.
- Las cifras grandes en Bricolage sobre tinta, donde son la respuesta de la pantalla.
- La barra fija de pestañas con nombre y el «crear» en contexto.
- Las confirmaciones con botón y consecuencia explicada.
- Las instrucciones concretas al inquilino («Transfiere a Rodrigo», «Enviar comprobante»).
- La paleta: tinta, crema, ámbar y ladrillo (más papel #FFFDF8 y tinta de sello #8A5A00).

---

## 9. Decisiones

1. **Bienvenida: DECIDIDA (8/12).** Carrusel de fotos reales mejorado (§6). Jesús descartó la escena dibujada: ya estaba en la v2 y las fotos reales atraen más.
2. **Primer cobro: DECIDIDA (8/12, Jesús aceptó la recomendación).** Sin prorrateo: el primer periodo cobra el arriendo completo el primer día de pago igual o posterior al inicio (D-3). El diseño lo dice así.
3. **Tipo de documento del inquilino: DECIDIDA (8/12, Jesús aceptó la recomendación).** Se diseña (CC, CE, pasaporte), marcado como pendiente de backend (plan técnico §3.5 punto 7).

---

## 10. Cómo se hace la v5 y dónde va

1. **Ronda 1 (publicada el 8/12):** hoja de sistema (`V5Sistema`) + 3 pantallas ancla: `V5InicioArrendador`, `V5RevisarComprobante` (estados revisar, aprobando, aprobado, rechazo, rechazado, ampliado; caso «coincide» o «parcial») y `V5InicioInquilino` (6 estados). Página «Rediseño v5».
2. **Jesús revisa** esas 3. Si la dirección no convence, se corrige aquí, antes de replicarla.
3. **Ronda 2 (publicada el 8/12):** las 19 pantallas restantes, en filas como la v4:
   - Acceso: `V5Bienvenida`, `V5Ingreso`.
   - Arrendador · el día a día: `V5InicioArrendador`, `V5Cobrar`, `V5Pagos`, `V5PagosContrato`, `V5RevisarComprobante`, `V5Ingresos`.
   - Inmuebles y contratos: `V5Inmuebles`, `V5Inmueble`, `V5Unidad`, `V5Contratos`, `V5Contrato`, `V5AccionLegal`, `V5NuevoContrato`.
   - Arreglos, asistente y cuenta: `V5Arreglos`, `V5Asistente`, `V5Cuenta`.
   - Inquilino: `V5InicioInquilino`, `V5ReportarPago`, `V5MisPagos`, `V5ArreglosInquilino`.
   - Las pantallas con varios casos tienen un ajuste en el panel del lienzo (pestaña, paso, estado, pantalla, unidad, detalle).
4. **Revisión externa opcional:** nuevo paquete para ChatGPT.
5. **Plan de implementación** para Claude Code por entregas.
6. **Prueba en el celular real** (Infinix): teclado, letra ampliada, TalkBack y pie fijo.

Nota técnica: las capturas se revisaron con un renderizador propio, no con el visor real del lienzo.

### 10.1 Decisiones tomadas al construir la ronda 2 (revisables)

- **Edificio (`V5Inmueble`):** la franja de unidades se ordenó **por pisos** (piso 3 arriba, piso 1 abajo), cada unidad como ventana tocable; la ficha de la unidad elegida cambia en el sitio. La unidad libre (Apto 301) muestra «Continuar contrato · paso 3 de 6» porque tiene borrador.
- **Contrato nuevo:** el progreso son 6 ventanitas (hechas en ámbar, la actual en tinta). La explicación del primer cobro va en un bloque tinta: «Primer cobro: 5 de enero de 2027, $ 1.450.000. Se cobra el arriendo completo, sin dividir por días».
- **Reportar pago:** «Escribir los datos yo» es una casilla desde el primer paso (la foto no pasa por la IA) y un enlace durante la lectura. Las comparaciones son frases («Es igual a tu arriendo de diciembre»), sin ✓.
- **Cuenta:** quedó perfil → dónde te pagan → herramientas → datos y seguridad → privacidad e IA. Cambia el orden de §6 porque herramientas (arreglos, ingresos, asistente) es a lo que más se entra; se puede volver al orden de §6.
- **Bienvenida:** los botones dicen «Soy arrendador · Tengo inmuebles» y «Soy inquilino · Tengo un código». Las fotos del carrusel son de ejemplo; antes de implementar conviene cambiarlas por fotos propias de Bogotá o Medellín (con permiso de uso).
- **Estados de borde:** están definidos en la hoja de sistema (Conectando, sin conexión, vacíos), no como pantallas aparte.

### 10.2 Lo que pide backend antes de implementar (revisar contra el doc 2)

- Tipo de documento del inquilino (CC, CE, pasaporte).
- Estado Parcial del periodo y sello ABONO.
- Rechazo con motivo de lista fija y mensaje ≤ 200 caracteres (B-59).
- Fecha y hora de corte en las respuestas del asistente.
- «Descargar mis datos» en Cuenta (nuevo en la v5).

---

## 11. Fuentes

- SaaS UI Design, «Why Your SaaS UI Looks AI-Generated»: https://www.saasui.design/blog/saas-ui-looks-ai-generated
- Kosta Canatselis, «Spot the Slop»: https://world.hey.com/kostac/spot-the-slop-a-ui-designer-s-guide-to-fixing-ai-defaults-4c448c9c
- NN/g, Cards component: https://www.nngroup.com/articles/cards-component/ · Card vs. List view: https://www.nngroup.com/videos/card-view-vs-list-view/
- Google Design, Material 3 Expressive research: https://design.google/library/expressive-material-design-google-research
- Airbnb, 2025 Summer Release: https://news.airbnb.com/en-uk/2025-summer-release-now-you-can-airbnb-more-than-an-airbnb
- Monzo, «How we design magic moments»: https://monzo.com/blog/2022/11/04/how-we-design-magic-moments-at-monzo
- Copilot Money (Apple Design Award finalist 2024): https://developer.apple.com/articles/copilot-money
- Apple Design Awards 2025: https://developer.apple.com/design/awards/2025/
- W3C, WCAG 2.5.1 Pointer Gestures: https://www.w3.org/WAI/WCAG22/Understanding/pointer-gestures · 1.4.3 Contrast (incluye placeholder): https://www.w3.org/TR/2016/NOTE-UNDERSTANDING-WCAG20-20161007/visual-audio-contrast-contrast.html
- Reanimated, accesibilidad y reducir movimiento: https://docs.swmansion.com/react-native-reanimated/docs/guides/accessibility
- Expo Haptics (SDK 58): https://docs.expo.dev/versions/v58.0.0/sdk/haptics/
- Alcaldía de Bogotá, fugas de gas (123): https://bogota.gov.co/mi-ciudad/seguridad/recomendaciones-para-evitar-fugas-y-explosiones-por-gas-natural-bogota · Vanti, línea 164: https://bogota.gov.co/servicios/entidad/vanti-sa-esp
