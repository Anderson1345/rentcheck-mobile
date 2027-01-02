// El portal en palabras. Cada valor del servidor tiene la suya (`Record` completo) y uno que esta versión no conozca cae en un
// texto neutro: nunca se cae la pantalla ni se muestra el código.
import type {
  FaltaParaPublicar,
  MotivoCierreAnuncio,
  RazonFotoNoSale,
  SituacionAnuncio,
} from '../api/anuncios';
import type {
  EstadoVisita,
  MotivoCierreConversacion,
  Presentacion,
  QueToca,
  RolDeConversacion,
} from '../api/conversaciones';
import type {
  AnuncioGuardado,
  FrecuenciaBusqueda,
  MotivoReporte,
  OrdenBusqueda,
  RenglonAlMes,
} from '../api/portal';
import type { components } from '../api/tipos.gen';

type Esquemas = components['schemas'];
const de = <K extends string, V>(textos: Record<K, V>, clave: string | null | undefined, neutro: V): V =>
  clave && Object.prototype.hasOwnProperty.call(textos, clave) ? textos[clave as K] : neutro;

// ---- El anuncio de quien arrienda ----

const SITUACION: Record<SituacionAnuncio, string> = {
  VISIBLE: 'Publicado',
  PAUSADO: 'En pausa',
  POR_CONFIRMAR: '¿Sigue libre?',
  EN_REVISION: 'En revisión',
  CERRADO: 'Cerrado',
};
export const textoSituacion = (s: string) => de(SITUACION, s, 'Mira cómo va');

const CIERRE_ANUNCIO: Record<MotivoCierreAnuncio, string> = {
  SE_ARRENDO: 'Ya se arrendó',
  LO_QUITO: 'Lo quitaste',
  REPORTES: 'Lo cerramos después de revisarlo',
};
export const textoCierreDeAnuncio = (m: string | null) => de(CIERRE_ANUNCIO, m, 'Se cerró');

const NO_SE_VE: Record<Esquemas['RazonNoSeVe'], string> = {
  FICHA_INCOMPLETA: 'Falta un dato del lugar',
  SIN_FOTOS_PARA_MOSTRAR: 'No tiene fotos para mostrar',
  UNIDAD_OCUPADA: 'El lugar está ocupado',
};
export const textoNoSeVe = (r: string) => de(NO_SE_VE, r, 'Algo del lugar cambió');

/** Por qué una foto de la ficha no sale en el anuncio. */
const FOTO_NO_SALE: Record<RazonFotoNoSale, string> = {
  ESCONDIDA: 'La escondiste',
  CON_ALGUIEN_VIVIENDO: 'Esta se tomó cuando alguien vivía ahí',
  CON_UBICACION: 'Trae los datos de dónde se tomó. Súbela otra vez',
};
export const textoFotoNoSale = (r: string) => de(FOTO_NO_SALE, r, 'Esta no sale en el anuncio');

/** Lo que falta para publicar, como se le dice a la persona. */
const FALTA: Record<FaltaParaPublicar, string> = {
  metros_cuadrados: 'El área',
  numero_habitaciones: 'Cuántas habitaciones',
  numero_banos: 'Cuántos baños',
  ocupantes_maximos: 'Para cuántas personas',
  acepta_mascotas: 'Si acepta mascotas',
  piso: 'En qué piso queda',
  amoblado: 'Si va amoblado',
  parqueadero: 'Si tiene parqueadero',
  administracion: 'La administración',
  administracion_centavos: 'Cuánto es la administración',
  servicios_incluidos: 'Si van incluidos los servicios',
  servicios_estimado_centavos: 'Cuánto llega de servicios',
  respaldo_pedido: 'Qué respaldo pides',
  disponible_desde: 'Desde cuándo está libre',
  fotos: 'Las fotos del lugar',
  canon_base_centavos: 'El arriendo al mes',
  foto_para_mostrar: 'Una foto del lugar',
  matricula_arrendador: 'Tu matrícula de arrendador',
};
export const textoFalta = (f: string) => de(FALTA, f, 'Un dato del lugar');

// ---- Lo que ve quien busca ----

const ORDEN: Record<OrdenBusqueda, string> = {
  NUEVOS: 'Los más nuevos',
  PRECIO: 'Del más barato al más caro',
  TAMANO: 'Del más grande al más pequeño',
};
export const ORDENES = (Object.keys(ORDEN) as OrdenBusqueda[]).map((clave) => ({ clave, etiqueta: ORDEN[clave] }));

const FRECUENCIA: Record<FrecuenciaBusqueda, { titulo: string; detalle: string }> = {
  APENAS_SALGA: { titulo: 'Apenas salga', detalle: 'Un aviso por cada lugar' },
  UNA_VEZ_AL_DIA: { titulo: 'Una vez al día', detalle: 'Todos en un solo aviso' },
};
export const FRECUENCIAS = (Object.keys(FRECUENCIA) as FrecuenciaBusqueda[]).map((clave) => ({
  clave,
  ...FRECUENCIA[clave],
}));
export const textoFrecuencia = (f: string) => de(FRECUENCIA, f, { titulo: 'Con avisos', detalle: '' });

const GUARDADO: Record<AnuncioGuardado['estado'], string | null> = {
  VISIBLE: null,
  YA_SE_ARRENDO: 'Ya se arrendó',
  NO_DISPONIBLE: 'Ahora no está disponible',
};
/** null: se puede ver. */
export const textoGuardado = (estado: string) => de(GUARDADO, estado, 'Ahora no está disponible');

const CONCEPTO: Record<RenglonAlMes['concepto'], string> = {
  ARRIENDO: 'Arriendo',
  ADMINISTRACION: 'Administración',
  SERVICIOS: 'Servicios',
};
export const textoConcepto = (c: string) => de(CONCEPTO, c, 'Otro valor');

/** De dónde sale cada valor (R34): «Lo dice Rodrigo», «Es un estimado, puede variar» o «Sale de RentCheck». */
export const textoOrigen = (origen: string, arrienda: string): string =>
  de<Esquemas['OrigenDato'], string>(
    {
      DECLARADO: `Lo dice ${arrienda}`,
      ESTIMADO: 'Es un estimado, puede variar',
      REGISTRO: 'Sale de RentCheck',
    },
    origen,
    `Lo dice ${arrienda}`,
  );

const REPORTE: Record<MotivoReporte, string> = {
  PIDE_PLATA_ANTES: 'Pide plata antes de ver el lugar o firmar',
  NO_EXISTE: 'El lugar no existe o no es así',
  YA_SE_ARRENDO: 'Ya se arrendó',
  ME_TRATO_MAL: 'Me trató mal',
  OTRO: 'Otra cosa',
};
export const MOTIVOS_DE_REPORTE = (Object.keys(REPORTE) as MotivoReporte[]).map((clave) => ({
  clave,
  etiqueta: REPORTE[clave],
}));

// ---- La conversación ----

const TOCA: Record<QueToca, string> = {
  ACEPTAR_CONTRATO: 'Tu contrato está listo',
  ESCOGER_HORARIO: 'Escoge un horario para la visita',
  PROPONER_OTRO_HORARIO: 'Ningún horario sirvió: propón otros',
  RESPONDER: 'Falta tu respuesta',
  IR_A_LA_VISITA: 'Hay visita',
  ESPERAR: 'Todavía no responde',
  NADA: '',
};
export const textoToca = (t: string) => de(TOCA, t, '');

/** Por qué se cerró, sin culpar a nadie. */
const CIERRE: Record<MotivoCierreConversacion, string> = {
  SE_ARRENDO: 'El lugar ya se arrendó',
  ANUNCIO_QUITADO: 'El anuncio ya no está publicado',
  LA_CERRO_QUIEN_ARRIENDA: 'La cerró quien arrienda',
  LA_CERRO_QUIEN_BUSCA: 'La cerró quien preguntó',
  CUENTA_CERRADA: 'La otra persona cerró su cuenta',
};
export const textoCierre = (motivo: string | null, rol: RolDeConversacion): string => {
  const mia = rol === 'arrendador' ? 'LA_CERRO_QUIEN_ARRIENDA' : 'LA_CERRO_QUIEN_BUSCA';
  return motivo === mia ? 'Cerraste esta conversación' : de(CIERRE, motivo, 'Esta conversación se cerró');
};

const VISITA: Record<EstadoVisita, string> = {
  PROPUESTA: 'Visita por confirmar',
  CONFIRMADA: 'Visita confirmada',
  NINGUNO_SIRVE: 'Ningún horario sirvió',
  CANCELADA: 'La visita se canceló',
  REEMPLAZADA: 'Hay otros horarios',
  NO_VINO: 'No hubo visita',
};
export const textoVisita = (e: string) => de(VISITA, e, 'Visita');

const MASCOTA: Record<Presentacion['mascota'] & string, string> = {
  NO: 'Sin mascota',
  GATO: 'Tiene un gato',
  PERRO: 'Tiene un perro',
  OTRA: 'Tiene otra mascota',
};
const CODEUDOR: Record<Presentacion['codeudor'] & string, string> = {
  SI: 'Tiene codeudor',
  NO: 'No tiene codeudor',
  LO_BUSCO: 'Está buscando codeudor',
};
export const textoMascota = (m: string | null) => (m === null ? null : de(MASCOTA, m, 'Tiene mascota'));
export const textoCodeudor = (c: string | null) => (c === null ? null : de(CODEUDOR, c, 'Por confirmar el codeudor'));
