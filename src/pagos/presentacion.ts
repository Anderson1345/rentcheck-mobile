// Presentación de Pagos del arrendador (rediseño v5, RD5-1). Funciones puras: todo sale de
// `periodo_cuenta` del pago o del estado de cuenta que responde el servidor. La app no calcula reglas de
// negocio ni usa el reloj: solo dice con palabras lo que el servidor ya decidió.

import type { EstadoPeriodoApi, PeriodoCuenta } from '../api/contratos';
import type { PagoRespuesta, PeriodoCuentaPago } from '../api/pagos';
import type { EstadoVentana } from '../componentes/v2/Ventana';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { diaDeNegocio, type FechaNegocio, formatearFechaLarga } from '../utilidades/fechas';
import { diaDePeriodo } from './reglas';

// ---- Nombres y fechas ----

const MESES_CORTOS = [
  'ene',
  'feb',
  'mar',
  'abr',
  'may',
  'jun',
  'jul',
  'ago',
  'sep',
  'oct',
  'nov',
  'dic',
];

/** "2026-12-04T15:00:00Z" → "4 dic" (el día de Bogotá). */
export function diaMesCorto(fecha: FechaNegocio): string {
  const [, mes, dia] = diaDeNegocio(fecha).split('-');
  return `${Number(dia)} ${MESES_CORTOS[Number(mes) - 1]}`;
}

/** "2026-12-01T00:00:00.000Z" → "diciembre". */
export function mesDelPeriodo(periodo: string): string {
  return formatearFechaLarga(periodo).split(' de ')[1] ?? '';
}

export const conMayuscula = (texto: string) => texto.charAt(0).toUpperCase() + texto.slice(1);

/** "2026-08-01" → "A": la inicial del mes, para alinear las ventanas de Por inquilino. */
export function inicialDeMes(periodo: string): string {
  return mesDelPeriodo(periodo).charAt(0).toUpperCase();
}

export function primerNombre(nombre: string): string {
  return nombre.trim().split(/\s+/)[0] ?? '';
}

/** La foto de la unidad del detalle del contrato (el servidor la trae firmada; la app no la guarda). */
export function fotoDeUnidad(
  detalle: { unidad?: { foto_principal_url?: string | null } } | null | undefined,
): string | null {
  return detalle?.unidad?.foto_principal_url ?? null;
}

// ---- Revisar comprobante ----

export interface ComparacionReportado {
  tipo: 'igual' | 'falta' | 'sobra' | 'sinPeriodo';
  reportado: number;
  /** El saldo del período; null sin `periodo_cuenta` (no se inventa). */
  esperado: number | null;
  /** Reportado menos esperado; null sin `periodo_cuenta`. */
  diferencia: number | null;
  frase: string;
}

/**
 * Reportado frente a esperado. El esperado es el saldo del período: canon vigente menos lo ya aprobado
 * (nunca negativo), tal como lo calcula el servidor en `periodo_cuenta`.
 */
export function compararReportadoEsperado(
  pago: Pick<PagoRespuesta, 'monto_centavos' | 'periodo_cuenta'>,
): ComparacionReportado {
  const bloque = pago.periodo_cuenta;
  const reportado = pago.monto_centavos;
  if (!bloque) {
    return {
      tipo: 'sinPeriodo',
      reportado,
      esperado: null,
      diferencia: null,
      frase: 'Sin datos del período',
    };
  }
  const esperado = Math.max(0, bloque.canon_vigente_centavos - bloque.monto_aprobado_centavos);
  const diferencia = reportado - esperado;
  if (diferencia === 0) {
    return {
      tipo: 'igual',
      reportado,
      esperado,
      diferencia,
      frase: 'El valor coincide con lo que falta del mes.',
    };
  }
  if (diferencia < 0) {
    return {
      tipo: 'falta',
      reportado,
      esperado,
      diferencia,
      frase: `Faltan ${centavosAPesosTexto(-diferencia)}. Si apruebas, el mes queda pagado en parte.`,
    };
  }
  return {
    tipo: 'sobra',
    reportado,
    esperado,
    diferencia,
    frase: `${centavosAPesosTexto(diferencia)} de más.`,
  };
}

export interface AvisoDeValor {
  titulo: string;
  texto: string;
  /** `correcto`: medalla; `ojo`: el valor no es el que se espera o no se sabe. */
  tipo: 'correcto' | 'ojo';
}

const MIRA_EL_BANCO = 'mira en tu banco que la plata sí llegó.';

/** Lo reportado frente a lo que falta del mes, en una frase. Siempre recuerda mirar el banco. */
export function avisoDeValor(
  pago: Pick<PagoRespuesta, 'monto_centavos' | 'periodo_cuenta' | 'periodo'>,
): AvisoDeValor {
  const { tipo, diferencia } = compararReportadoEsperado(pago);
  switch (tipo) {
    case 'igual':
      return { tipo: 'correcto', titulo: 'El valor es el correcto', texto: `Pero ${MIRA_EL_BANCO}` };
    case 'falta':
      return {
        tipo: 'ojo',
        titulo: `Faltan ${centavosAPesosTexto(-(diferencia ?? 0))}`,
        texto: `Si lo apruebas, ${mesDelPeriodo(pago.periodo)} queda pagado en parte. Antes, ${MIRA_EL_BANCO}`,
      };
    case 'sobra':
      return {
        tipo: 'ojo',
        titulo: `Son ${centavosAPesosTexto(diferencia ?? 0)} de más`,
        texto: `Antes de aprobar, ${MIRA_EL_BANCO}`,
      };
    default:
      return {
        tipo: 'ojo',
        titulo: 'No sabemos cuánto falta de este mes',
        texto: `Compara el valor y ${MIRA_EL_BANCO}`,
      };
  }
}

/** «octubre», «octubre y noviembre», «octubre, noviembre y diciembre». */
export function enumerar(palabras: readonly string[]): string {
  if (palabras.length < 2) return palabras.join('');
  return `${palabras.slice(0, -1).join(', ')} y ${palabras[palabras.length - 1]}`;
}

/** Los meses con saldo vencido (VENCIDO y PARCIAL), del más antiguo al más nuevo, y cuánto suman. */
export function deudaDelContrato(periodos: readonly PeriodoCuenta[]): {
  periodos: PeriodoCuenta[];
  totalCentavos: number;
} {
  const deben = periodos
    .filter((p) => p.estado === 'VENCIDO' || p.estado === 'PARCIAL')
    .sort((a, b) => a.periodo.localeCompare(b.periodo));
  return { periodos: deben, totalCentavos: deben.reduce((suma, p) => suma + saldoDe(p), 0) };
}

/** Lo que falta de un mes: canon vigente menos lo aprobado. */
export const saldoDe = (p: PeriodoCuenta) =>
  Math.max(0, p.canonVigenteCentavos - p.montoAprobadoCentavos);

/** PAGADO → sello pagado; PARCIAL → abono; cualquier otro estado, ninguno. */
export function selloDePeriodo(estado: string | null | undefined): 'pagado' | 'abono' | null {
  if (estado === 'PAGADO') return 'pagado';
  if (estado === 'PARCIAL') return 'abono';
  return null;
}

/** Cómo queda el mes tras rechazar un comprobante, según el estado que respondió el servidor. */
export function fraseTrasRechazo(estado: string | null | undefined): string | null {
  switch (estado) {
    case 'VENCIDO':
      return 'El mes vuelve a quedar vencido.';
    case 'PENDIENTE':
      return 'El mes vuelve a quedar por pagar.';
    case 'EN_REVISION':
      return 'El mes sigue en revisión por otro comprobante.';
    case 'PARCIAL':
      return 'El mes sigue con un pago parcial.';
    case 'PAGADO':
      return 'El mes sigue pagado.';
    default:
      return null;
  }
}

/** Pestaña Rechazados: qué pasó después con el mes, de `periodo_cuenta.estado` (no de otra consulta). */
export function textoPeriodoDeRechazado(
  bloque: Pick<PeriodoCuentaPago, 'estado'> | null | undefined,
): string {
  if (bloque?.estado === 'PAGADO') return 'Ya quedó pagado';
  if (bloque?.estado === 'EN_REVISION') return 'Envió otro, está en revisión';
  return 'No ha enviado otro';
}

// ---- Cola de comprobantes por revisar ----

export interface PosicionEnCola {
  /** Posición del pago abierto (1…M); null si ya no está en la cola (se acaba de resolver). */
  n: number | null;
  m: number;
  siguiente: PagoRespuesta | null;
  /** Índice del pago en la cola, para recordarlo cuando salga de ella. */
  indice: number | null;
}

/**
 * «Comprobante N de M» y cuál sigue. Si el pago ya salió de la cola (se aprobó o rechazó) sigue el que quedó
 * en su lugar (`indicePrevio`), o el primero.
 */
export function siguienteEnCola(
  cola: readonly PagoRespuesta[] | undefined,
  idActual: string,
  indicePrevio?: number | null,
): PosicionEnCola {
  if (!cola || cola.length === 0) return { n: null, m: 0, siguiente: null, indice: null };
  const indice = cola.findIndex((p) => p.id === idActual);
  if (indice >= 0) {
    return {
      n: indice + 1,
      m: cola.length,
      siguiente: cola.length > 1 ? cola[(indice + 1) % cola.length] : null,
      indice,
    };
  }
  const lugar = Math.min(indicePrevio ?? 0, cola.length - 1);
  return { n: null, m: cola.length, siguiente: cola[lugar] ?? null, indice: null };
}

// ---- Cuaderno de pagos ----

const VENTANA_DE_PERIODO: Record<EstadoPeriodoApi, EstadoVentana> = {
  PAGADO: 'pagado',
  EN_REVISION: 'revision',
  PARCIAL: 'parcial',
  PENDIENTE: 'sinReportar',
  VENCIDO: 'mora',
};

const TEXTO_DE_PERIODO: Record<EstadoPeriodoApi, string> = {
  PAGADO: 'Pagado',
  EN_REVISION: 'En revisión',
  PARCIAL: 'Pago parcial',
  PENDIENTE: 'Por pagar',
  VENCIDO: 'Vencido',
};

export const ventanaDePeriodo = (estado: EstadoPeriodoApi): EstadoVentana =>
  VENTANA_DE_PERIODO[estado];

export const estadoEnTexto = (estado: EstadoPeriodoApi): string => TEXTO_DE_PERIODO[estado];

export interface TitularCuaderno {
  texto: string;
  /** `mora` pinta el texto en ladrillo: solo hay deuda vencida. */
  tono: 'normal' | 'mora';
  mesesAdeudados: number;
}

/**
 * La frase que resume el cuaderno, solo con los estados del estado de cuenta: «Debe 2 meses» (vencidos y
 * parciales vencidos), «Diciembre en revisión» o «Al día hasta noviembre» (el último mes pagado).
 */
export function titularCuaderno(periodos: readonly PeriodoCuenta[]): TitularCuaderno {
  if (periodos.length === 0)
    return { texto: 'Sin períodos todavía', tono: 'normal', mesesAdeudados: 0 };
  const ordenados = [...periodos].sort((a, b) => a.periodo.localeCompare(b.periodo));
  const adeudados = ordenados.filter(
    (p) => p.estado === 'VENCIDO' || p.estado === 'PARCIAL',
  ).length;
  if (adeudados > 0) {
    return {
      texto: textoDebe(adeudados),
      tono: 'mora',
      mesesAdeudados: adeudados,
    };
  }
  const enRevision = ordenados.filter((p) => p.estado === 'EN_REVISION');
  if (enRevision.length > 0) {
    const texto =
      enRevision.length === 1
        ? `${conMayuscula(mesDelPeriodo(enRevision[0].periodo))} en revisión`
        : `${enRevision.length} meses en revisión`;
    return { texto, tono: 'normal', mesesAdeudados: 0 };
  }
  const pagados = ordenados.filter((p) => p.estado === 'PAGADO');
  const ultimo = pagados[pagados.length - 1];
  return {
    texto: ultimo ? `Al día hasta ${mesDelPeriodo(ultimo.periodo)}` : 'Aún sin pagos',
    tono: 'normal',
    mesesAdeudados: 0,
  };
}

export interface EstadoDePiso {
  texto: string;
  /** `rojo`: debe; `azul`: hay algo por revisar; null: al día o sin pagos todavía. */
  tono: 'rojo' | 'azul' | null;
}

/** La etiqueta de una persona en «Mes a mes»: primero lo que debe, luego lo que hay por revisar. */
export function estadoDePiso(periodos: readonly PeriodoCuenta[]): EstadoDePiso {
  const titular = titularCuaderno(periodos);
  if (titular.mesesAdeudados > 0) return { texto: titular.texto, tono: 'rojo' };
  if (periodos.some((p) => p.estado === 'EN_REVISION')) return { texto: 'Por revisar', tono: 'azul' };
  return {
    texto: periodos.some((p) => p.estado === 'PAGADO') ? 'Al día' : 'Aún sin pagos',
    tono: null,
  };
}

/** Lo que debe según el Panel, cuando no se pidió su estado de cuenta: «Debe 2 meses». */
export const textoDebe = (meses: number) => `Debe ${meses} ${meses === 1 ? 'mes' : 'meses'}`;

/** "2026-12-01" → "dic". */
export const mesCorto = (periodo: string) => mesDelPeriodo(periodo).slice(0, 3);

/** Los N meses más recientes entre varios contratos ("AAAA-MM-DD", de menor a mayor): las columnas de Por inquilino. */
export function mesesRecientes(
  listas: readonly (readonly PeriodoCuenta[])[],
  cuantos = 6,
): string[] {
  const meses = new Set<string>();
  for (const lista of listas) for (const p of lista) meses.add(diaDePeriodo(p.periodo));
  return [...meses].sort().slice(-cuantos);
}

/** La ventana de un contrato en un mes; «fuera» si el contrato no tiene ese mes. */
export function ventanaDelMes(periodos: readonly PeriodoCuenta[], dia: string): EstadoVentana {
  const encontrado = periodos.find((p) => diaDePeriodo(p.periodo) === dia);
  return encontrado ? ventanaDePeriodo(encontrado.estado) : 'fuera';
}

/** Los pagos por revisar (PENDIENTE) de un contrato y período. */
export function pagosPorRevisarDelPeriodo(
  pagos: readonly PagoRespuesta[],
  contratoId: string,
  periodo: string,
): PagoRespuesta[] {
  const dia = diaDePeriodo(periodo);
  return pagos.filter(
    (p) =>
      p.estado === 'PENDIENTE' && p.contrato_id === contratoId && diaDePeriodo(p.periodo) === dia,
  );
}

/**
 * El sello del recibo de un pago: el del mes que cubre (pagado o abono) y solo en el más reciente de ese mes,
 * para no sellar «PAGADO» un abono anterior. Sin el estado del mes, sin sello. `recibos` llega del más
 * reciente al más antiguo.
 */
export function selloDeRecibo(
  recibo: { pago_id: string; periodo: string },
  recibos: readonly { pago_id: string; periodo: string }[],
  periodos: readonly PeriodoCuenta[] | undefined,
): 'pagado' | 'abono' | null {
  const dia = diaDePeriodo(recibo.periodo);
  const ultimo = recibos.find((r) => diaDePeriodo(r.periodo) === dia);
  if (ultimo?.pago_id !== recibo.pago_id) return null;
  return selloDePeriodo(periodos?.find((p) => diaDePeriodo(p.periodo) === dia)?.estado);
}
