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

export const esSaldoAnterior = (pago: { concepto?: ConceptoPago }) =>
  pago.concepto === 'SALDO_ANTERIOR';

/** «noviembre» o «el saldo de antes»: de un abono al saldo, el período no se muestra. */
export const queCubre = (pago: Pick<PagoRespuesta, 'concepto' | 'periodo'>): string =>
  esSaldoAnterior(pago) ? 'el saldo de antes' : mesDelPeriodo(pago.periodo);

/** Dentro de una frase: «de noviembre», «del saldo de antes». */
export const deLoQueCubre = (pago: Pick<PagoRespuesta, 'concepto' | 'periodo'>): string =>
  esSaldoAnterior(pago) ? 'del saldo de antes' : `de ${mesDelPeriodo(pago.periodo)}`;

/** Lo mismo, como título: «Noviembre», «Saldo de antes». */
export const tituloDeLoQueCubre = (pago: Pick<PagoRespuesta, 'concepto' | 'periodo'>): string =>
  esSaldoAnterior(pago) ? 'Saldo de antes' : conMayuscula(mesDelPeriodo(pago.periodo));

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
