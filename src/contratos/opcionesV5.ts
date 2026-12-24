// Qué se puede hacer con un contrato (v5), como datos. La app no calcula permisos ni
// plazos: estado, vínculo y los booleanos puede_* del servidor mandan.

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
  /** Con efecto legal (va en el grupo «Terminar»). */
  legal: boolean;
  /** `aviso`: junto al aviso de la terminación en curso; `hoja`: en «Cambiar o terminar». */
  donde: 'aviso' | 'hoja';
}

const OPCIONES: Record<ClaveOpcion, Omit<OpcionContrato, 'clave'>> = {
  incremento: {
    titulo: 'Subir el arriendo',
    explicacion: 'Una vez al año, con el IPC del año anterior.',
    legal: false,
    donde: 'hoja',
  },
  prorroga: {
    titulo: 'Alargar el contrato',
    explicacion: 'Más meses, mismo valor.',
    legal: false,
    donde: 'hoja',
  },
  darAviso: {
    titulo: 'No renovar',
    explicacion: 'Avisas que termina en su fecha.',
    legal: true,
    donde: 'hoja',
  },
  cancelarAviso: {
    titulo: 'Cancelar aviso',
    explicacion: 'Sin aviso, el contrato se renueva solo al terminar.',
    legal: true,
    donde: 'hoja',
  },
  solicitarTerminacion: {
    titulo: 'Terminar de común acuerdo',
    explicacion: 'Antes de la fecha final. Los dos deben aceptar.',
    legal: true,
    donde: 'hoja',
  },
  confirmarTerminacion: {
    titulo: 'Revisar la solicitud',
    explicacion: 'La otra parte pidió terminar.',
    legal: true,
    donde: 'aviso',
  },
  cancelarTerminacion: {
    titulo: 'Cancelar mi solicitud',
    explicacion: 'Retira tu solicitud de terminación; el contrato sigue.',
    legal: true,
    donde: 'aviso',
  },
  corregir: {
    titulo: 'Corregir el contrato',
    explicacion: 'Antes de que use su código.',
    legal: false,
    donde: 'hoja',
  },
  corregirInquilino: {
    titulo: 'Corregir los datos de la persona',
    explicacion: 'Nombre, cédula y celular.',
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
