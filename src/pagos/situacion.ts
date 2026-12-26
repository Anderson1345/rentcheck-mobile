// Cómo está un pago, en palabras (EA1). Se mira `situacion`, que es la que decide el servidor; `estado` solo sirve
// para sumar. Un servidor viejo no la manda: se deduce del estado. Un valor que la app no conozca se dice neutro.
import type { ConceptoPago, EstadoPagoApi, MedioPago, PagoRespuesta, SituacionPago } from '../api/pagos';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import type { TonoV6 } from '../componentes/v6/Listas';
import { conMayuscula, mesDelPeriodo } from './presentacion';

const DE_ESTADO: Record<EstadoPagoApi, SituacionPago> = {
  PENDIENTE: 'POR_CONFIRMAR',
  APROBADO: 'CONFIRMADO',
  RECHAZADO: 'NO_APROBADO',
  REEMPLAZADO: 'REEMPLAZADO',
  ANULADO: 'ANULADO',
};

type PagoConSituacion = Pick<PagoRespuesta, 'estado' | 'situacion'>;

/** null: el servidor mandó algo que esta versión de la app no conoce. */
export function situacionDe(pago: PagoConSituacion): SituacionPago | null {
  if (pago.situacion) return pago.situacion in ASPECTO ? pago.situacion : null;
  return DE_ESTADO[pago.estado] ?? null;
}

interface AspectoPago {
  dibujo: NombreDibujo;
  tono?: TonoV6;
  /** Lo que lee quien arrienda. */
  arrendador: string;
  /** Lo que lee quien vive ahí. */
  inquilino: string;
}

const ASPECTO: Record<SituacionPago, AspectoPago> = {
  CONFIRMADO: { dibujo: 'recibo', tono: 'verde', arrendador: 'Pago aprobado', inquilino: 'Aprobado' },
  POR_CONFIRMAR: { dibujo: 'recibosolo', tono: 'azul', arrendador: 'Por revisar', inquilino: 'Por revisar' },
  // Sin color: nadie queda señalado.
  EN_DESACUERDO: { dibujo: 'balanza', arrendador: 'No coinciden', inquilino: 'No coinciden' },
  ANULADO: { dibujo: 'recibosolo', arrendador: 'Pago anulado', inquilino: 'Anulado' },
  NO_APROBADO: {
    dibujo: 'calendario_x',
    tono: 'rojo',
    arrendador: 'No aprobaste este pago',
    inquilino: 'No lo aprobaron',
  },
  REEMPLAZADO: {
    dibujo: 'recibosolo',
    arrendador: 'Lo reemplazó otro comprobante',
    inquilino: 'Enviaste otro después',
  },
};

const NEUTRO: AspectoPago = { dibujo: 'recibosolo', arrendador: 'Pago', inquilino: 'Pago' };

export function aspectoDePago(pago: PagoConSituacion): AspectoPago {
  const situacion = situacionDe(pago);
  return situacion ? ASPECTO[situacion] : NEUTRO;
}

type ConConcepto = { concepto?: ConceptoPago };
type DeAlgo = Pick<PagoRespuesta, 'concepto' | 'periodo'>;

export const esSaldoAnterior = (pago: ConConcepto) => pago.concepto === 'SALDO_ANTERIOR';

interface OtraCosa {
  /** «el saldo de antes». */
  que: string;
  /** Dentro de una frase: «del saldo de antes». */
  de: string;
  /** Como título. */
  titulo: string;
  /** En un recibo. */
  recibo: string;
}

/** Lo que no es el arriendo de un mes. El servidor le pone un `periodo`, pero no es el mes que paga: nunca se muestra. */
const OTRA_COSA: Record<Exclude<ConceptoPago, 'CANON'>, OtraCosa> = {
  SALDO_ANTERIOR: {
    que: 'el saldo de antes',
    de: 'del saldo de antes',
    titulo: 'Saldo de antes',
    recibo: 'Saldo de antes',
  },
  ARREGLO: {
    que: 'la parte de un arreglo',
    de: 'de un arreglo',
    titulo: 'Un arreglo',
    recibo: 'La parte de un arreglo',
  },
  CUOTA_ACUERDO: {
    que: 'una cuota del acuerdo',
    de: 'de una cuota del acuerdo',
    titulo: 'Cuota del acuerdo',
    recibo: 'Una cuota del acuerdo de pago',
  },
};
const NO_SE_SABE: OtraCosa = {
  que: 'otro cobro',
  de: 'de otro cobro',
  titulo: 'Otro cobro',
  recibo: 'Otro cobro',
};

/** Si paga el arriendo de un mes. Un concepto que la app no conozca nunca se toma por un mes. */
export const esDeUnMes = (pago: ConConcepto): boolean =>
  pago.concepto === undefined || pago.concepto === 'CANON';

const otraCosa = (pago: ConConcepto): OtraCosa | null =>
  esDeUnMes(pago)
    ? null
    : (OTRA_COSA[pago.concepto as Exclude<ConceptoPago, 'CANON'>] ?? NO_SE_SABE);

/** «noviembre», «el saldo de antes», «una cuota del acuerdo». */
export const queCubre = (pago: DeAlgo): string => otraCosa(pago)?.que ?? mesDelPeriodo(pago.periodo);

/** Dentro de una frase: «de noviembre», «del saldo de antes». */
export const deLoQueCubre = (pago: DeAlgo): string =>
  otraCosa(pago)?.de ?? `de ${mesDelPeriodo(pago.periodo)}`;

/** Lo mismo, como título: «Noviembre», «Saldo de antes». */
export const tituloDeLoQueCubre = (pago: DeAlgo): string =>
  otraCosa(pago)?.titulo ?? conMayuscula(mesDelPeriodo(pago.periodo));

/** En un recibo, lo que se pagó si no fue un mes; `null` si fue el arriendo. */
export const conceptoDeRecibo = (pago: ConConcepto): string | null => otraCosa(pago)?.recibo ?? null;

const TEXTO_MEDIO: Record<MedioPago, string> = {
  EFECTIVO: 'Efectivo',
  TRANSFERENCIA: 'Transferencia',
  CONSIGNACION: 'Consignación',
  OTRO: 'Otro medio',
};

/** null: no se dijo (los pagos de antes) o la app no lo conoce. */
export const textoMedio = (medio: MedioPago | null | undefined): string | null =>
  medio ? (TEXTO_MEDIO[medio] ?? null) : null;

/** Lo anotó quien arrienda y quien vive ahí todavía no dice si está bien. */
export const esperaRespuesta = (
  pago: Pick<PagoRespuesta, 'estado' | 'situacion' | 'quien_anoto' | 'respuesta_inquilino'>,
): boolean =>
  pago.estado === 'APROBADO' &&
  pago.quien_anoto === 'ARRENDADOR' &&
  !pago.respuesta_inquilino &&
  situacionDe(pago) === 'CONFIRMADO';

export const esEfectivo = (pago: { medio?: MedioPago | null }) => pago.medio === 'EFECTIVO';
