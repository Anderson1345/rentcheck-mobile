// Revisión del comprobante con IA (RP20-B): textos y reglas de presentación. La app no decide nada:
// el semáforo y la comparación vienen del servidor; aquí solo se traducen a español claro.

import { ErrorApi, ErrorArchivo, ErrorSinConexion, ErrorTimeout } from '../api/cliente';
import {
  type CoincidenciaLectura,
  type RespuestaLecturaComprobante,
  type SemaforoLectura,
  TIPOS_FOTO_LECTURA,
} from '../api/lectorComprobante';
import type { TonoEstado } from '../tema';
import type { Comprobante } from '../utilidades/comprobante';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { formatearFechaCorta } from '../utilidades/fechas';

export const NOTA_PRIVACIDAD_IA = 'La foto se envía a un servicio de IA para leerla. No se guarda.';
export const NOTA_SOLO_LEE = 'La IA solo lee; quien aprueba es el arrendador.';
export const MENSAJE_IA_NO_DISPONIBLE =
  'La revisión con IA no está disponible ahora. Puedes reportar el pago normalmente.';

/** Solo una foto JPEG o PNG se puede revisar (con PDF el botón no aparece). */
export function esFotoParaIa(comprobante: Comprobante | null): comprobante is Comprobante {
  return (
    comprobante !== null &&
    (TIPOS_FOTO_LECTURA as readonly string[]).includes(comprobante.type)
  );
}

function esperaEnTexto(segundos: number): string {
  if (segundos < 60) return segundos === 1 ? '1 segundo' : `${segundos} segundos`;
  const minutos = Math.ceil(segundos / 60);
  return minutos === 1 ? '1 minuto' : `${minutos} minutos`;
}

function reintentarEnSegundos(detalles: unknown): number | null {
  if (typeof detalles !== 'object' || detalles === null) return null;
  const valor = (detalles as Record<string, unknown>).reintentar_en_segundos;
  return typeof valor === 'number' && Number.isFinite(valor) && valor > 0 ? Math.ceil(valor) : null;
}

/**
 * Error de la revisión, en español. Nunca bloquea el reporte: 429/503/red/tiempo agotado dicen que se
 * puede reportar normalmente (con la espera si el servidor la indica); 409/413/415 tienen su texto.
 */
export function mensajeDeErrorLectura(error: unknown): string {
  if (error instanceof ErrorArchivo) {
    return error.motivo === 'grande'
      ? `${error.message} Puedes reportar el pago normalmente.`
      : error.message;
  }
  if (error instanceof ErrorSinConexion || error instanceof ErrorTimeout) {
    return MENSAJE_IA_NO_DISPONIBLE;
  }
  if (error instanceof ErrorApi) {
    if (error.status === 429) {
      const espera = reintentarEnSegundos(error.detalles);
      return espera === null
        ? MENSAJE_IA_NO_DISPONIBLE
        : `${MENSAJE_IA_NO_DISPONIBLE} Podrás volver a intentarlo en ${esperaEnTexto(espera)}.`;
    }
    if (error.status === 409) {
      switch (error.codigo) {
        case 'CONTRATO_NO_ACTIVO':
          return 'La revisión con IA solo está disponible para contratos activos. Puedes reportar el pago normalmente.';
        case 'SIN_PERIODOS_PENDIENTES':
          return 'Este contrato no tiene períodos pendientes, así que no hay con qué comparar el comprobante.';
        case 'PERIODO_YA_PAGADO':
          return 'Ese período ya está pagado. Revisa el período que vas a reportar.';
        default:
          return MENSAJE_IA_NO_DISPONIBLE;
      }
    }
    if (error.status === 413 || error.codigo === 'CARGA_DEMASIADO_GRANDE') {
      return 'La foto es demasiado grande para revisarla con IA (máximo 6 MB). Puedes reportar el pago normalmente.';
    }
    if (error.status === 415) {
      if (error.mensaje === 'Adjunta una foto, no un PDF.') return 'Adjunta una foto, no un PDF.';
      return 'La foto no se pudo revisar: usa una foto JPG o PNG. Puedes reportar el pago normalmente.';
    }
  }
  return MENSAJE_IA_NO_DISPONIBLE;
}

export interface PresentacionSemaforo {
  titulo: string;
  tono: Extract<TonoEstado, 'exito' | 'advertencia' | 'peligro' | 'neutro'>;
  icono: 'aprobar' | 'alerta' | 'rechazar' | 'documento';
}

export const PRESENTACION_SEMAFORO: Record<SemaforoLectura, PresentacionSemaforo> = {
  VERDE: { titulo: 'Todo coincide', tono: 'exito', icono: 'aprobar' },
  AMARILLO: { titulo: 'Revisa algunos datos', tono: 'advertencia', icono: 'alerta' },
  ROJO: { titulo: 'Hay datos que no coinciden', tono: 'peligro', icono: 'rechazar' },
  SIN_LECTURA: { titulo: 'No pudimos leer el comprobante', tono: 'neutro', icono: 'documento' },
};

export const TEXTO_SIN_LECTURA =
  'La IA no encontró datos en esta foto. Puedes reportar el pago normalmente.';

export interface FilaLectura {
  campo: 'monto' | 'fecha' | 'referencia';
  estado: CoincidenciaLectura;
  texto: string;
}

type Traductor = (r: RespuestaLecturaComprobante) => string;

const pesos = (centavos: number) => centavosAPesosTexto(centavos);
/** La fecha leída viene de la IA: si no es un día válido se muestra tal cual (nunca se rompe la vista). */
const fecha = (valor: string) => {
  try {
    return formatearFechaCorta(valor);
  } catch {
    return valor;
  }
};

/** Códigos de `motivos` → frase en español (con los datos de la respuesta). */
export const TEXTOS_MOTIVO: Record<string, Traductor> = {
  MONTO_NO_COINCIDE: (r) => {
    const partes = [
      r.lectura.monto_centavos !== null
        ? `Monto: no coincide. El comprobante dice ${pesos(r.lectura.monto_centavos)}`
        : 'Monto: no coincide',
    ];
    if (r.reportado?.monto_centavos != null) {
      partes.push(`escribiste ${pesos(r.reportado.monto_centavos)}`);
    }
    partes.push(`el saldo del período es ${pesos(r.esperado.monto_centavos)}`);
    return `${partes.join(', ')}.`;
  },
  MONTO_SIN_DATO: (r) =>
    `Monto: la IA no lo encontró en la foto. El saldo del período es ${pesos(r.esperado.monto_centavos)}.`,
  FECHA_NO_COINCIDE: (r) =>
    r.lectura.fecha !== null && r.reportado?.fecha
      ? `Fecha: no coincide. El comprobante dice ${fecha(r.lectura.fecha)} y escribiste ${fecha(r.reportado.fecha)}.`
      : 'Fecha: no coincide con la que escribiste.',
  FECHA_SIN_DATO: (r) =>
    r.lectura.fecha === null
      ? 'Fecha: la IA no la encontró en la foto.'
      : 'Fecha: no hay una fecha escrita para comparar.',
  REFERENCIA_NO_COINCIDE: (r) =>
    `Referencia: la del comprobante no es la de este período (${r.esperado.referencia}).`,
  REFERENCIA_SIN_DATO: (r) =>
    `Referencia: la IA no la encontró en la foto. La de este período es ${r.esperado.referencia}.`,
};

const TEXTOS_IGUAL: Record<FilaLectura['campo'], Traductor> = {
  monto: (r) =>
    `Monto: coincide (${pesos(r.lectura.monto_centavos ?? r.esperado.monto_centavos)}).`,
  fecha: (r) => (r.lectura.fecha ? `Fecha: coincide (${fecha(r.lectura.fecha)}).` : 'Fecha: coincide.'),
  referencia: (r) => `Referencia: coincide (${r.esperado.referencia}).`,
};

const CAMPOS: { campo: FilaLectura['campo']; prefijo: string }[] = [
  { campo: 'monto', prefijo: 'MONTO' },
  { campo: 'fecha', prefijo: 'FECHA' },
  { campo: 'referencia', prefijo: 'REFERENCIA' },
];

/**
 * Qué coincidió y qué no, en el orden monto, fecha, referencia. Lo que no coincide sale de `motivos`
 * (traducidos); lo que coincide, de `comparacion`. Sin comparación (SIN_LECTURA) no hay filas: los
 * motivos de ese caso son textos técnicos del servidor y no se muestran.
 */
export function filasDeLectura(r: RespuestaLecturaComprobante): FilaLectura[] {
  if (r.semaforo === 'SIN_LECTURA' || r.comparacion === null) return [];
  const filas: FilaLectura[] = [];
  for (const { campo, prefijo } of CAMPOS) {
    const motivo = r.motivos.find((m) => m.startsWith(`${prefijo}_`) && m in TEXTOS_MOTIVO);
    if (motivo) {
      filas.push({
        campo,
        estado: motivo.endsWith('_NO_COINCIDE') ? 'DIFIERE' : 'SIN_DATO',
        texto: TEXTOS_MOTIVO[motivo](r),
      });
    } else if (r.comparacion[campo] === 'IGUAL') {
      filas.push({ campo, estado: 'IGUAL', texto: TEXTOS_IGUAL[campo](r) });
    }
  }
  return filas;
}

const FORMATO_DIA = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Lo que "Usar datos leídos" puede llenar: solo campos que la persona no ha escrito (vacíos o todavía
 * con el valor automático) y solo si la lectura trae un valor válido distinto. La fecha leída debe
 * caber entre el inicio del contrato y hoy. null si no hay nada que llenar.
 */
export function datosLeidosAplicables(entrada: {
  lectura: RespuestaLecturaComprobante['lectura'];
  monto: number | null;
  montoEscrito: boolean;
  fecha: string;
  fechaEscrita: boolean;
  minimo: string;
  hoy: string;
}): { monto?: number; fecha?: string } | null {
  const { lectura } = entrada;
  const resultado: { monto?: number; fecha?: string } = {};
  const montoLibre = entrada.monto === null || !entrada.montoEscrito;
  if (
    montoLibre &&
    typeof lectura.monto_centavos === 'number' &&
    Number.isInteger(lectura.monto_centavos) &&
    lectura.monto_centavos >= 1 &&
    lectura.monto_centavos !== entrada.monto
  ) {
    resultado.monto = lectura.monto_centavos;
  }
  if (
    !entrada.fechaEscrita &&
    lectura.fecha !== null &&
    FORMATO_DIA.test(lectura.fecha) &&
    lectura.fecha >= entrada.minimo &&
    lectura.fecha <= entrada.hoy &&
    lectura.fecha !== entrada.fecha
  ) {
    resultado.fecha = lectura.fecha;
  }
  return resultado.monto === undefined && resultado.fecha === undefined ? null : resultado;
}
