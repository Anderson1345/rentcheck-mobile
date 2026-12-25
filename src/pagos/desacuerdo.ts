// Un desacuerdo en palabras: qué dijo cada quien y quién puede cerrarlo. La app cuenta las dos versiones igual y nunca
// dice quién tiene la razón. Qué cierra cada desacuerdo lo decide el servidor; aquí solo se ofrece lo que él admite.
import type {
  Desacuerdo,
  PagoRespuesta,
  ResolucionDesacuerdo,
  RolDePago,
  TipoDesacuerdo,
  VersionDesacuerdo,
} from '../api/pagos';
import { formatearFechaLarga, horaBogota } from '../utilidades/fechas';
import { esEfectivo, esSaldoAnterior, textoMedio, tituloDeLoQueCubre } from './situacion';

/** «6 de octubre, 10:00». */
export const cuandoFue = (instante: string): string =>
  `${formatearFechaLarga(instante).replace(/ de \d{4}$/, '')}, ${horaBogota(instante)}`;

type Autor = VersionDesacuerdo['autor'];

interface Dichos {
  /** Quién habló primero: su papel va arriba. */
  primero: Autor;
  ARRENDADOR: string;
  INQUILINO: string;
}

const DICHOS: Record<TipoDesacuerdo, Dichos> = {
  NO_LO_RECIBI: {
    primero: 'INQUILINO',
    INQUILINO: 'Entregué la plata',
    ARRENDADOR: 'No la he recibido',
  },
  NO_LO_ENTREGUE: {
    primero: 'ARRENDADOR',
    ARRENDADOR: 'Recibí este pago',
    INQUILINO: 'No fue así',
  },
  NO_DEBIO_ANULARSE: {
    primero: 'ARRENDADOR',
    ARRENDADOR: 'Anulé este pago',
    INQUILINO: 'No estoy de acuerdo con que se anulara',
  },
  SALDO_NO_ES_ASI: {
    primero: 'ARRENDADOR',
    ARRENDADOR: 'Este es el saldo de antes',
    INQUILINO: 'Ese saldo no es así',
  },
};

/** Un tipo que la app no conozca: cada papel queda con lo que cada quien escribió. */
const NEUTRO: Dichos = {
  primero: 'ARRENDADOR',
  ARRENDADOR: 'Mi versión',
  INQUILINO: 'Mi versión',
};

export interface VersionDeAlguien {
  autor: Autor;
  /** Lo que dice, entre comillas en la pantalla. */
  dice: string;
  /** Lo que agregó: textos y fotos, en orden. */
  agregados: VersionDesacuerdo[];
}

export function versionesDe(desacuerdo: Desacuerdo): [VersionDeAlguien, VersionDeAlguien] {
  const dichos = DICHOS[desacuerdo.tipo] ?? NEUTRO;
  const de = (autor: Autor): VersionDeAlguien => ({
    autor,
    dice: dichos[autor],
    agregados: desacuerdo.versiones.filter((v) => v.autor === autor && (v.texto || v.foto_url)),
  });
  const segundo: Autor = dichos.primero === 'ARRENDADOR' ? 'INQUILINO' : 'ARRENDADOR';
  return [de(dichos.primero), de(segundo)];
}

/** El desacuerdo sigue abierto. */
export const estaAbierto = (d: Desacuerdo | null | undefined): d is Desacuerdo =>
  Boolean(d) && d?.resuelto_en === null;

type Cerrado = Record<ResolucionDesacuerdo, string>;

/** Cómo se cerró, para quien lo lee. «Otra» es el primer nombre de la otra persona. */
export function comoSeCerro(d: Desacuerdo, rol: RolDePago, otra: string): string {
  const arrendador = rol === 'arrendador';
  const TEXTO: Cerrado = {
    SI_LO_RECIBI: arrendador ? 'Dijiste que sí la recibiste.' : `${otra} dijo que sí la recibió.`,
    ME_EQUIVOQUE: arrendador ? `${otra} dijo que se equivocó.` : 'Dijiste que te equivocaste.',
    SI_FUE_ASI: arrendador ? `${otra} dijo que sí fue así.` : 'Dijiste que sí fue así.',
    PAGO_ANULADO: arrendador ? 'Anulaste el pago.' : `${otra} anuló el pago.`,
    ESTA_BIEN: arrendador ? `${otra} dijo que está bien.` : 'Dijiste que está bien.',
    SALDO_CORREGIDO: arrendador ? 'Corregiste el saldo.' : `${otra} corrigió el saldo.`,
  };
  return (d.resolucion && TEXTO[d.resolucion]) ?? 'Ya lo aclararon.';
}

const enMinuscula = (texto: string) => texto.charAt(0).toLowerCase() + texto.slice(1);

/** «en efectivo», «por transferencia»: cómo se pagó, dentro de una frase. null si no se sabe. */
export function comoSePago(pago: Pick<PagoRespuesta, 'medio'>): string | null {
  const medio = textoMedio(pago.medio);
  if (medio === null) return null;
  if (esEfectivo(pago)) return 'en efectivo';
  return pago.medio === 'OTRO' ? 'por otro medio' : `por ${enMinuscula(medio)}`;
}

/** Cómo queda la cuenta mientras el desacuerdo siga abierto: la mueve el servidor, no el desacuerdo. */
export function mientrasTanto(
  pago: Pick<PagoRespuesta, 'concepto' | 'periodo' | 'periodo_cuenta'>,
  tipo: TipoDesacuerdo,
): string {
  switch (tipo) {
    case 'NO_LO_RECIBI':
      return esSaldoAnterior(pago) || !pago.periodo_cuenta || pago.periodo_cuenta.estado === 'PAGADO'
        ? 'Este pago no cuenta mientras lo aclaran.'
        : `${tituloDeLoQueCubre(pago)} sigue sin pagar mientras lo aclaran.`;
    case 'NO_LO_ENTREGUE':
      return 'El pago sigue contando mientras lo aclaran.';
    case 'NO_DEBIO_ANULARSE':
      return 'El pago sigue anulado mientras lo aclaran.';
    default:
      return 'La cuenta no cambia mientras lo aclaran.';
  }
}
