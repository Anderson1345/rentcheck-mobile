// Presentación de Pagos del arrendador (RD5-1). Funciones puras: todo sale de
// `periodo_cuenta` del pago o del estado de cuenta que responde el servidor. La app no calcula reglas de
// negocio ni usa el reloj: solo dice con palabras lo que el servidor ya decidió.

import type { PeriodoCuenta } from '../api/contratos';
import type { PagoRespuesta, PeriodoCuentaPago } from '../api/pagos';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaLarga } from '../utilidades/fechas';
import { debeElMes, faltaDe } from './cuenta';

// ---- Nombres y fechas ----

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
 * Reportado frente a esperado. El esperado es el saldo del período: canon menos descuento y lo ya aprobado
 * (nunca negativo), tal como lo calcula el servidor en `periodo_cuenta`.
 */
export function compararReportadoEsperado(
  pago: Pick<PagoRespuesta, 'monto_centavos' | 'periodo_cuenta' | 'descuento_del_mes_centavos'>,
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
  const esperado = Math.max(
    0,
    bloque.canon_vigente_centavos -
      (pago.descuento_del_mes_centavos ?? 0) -
      bloque.monto_aprobado_centavos,
  );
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
  pago: Pick<
    PagoRespuesta,
    'monto_centavos' | 'periodo_cuenta' | 'periodo' | 'descuento_del_mes_centavos'
  >,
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

/** «agosto y septiembre»: cada mes una vez, con su año si hay de varios. */
export function mesesDe(cosas: readonly { mes: string }[]): string {
  const meses = [...new Set(cosas.map((x) => x.mes.slice(0, 7)))].sort();
  const conAnio = new Set(meses.map((m) => m.slice(0, 4))).size > 1;
  return enumerar(
    meses.map((m) => `${mesDelPeriodo(`${m}-01`)}${conAnio ? ` de ${m.slice(0, 4)}` : ''}`),
  );
}

/** Los meses en mora según el servidor, del más antiguo al más nuevo, y cuánto suman. Los de un acuerdo van aparte. */
export function deudaDelContrato(periodos: readonly PeriodoCuenta[]): {
  periodos: PeriodoCuenta[];
  totalCentavos: number;
} {
  const deben = periodos
    .filter(debeElMes)
    .sort((a, b) => a.periodo.localeCompare(b.periodo));
  return { periodos: deben, totalCentavos: deben.reduce((suma, p) => suma + faltaDe(p), 0) };
}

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

// ---- Mes a mes ----

export interface EstadoDePiso {
  texto: string;
  /** `rojo`: debe; `azul`: hay algo por revisar; null: al día. */
  tono: 'rojo' | 'azul' | null;
}

/** Lo que debe según el Panel: «Debe 2 meses». */
export const textoDebe = (meses: number) => `Debe ${meses} ${meses === 1 ? 'mes' : 'meses'}`;

/** "2026-12-01" → "dic". */
export const mesCorto = (periodo: string) => mesDelPeriodo(periodo).slice(0, 3);
