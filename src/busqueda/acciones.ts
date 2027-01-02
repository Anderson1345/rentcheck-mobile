// Todo lo que se puede hacer, en una sola tabla: «¿Qué quieres hacer?», el buscador y «¿De quién?» salen de aquí. Es un
// índice: cada una lleva a la pantalla de siempre. Si a un arriendo no se le puede hacer, lo explica esa pantalla.
import type { Href } from 'expo-router';

import type { ContratoResumen } from '../api/contratos';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import {
  RUTA_GUARDADOS,
  RUTA_MENSAJES,
  RUTA_MIS_ANUNCIOS,
  RUTA_MIS_BUSQUEDAS,
  RUTA_PESTANA_BUSCAR,
  rutaBloqueados,
  rutaInteresados,
  rutaPublicar,
} from '../portal/rutas';

export type ClaveMomento = 'pagos' | 'arrendar' | 'arreglos' | 'recibos' | 'cambiar' | 'salir';

export const MOMENTOS: readonly { clave: ClaveMomento; titulo: string; dibujo: NombreDibujo }[] = [
  { clave: 'pagos', titulo: 'Recibir pagos', dibujo: 'billetes' },
  { clave: 'arrendar', titulo: 'Arrendar un lugar', dibujo: 'letrero' },
  { clave: 'arreglos', titulo: 'Arreglar algo', dibujo: 'herramientas' },
  { clave: 'recibos', titulo: 'Agua, luz y gas', dibujo: 'grifo' },
  { clave: 'cambiar', titulo: 'Cambiar un contrato', dibujo: 'calendario' },
  { clave: 'salir', titulo: 'Cuando alguien se va', dibujo: 'caja' },
];

export interface DondeEs {
  contratoId: string;
  inmuebleId: string;
  unidadId: string;
}

interface Base {
  clave: string;
  nombre: string;
  dibujo: NombreDibujo;
  /** Cómo lo llama la gente. Sin tildes ni mayúsculas da igual. */
  palabras: string;
  /** Solo sale con el portal activo (R32). */
  delPortal?: true;
}

/** Sin portal, las de siempre. */
export const queSePueden = <A extends Base>(acciones: readonly A[], portal: boolean): A[] =>
  acciones.filter((a) => portal || !a.delPortal);

export type AccionArrendador = Base & {
  /** Sin momento, solo se encuentra buscando. */
  momento?: ClaveMomento;
} & (
    | { necesita: null; ruta: Href }
    | {
        necesita: 'arriendo';
        ruta: (donde: DondeEs) => Href;
        /** De quiénes se ofrece; sin ella, de los arriendos vigentes. */
        aplica?: (contrato: ContratoResumen) => boolean;
        /** Cuando no hay de quién. */
        sinNadie?: string;
      }
    | { necesita: 'inmueble'; ruta: (inmuebleId: string) => Href }
    /** Cualquier unidad, primero las libres. */
    | { necesita: 'lugar'; ruta: (donde: Omit<DondeEs, 'contratoId'>) => Href }
  );

export interface AccionInquilino extends Base {
  /** Una de las seis puertas. Sin ella, solo se encuentra buscando. */
  puerta: boolean;
  /** `null`: no depende de un arriendo. */
  ruta: Href | ((contratoId: string) => Href);
}

const h = (pathname: string, params?: Record<string, string>) => ({ pathname, params }) as unknown as Href;
const deContrato =
  (pantalla: string) =>
  ({ contratoId }: DondeEs) =>
    h(`/contrato/[id]${pantalla}`, { id: contratoId });
const deUnidad =
  (pantalla: string) =>
  ({ inmuebleId, unidadId }: DondeEs) =>
    h(`/inmueble/[id]/unidad/[unidadId]${pantalla}`, { id: inmuebleId, unidadId });

export const vigente = ({ estado }: Pick<ContratoResumen, 'estado'>) =>
  estado === 'ACTIVO' || estado === 'PROXIMO_A_VENCER';
const conRegistro = ({ estado }: ContratoResumen) => estado !== 'CANCELADO';

export const ACCIONES: readonly AccionArrendador[] = [
  {
    clave: 'anotar',
    momento: 'pagos',
    nombre: 'Anotar un pago',
    dibujo: 'billetes',
    palabras: 'plata abono efectivo pagó recibo transferencia me pagaron',
    necesita: null,
    ruta: h('/me-pago'),
  },
  {
    clave: 'cobrar',
    momento: 'pagos',
    nombre: 'Cobrar',
    dibujo: 'calendario_x',
    palabras: 'quién debe deuda mora recordar atrasado no paga recordatorio',
    necesita: 'arriendo',
    aplica: (c) => c.estado_pago === 'EN_MORA',
    sinNadie: 'Nadie te debe',
    ruta: ({ contratoId }) => h('/cobrar', { contratoId }),
  },
  {
    clave: 'acuerdo',
    momento: 'pagos',
    nombre: 'Pagar en cuotas',
    dibujo: 'calendario',
    palabras: 'acuerdo de pago plazos cuotas dividir deuda no alcanza a pagar refinanciar',
    necesita: 'arriendo',
    // Con un acuerdo al día nadie está en mora, y el saldo de antes o un arreglo también se dividen.
    aplica: conRegistro,
    ruta: deContrato('/acuerdo'),
  },
  {
    clave: 'recibido',
    momento: 'pagos',
    nombre: 'Ver lo recibido',
    dibujo: 'grafica',
    palabras: 'ganancia total cuánto llegó reporte ingresos recaudo año',
    necesita: null,
    ruta: h('/ingresos'),
  },
  {
    clave: 'inmueble',
    momento: 'arrendar',
    nombre: 'Agregar un inmueble',
    dibujo: 'edificio',
    palabras: 'edificio casa apartamento nuevo local propiedad',
    necesita: null,
    ruta: h('/inmueble/nuevo'),
  },
  {
    clave: 'nuevo',
    momento: 'arrendar',
    nombre: 'Nuevo contrato',
    dibujo: 'contrato',
    palabras: 'arrendar inquilino hacer firmar',
    necesita: null,
    ruta: h('/contrato/nuevo'),
  },
  {
    clave: 'existente',
    momento: 'arrendar',
    nombre: 'Ya le arriendo a alguien',
    dibujo: 'llave',
    palabras: 'registrar arriendo viejo de palabra ya vive alguien inquilino',
    necesita: null,
    ruta: h('/contrato/existente'),
  },
  {
    clave: 'invitacion',
    momento: 'arrendar',
    nombre: 'Me mandaron una invitación',
    dibujo: 'sobre',
    palabras: 'enlace código invitó inquilino llevar su arriendo aceptar pagos',
    necesita: null,
    ruta: h('/invitacion'),
  },
  {
    clave: 'invitaciones',
    nombre: 'Invitaciones que tomaste',
    dibujo: 'sobre',
    palabras: 'enlace código respondió esperando inquilino',
    necesita: null,
    ruta: h('/invitaciones'),
  },
  {
    clave: 'arreglos',
    momento: 'arreglos',
    nombre: 'Ver los pendientes',
    dibujo: 'herramientas',
    palabras: 'daño humedad urgente arreglo se dañó gotea reparar visita costó quién paga descuento',
    necesita: null,
    ruta: h('/mantenimiento'),
  },
  {
    clave: 'anotar-arreglo',
    momento: 'arreglos',
    nombre: 'Anotar un arreglo',
    dibujo: 'lapiz',
    palabras: 'daño de palabra factura del plomero cuánto costó ya lo arreglé reparación gasto',
    necesita: null,
    ruta: h('/mantenimiento/nuevo'),
  },
  {
    clave: 'terminados',
    momento: 'arreglos',
    nombre: 'Ver los terminados',
    dibujo: 'calendario_ok',
    palabras: 'daño listo arreglo arreglado reparado',
    necesita: null,
    ruta: h('/mantenimiento/terminados'),
  },
  {
    clave: 'repartir',
    momento: 'recibos',
    nombre: 'Repartir un recibo',
    dibujo: 'factura',
    palabras: 'agua luz gas internet factura dividir servicios',
    necesita: 'inmueble',
    ruta: (id) => h('/inmueble/[id]/compartidos', { id }),
  },
  {
    clave: 'servicios',
    momento: 'recibos',
    nombre: 'Quién paga cada cosa',
    dibujo: 'grifo',
    palabras: 'agua luz gas internet servicios administración',
    necesita: 'arriendo',
    ruta: deUnidad('/servicios'),
  },
  {
    clave: 'empresa',
    momento: 'recibos',
    nombre: 'Hoja para la empresa',
    dibujo: 'sobre',
    palabras: 'agua luz gas acueducto servicios carta',
    necesita: 'arriendo',
    aplica: (c) => vigente(c) && c.tipo_plantilla === 'VIVIENDA_URBANA_LEY_820',
    sinNadie: 'Solo sirve para vivienda',
    ruta: deContrato('/hoja-empresa'),
  },
  {
    clave: 'subir',
    momento: 'cambiar',
    nombre: 'Subir el arriendo',
    dibujo: 'subir',
    palabras: 'aumento ipc incremento canon valor',
    necesita: 'arriendo',
    ruta: deContrato('/incremento'),
  },
  {
    clave: 'alargar',
    momento: 'cambiar',
    nombre: 'Alargarlo',
    dibujo: 'calendario',
    palabras: 'contrato renovar prórroga más tiempo meses',
    necesita: 'arriendo',
    ruta: deContrato('/prorroga'),
  },
  {
    clave: 'corregir',
    momento: 'cambiar',
    nombre: 'Corregir un dato',
    dibujo: 'lapiz',
    palabras: 'error cédula nombre fecha celular contrato equivocado',
    necesita: 'arriendo',
    aplica: (c) => vigente(c) || c.estado === 'PROGRAMADO',
    ruta: deContrato('/corregir'),
  },
  {
    clave: 'terminar',
    momento: 'salir',
    nombre: 'Terminar el contrato',
    dibujo: 'calendario_x',
    palabras: 'sacar inquilino acabar desocupar cancelar se va no renovar entregar',
    necesita: 'arriendo',
    ruta: deContrato('/como-termina'),
  },
  {
    clave: 'fotos',
    momento: 'salir',
    nombre: 'Fotos al devolver',
    dibujo: 'camara',
    palabras: 'entrega inventario estado recibir acta llaves contadores devolución comparar',
    necesita: 'arriendo',
    aplica: conRegistro,
    ruta: ({ contratoId }) =>
      h('/contrato/[id]/inventario', { id: contratoId, momento: 'DEVOLUCION' }),
  },
  {
    clave: 'paz',
    momento: 'salir',
    nombre: 'Paz y salvo',
    dibujo: 'medalla',
    palabras: 'certificado al día constancia anular',
    necesita: 'arriendo',
    aplica: (c) => conRegistro(c) && c.estado !== 'PROGRAMADO',
    ruta: deContrato('/paz-y-salvo'),
  },
  {
    clave: 'leer',
    nombre: 'Leer o enviar un contrato',
    dibujo: 'contrato',
    palabras: 'documento pdf copia papel descargar',
    necesita: 'arriendo',
    aplica: conRegistro,
    ruta: deContrato('/documentos'),
  },
  {
    clave: 'expediente',
    nombre: 'Todo en un PDF',
    dibujo: 'carpeta',
    palabras: 'expediente pruebas juez conciliación abogado zip descargar todo registro',
    necesita: 'arriendo',
    aplica: conRegistro,
    ruta: deContrato('/expediente'),
  },
  {
    clave: 'cartas',
    nombre: 'Cartas guardadas',
    dibujo: 'sobre',
    palabras: 'carta respuesta empresa administración papel soporte documento foto guardar',
    necesita: 'arriendo',
    aplica: conRegistro,
    ruta: deContrato('/cartas'),
  },
  {
    clave: 'codigo',
    nombre: 'Su código para entrar',
    dibujo: 'llave',
    palabras: 'acceso invitar entrar clave aplicación whatsapp',
    necesita: 'arriendo',
    aplica: (c) => vigente(c) || c.estado === 'PROGRAMADO',
    ruta: deContrato('/acceso'),
  },
  {
    clave: 'historia',
    nombre: 'Historia de un arriendo',
    dibujo: 'cuaderno',
    palabras: 'qué pasó antes fechas registro',
    necesita: 'arriendo',
    aplica: conRegistro,
    ruta: deContrato('/historia'),
  },
  {
    clave: 'perfil',
    nombre: 'Mi perfil',
    dibujo: 'cedula',
    palabras: 'correo celular nombre llave bre-b banco dónde me pagan datos',
    necesita: null,
    ruta: h('/perfil'),
  },
  {
    clave: 'avisos',
    nombre: 'Avisos al celular',
    dibujo: 'campana',
    palabras: 'notificaciones sonar silencio',
    necesita: null,
    ruta: h('/avisos-celular'),
  },
  {
    clave: 'enlaces',
    nombre: 'Enlaces que enviaste',
    dibujo: 'enlace',
    palabras: 'recibo compartir privado quitar',
    necesita: null,
    ruta: h('/enlaces'),
  },
  {
    clave: 'tus-datos',
    nombre: 'Tus datos',
    dibujo: 'candado',
    palabras: 'borrar cuenta privacidad copia política eliminar',
    necesita: null,
    ruta: h('/tus-datos'),
  },
  {
    clave: 'publicar',
    delPortal: true,
    nombre: 'Publicar un anuncio',
    dibujo: 'letrero',
    palabras: 'anunciar se me desocupa desocupar libre desocupado arrendar apartamento casa letrero aviso mostrar',
    necesita: 'lugar',
    // Esa pantalla sabe seguir: lo que falta, cómo queda, el anuncio que ya hay o por qué todavía no se puede.
    ruta: ({ inmuebleId, unidadId }) => rutaPublicar(inmuebleId, unidadId, 'faltan'),
  },
  {
    clave: 'mis-anuncios',
    delPortal: true,
    nombre: 'Mis anuncios',
    dibujo: 'letrero',
    palabras: 'publicar publicado letrero imprimir compartir pausar quitar sigue libre aviso',
    necesita: null,
    ruta: RUTA_MIS_ANUNCIOS,
  },
  {
    clave: 'interesados',
    delPortal: true,
    nombre: 'Quién preguntó',
    dibujo: 'mensajes',
    palabras: 'cita visita mostrar mensajes chat conversación responder interesados anuncio',
    necesita: null,
    ruta: rutaInteresados(),
  },
  {
    clave: 'bloqueados',
    delPortal: true,
    nombre: 'Personas bloqueadas',
    dibujo: 'candado',
    palabras: 'bloquear desbloquear quitar bloqueo molesta',
    necesita: null,
    ruta: rutaBloqueados('arrendador'),
  },
];

const mio = (pantalla: string) => (id: string) => h(`/mi-contrato/[id]${pantalla}`, { id });

export const ACCIONES_INQUILINO: readonly AccionInquilino[] = [
  {
    clave: 'pagar',
    puerta: true,
    nombre: 'Pagar',
    dibujo: 'billetes',
    palabras: 'arriendo plata transferencia efectivo comprobante enviar',
    ruta: (contratoId) => h('/como-pagar', { contratoId }),
  },
  {
    clave: 'dano',
    puerta: true,
    nombre: 'Avisar un daño',
    dibujo: 'herramientas',
    palabras: 'arreglo se dañó gotea reparar humedad',
    ruta: h('/nueva-solicitud'),
  },
  {
    clave: 'servicios',
    puerta: true,
    nombre: 'Servicios',
    dibujo: 'grifo',
    palabras: 'agua luz gas internet factura recibo administración',
    ruta: mio('/al-dia'),
  },
  {
    clave: 'descuento',
    puerta: false,
    nombre: 'Lo que pagué de un arreglo',
    dibujo: 'monedas',
    palabras: 'factura del plomero descuento que me lo descuenten arriendo quién paga quedó bien sigue dañado',
    ruta: h('/solicitudes'),
  },
  {
    clave: 'recibos',
    puerta: true,
    nombre: 'Mis recibos',
    dibujo: 'recibo',
    palabras: 'comprobante pdf descargar pagos',
    ruta: h('/pagos'),
  },
  {
    clave: 'leer',
    puerta: true,
    nombre: 'Leer el contrato',
    dibujo: 'contrato',
    palabras: 'papel reglas documento copia',
    ruta: mio('/leer'),
  },
  {
    clave: 'irme',
    puerta: true,
    nombre: 'Me quiero ir',
    dibujo: 'caja',
    palabras: 'terminar mudarme desocupar entregar cancelar',
    ruta: mio('/irme'),
  },
  {
    clave: 'acuerdo',
    puerta: false,
    nombre: 'Pagar en cuotas',
    dibujo: 'calendario',
    palabras: 'acuerdo de pago plazos cuotas dividir no alcanzo a pagar deuda atrasado',
    ruta: mio('/acuerdo'),
  },
  {
    clave: 'otros-cobros',
    puerta: false,
    nombre: 'Otros cobros',
    dibujo: 'monedas',
    palabras: 'arreglo saldo de antes aparte descuento abonar',
    ruta: mio('/otros-cobros'),
  },
  {
    clave: 'fotos',
    puerta: false,
    nombre: 'Fotos de entrega',
    dibujo: 'camara',
    palabras: 'inventario estado recibí acta llaves aceptar entrega devolución comparar',
    ruta: mio('/fotos'),
  },
  {
    clave: 'paz',
    puerta: false,
    nombre: 'Paz y salvo',
    dibujo: 'medalla',
    palabras: 'certificado al día constancia anular',
    ruta: mio('/paz-y-salvo'),
  },
  {
    clave: 'expediente',
    puerta: false,
    nombre: 'Todo en un PDF',
    dibujo: 'carpeta',
    palabras: 'expediente pruebas juez conciliación abogado zip descargar todo registro',
    ruta: mio('/expediente'),
  },
  {
    clave: 'cartas',
    puerta: false,
    nombre: 'Cartas guardadas',
    dibujo: 'sobre',
    palabras: 'carta respuesta empresa administración papel soporte documento foto guardar',
    ruta: mio('/cartas'),
  },
  {
    clave: 'historia',
    puerta: false,
    nombre: 'Historia del arriendo',
    dibujo: 'cuaderno',
    palabras: 'qué pasó antes fechas registro',
    ruta: mio('/historia'),
  },
  {
    clave: 'mi-arriendo',
    puerta: false,
    nombre: 'Lo que llevas tú',
    dibujo: 'cuaderno',
    palabras: 'llevar mi arriendo sin código anotar que pagué invitar a quien me arrienda mis pagos solo yo',
    ruta: h('/mis-arriendos'),
  },
  {
    clave: 'contratos',
    puerta: false,
    nombre: 'Mis contratos',
    dibujo: 'carpeta',
    palabras: 'agregar código otro arriendo',
    ruta: h('/mis-contratos'),
  },
  {
    clave: 'perfil',
    puerta: false,
    nombre: 'Mi perfil',
    dibujo: 'cedula',
    palabras: 'correo celular nombre datos',
    ruta: h('/mi-perfil'),
  },
  {
    clave: 'avisos',
    puerta: false,
    nombre: 'Avisos al celular',
    dibujo: 'campana',
    palabras: 'notificaciones sonar silencio',
    ruta: h('/mis-avisos'),
  },
  {
    clave: 'mis-datos',
    puerta: false,
    nombre: 'Mis datos',
    dibujo: 'candado',
    palabras: 'borrar cuenta privacidad copia política eliminar',
    ruta: h('/mis-datos'),
  },
  {
    clave: 'buscar',
    delPortal: true,
    puerta: false,
    nombre: 'Buscar arriendo',
    dibujo: 'lupa',
    palabras: 'busco apartamento apartaestudio casa habitación local otro lugar mudarme arrendar anuncios',
    ruta: RUTA_PESTANA_BUSCAR,
  },
  {
    clave: 'mensajes',
    delPortal: true,
    puerta: false,
    nombre: 'Mensajes',
    dibujo: 'mensajes',
    palabras: 'cita visita ver el lugar chat conversación preguntas pregunté respuesta anuncio',
    ruta: RUTA_MENSAJES,
  },
  {
    clave: 'guardados',
    delPortal: true,
    puerta: false,
    nombre: 'Guardados',
    dibujo: 'corazon',
    palabras: 'favoritos me gustó corazón comparar anuncios',
    ruta: RUTA_GUARDADOS,
  },
  {
    clave: 'busquedas',
    delPortal: true,
    puerta: false,
    nombre: 'Mis búsquedas',
    dibujo: 'lupa',
    palabras: 'avísame avisar cuando salga apartamento guardada',
    ruta: RUTA_MIS_BUSQUEDAS,
  },
  {
    clave: 'bloqueados',
    delPortal: true,
    puerta: false,
    nombre: 'Personas bloqueadas',
    dibujo: 'candado',
    palabras: 'bloquear desbloquear quitar bloqueo molesta',
    ruta: rutaBloqueados('inquilino'),
  },
];
