// Qué se puede hacer con un contrato (v5): las mismas condiciones de GestionarContrato, como datos. La app
// no calcula permisos ni plazos: estado, vínculo y los booleanos puede_* del servidor mandan.

import type { ContratoDetalle } from '../api/contratos';
import { accionesDisponibles, puedeCorregir, puedeSolicitarTerminacion } from './acciones';

export type ClaveOpcion =
  | 'incremento'
  | 'prorroga'
  | 'darAviso'
  | 'cancelarAviso'
  | 'solicitarTerminacion'
  | 'confirmarTerminacion'
  | 'cancelarTerminacion'
  | 'corregir'
  | 'corregirInquilino'
  | 'cancelarProgramado';

export interface OpcionContrato {
  clave: ClaveOpcion;
  titulo: string;
  explicacion: string;
  /** Con efecto legal (va en ladrillo). */
  legal: boolean;
  /** `aviso`: junto al aviso de la terminación en curso; `hoja`: en «Cambiar o terminar». */
  donde: 'aviso' | 'hoja';
}

const OPCIONES: Record<ClaveOpcion, Omit<OpcionContrato, 'clave'>> = {
  incremento: {
    titulo: 'Aplicar incremento',
    explicacion: 'Sube el canon con el IPC del año anterior.',
    legal: false,
    donde: 'hoja',
  },
  prorroga: {
    titulo: 'Prorrogar contrato',
    explicacion: 'Extiende la fecha de fin por un nuevo período.',
    legal: false,
    donde: 'hoja',
  },
  darAviso: {
    titulo: 'Dar aviso de no renovación',
    explicacion: 'Avisa que el contrato no se renovará al terminar.',
    legal: true,
    donde: 'hoja',
  },
  cancelarAviso: {
    titulo: 'Cancelar aviso',
    explicacion: 'Sin aviso, el contrato se prorroga solo al terminar.',
    legal: true,
    donde: 'hoja',
  },
  solicitarTerminacion: {
    titulo: 'Solicitar terminación anticipada',
    explicacion: 'Pide terminar antes de la fecha de fin, de mutuo acuerdo.',
    legal: true,
    donde: 'hoja',
  },
  confirmarTerminacion: {
    titulo: 'Confirmar terminación',
    explicacion: 'La otra parte pidió terminar.',
    legal: true,
    donde: 'aviso',
  },
  cancelarTerminacion: {
    titulo: 'Cancelar solicitud',
    explicacion: 'Retira tu solicitud de terminación; el contrato sigue.',
    legal: true,
    donde: 'aviso',
  },
  corregir: {
    titulo: 'Corregir datos',
    explicacion: 'Mientras el inquilino no vincule el contrato.',
    legal: false,
    donde: 'hoja',
  },
  corregirInquilino: {
    titulo: 'Corregir datos del inquilino',
    explicacion: 'Nombre, cédula y teléfono que escribiste.',
    legal: false,
    donde: 'hoja',
  },
  cancelarProgramado: {
    titulo: 'Cancelar contrato',
    explicacion: 'Todavía no ha empezado.',
    legal: true,
    donde: 'hoja',
  },
};

export function opcionesContrato(contrato: ContratoDetalle): OpcionContrato[] {
  const a = accionesDisponibles(contrato);
  const t = contrato.terminacion_anticipada;
  const solicitada = t?.estado === 'SOLICITADA';
  const corregir = puedeCorregir(contrato);
  const disponibles: [ClaveOpcion, boolean][] = [
    ['incremento', a.incremento],
    ['prorroga', a.prorroga],
    ['darAviso', a.darAviso],
    ['cancelarAviso', a.cancelarAviso],
    ['solicitarTerminacion', puedeSolicitarTerminacion(contrato)],
    ['confirmarTerminacion', solicitada && t?.puede_confirmar === true],
    ['cancelarTerminacion', solicitada && t?.puede_cancelar === true],
    ['corregir', corregir],
    ['corregirInquilino', corregir],
    ['cancelarProgramado', a.cancelarProgramado],
  ];
  return disponibles
    .filter(([, disponible]) => disponible)
    .map(([clave]) => ({ clave, ...OPCIONES[clave] }));
}

/** Lo que se pierde al cancelar un contrato programado (texto legal de siempre). */
export const TEXTO_CANCELAR_PROGRAMADO =
  'El contrato quedará Cancelado, no se borra nada, el código de acceso dejará de servir y las fechas quedan libres para otro contrato.';
