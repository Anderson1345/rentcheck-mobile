# EA2 — Inventario: dónde quedó cada función

Parte de `EA1C-inventario.md` (códigos A, I, E y S). Comprobado contra el código al cerrar B9 y otra vez al cerrar B10: se compararon las pantallas de
`app/` con las de `feat/ea1-etapas-1-3`. **Ninguna ruta se borró y ninguna función falta**; solo hay nuevas.

**Atajo:** Inicio → «Busca o pregunta algo» encuentra también todo lo nuevo, sin internet.

## 1. Lo que ya existía y cambió de sitio o de contenido

Todo lo que no está en esta tabla sigue igual que en `EA1C-inventario.md`.

| Cód. | Función | Qué cambió |
|---|---|---|
| A-02, A-06 a A-10 | Inicio y «Lo que te toca» | Suman cuotas vencidas, acuerdos y cobros por responder, uno por uno |
| A-18, A-23, A-74 | Los pagos de una persona | Al final, «Otros cobros y acuerdos»; arriba, una franja si hay algo vigente o por responder. Un mes en acuerdo dice «En acuerdo» |
| A-24 a A-27 | Cobrar por WhatsApp y llamar | Igual, y queda anotado que se abrió. Con una cuota vencida se habla de la cuota. «Proponerle un acuerdo», si el servidor lo deja |
| A-42 | Ingresos de 12 meses | Se comparan con los 12 anteriores si el servidor lo manda |
| A-54 | Unidad libre | Cuarta puerta: **Historia**. Los arreglos pendientes pasaron a una franja |
| A-57, historia | Historia del lugar | Con todos sus arriendos: `/inmueble/[id]/unidad/[unidadId]/historia` |
| A-58 a A-60 | Arreglos y un arreglo | Título propio, visita, costo, quién lo arregló, notas, fotos, factura, y quién paga |
| A-75 | Recibo | Uno anulado también se descarga |
| A-77 | Paz y salvo | Suma pedir que se anule. El completo pide los juegos de llaves |
| A-78 | Fotos de entrega | Igual, con «Revisar y enviar», cómo va el acta y comparar |
| A-79 y Papeles | Contrato → Papeles | Cuatro puertas: Hoja para la empresa, Paz y salvo, Todo en un PDF y Cartas guardadas; el código, debajo |
| I-02 | El mes que manda | Igual. Si algo espera respuesta va primero, y el mes queda en una franja con su misma acción |
| I-07, I-12, I-13 | Meses y lo que falta | Lo que toca pagar trae el descuento. «Otros cobros y acuerdos» al final |
| I-16 | Fotos de entrega y paz y salvo | Suman el acta, comparar y responder si piden anular el paz y salvo |
| I-19, I-20 | Arreglos | «¿Quedó bien?», notas y fotos propias, y pedir un descuento |
| E-01 a E-07 | Crear cuenta | La política va en la misma petición; la puerta queda para cuentas viejas y versiones nuevas |
| Enlaces, ficha | Crear | Con su clave: repetir no crea otro |
| `/contrato/existente` | Registrar uno que ya existe | Igual; su formulario sirve también para tomar una invitación |

Cuenta de quien vive ahí, **sin contrato**: las puertas son Tengo un código, Llevar mi arriendo, Mi perfil y Mis datos; Avisos queda debajo,
en texto subrayado. Con contrato sigue igual.

## 2. Lo nuevo de quien arrienda

| Función | Dónde se entra | Ruta |
|---|---|---|
| Anotar un arreglo propio o de palabra | Arreglos, botón de borde; la búsqueda | `/mantenimiento/nuevo` |
| Visita, título, costo y quién lo arregla | Un arreglo → «Cambiar los datos del arreglo» | `/mantenimiento/[id]/datos` |
| Nota, foto o factura | Un arreglo → «Agregar una nota, foto o factura» | `/mantenimiento/[id]/agregar` |
| Terminarlo con foto, factura y costo | Un arreglo → «Ya quedó» | `/mantenimiento/[id]/como-quedo` |
| Proponer que pague una parte | Al terminar, o en el arreglo | `/mantenimiento/[id]/proponer` |
| Responder un descuento, retirar, quitar lo que falta | Un arreglo; Inicio | `/mantenimiento/[id]/cobro` |
| Otros cobros, saldo de antes y descuentos por venir | Los pagos de esa persona, al final | `/contrato/[id]/otros-cobros` |
| Armar y enviar la entrega o la devolución | Contrato → Fotos de entrega | `/contrato/[id]/entrega` |
| El acta, sus notas, versiones y PDF | Contrato → Fotos de entrega | `/contrato/[id]/acta` |
| Comparar antes y después | Contrato → Fotos de entrega; el acta | `/contrato/[id]/comparar` |
| Proponer, cambiar o contestar un acuerdo | Cobrar; los pagos de esa persona; Inicio | `/contrato/[id]/proponer-acuerdo`, `/contrato/[id]/acuerdo` |
| Todo en un PDF o ZIP | Contrato → Papeles | `/contrato/[id]/expediente` |
| Cartas guardadas | Contrato → Papeles; la hoja para la empresa | `/contrato/[id]/{cartas,carta,guardar-carta}` |
| Pedir que se anule un paz y salvo | Dentro del paz y salvo; el error que lo nombra | `/contrato/[id]/anular-paz` |
| Tomar una invitación | Contratos → Nuevo contrato; Inicio de la cuenta nueva | `/invitacion` |
| Las invitaciones que tomó | Al enviarla; el aviso; la búsqueda | `/invitaciones` |

## 3. Lo nuevo de quien vive ahí

| Función | Dónde se entra | Ruta |
|---|---|---|
| Varios pagos anotados, de una vez | Inicio | `/mi-contrato/[id]/pagos-anotados` |
| «¿Quedó bien?» y «Sigue dañado» | Un arreglo; Inicio | `/solicitud/[id]`, `/solicitud/[id]/sigue` |
| Nota o foto propia | Un arreglo → «Agregar una nota o una foto» | `/solicitud/[id]/agregar` |
| Lo pagué y pido descuento | Un arreglo | `/solicitud/[id]/descuento` |
| Aceptar o no una parte de un arreglo, y pagarla | Un arreglo; Inicio; Otros cobros | `/solicitud/[id]/cobro`, `/mi-contrato/[id]/abonar` |
| Otros cobros y descuentos por venir | Mis pagos, al final | `/mi-contrato/[id]/otros-cobros` |
| Responder la entrega o la devolución | Contrato → Fotos de entrega; Inicio | `/mi-contrato/[id]/acta` |
| Comparar antes y después | Contrato → Fotos de entrega | `/mi-contrato/[id]/comparar` |
| Proponer, responder y pagar un acuerdo | Mis pagos; Inicio | `/mi-contrato/[id]/{proponer-acuerdo,acuerdo}` |
| Todo en un PDF y Cartas guardadas | Contrato, en texto subrayado | `/mi-contrato/[id]/{expediente,cartas,carta,guardar-carta}` |
| Responder si se anula el paz y salvo | Su paz y salvo; Inicio | `/mi-contrato/[id]/anular-paz` |
| Llevar mi arriendo sin código | Inicio sin contrato; Cuenta → «Llevar mi arriendo» (con contrato, «Lo que llevas tú») | `/mis-arriendos`, `/mi-arriendo/nuevo` |
| El mes que toca, los meses y anotar un pago | Inicio, Mis pagos (o «Lo que llevas tú») | `/mi-arriendo/[id]`, `…/{pagos,mes,pago}` |
| Arreglos y fotos propias | Inicio propio | `/mi-arriendo/[id]/{danos,dano,fotos}` |
| Corregir, dejar de llevarlo y PDF | Inicio propio, al final | `/mi-arriendo/[id]/editar` |
| Invitar a quien arrienda | Inicio propio → Invitar | `/mi-arriendo/[id]/invitar` |
| Decir si es quien te arrienda | Inicio; el aviso | `/mi-arriendo/[id]/quien-arrienda` |

## 4. Límites
- Ninguna sección pasa de cuatro puertas (la única excepción sigue siendo «¿Qué quieres hacer?»).
- Lo más lejos de una pestaña son cuatro toques: Contratos → un contrato → Papeles → Cartas guardadas → una carta. Está también en la búsqueda.
- Toda foto que se sube pasa por la compresión de siempre (`prepararFoto`), también la de actas, cartas y facturas.
