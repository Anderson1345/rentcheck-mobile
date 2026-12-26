// Qué se puede hacer con un contrato, como datos. La app no calcula permisos ni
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
  /** Con efecto legal (va en el grupo «Terminar»). */
  legal: boolean;
  /** `aviso`: junto al aviso de la terminación en curso; lo demás, en «Cambiar o terminar». */
  donde: 'aviso' | 'cambiar';
}

const OPCIONES: Record<ClaveOpcion, Omit<OpcionContrato, 'clave'>> = {
  incremento: {
    titulo: 'Subir el arriendo',
    legal: false,
    donde: 'cambiar',
  },
  prorroga: {
    titulo: 'Alargar el contrato',
    legal: false,
    donde: 'cambiar',
  },
  darAviso: {
    titulo: 'No renovar',
    legal: true,
    donde: 'cambiar',
  },
  cancelarAviso: {
    titulo: 'Cancelar aviso',
    legal: true,
    donde: 'cambiar',
  },
  solicitarTerminacion: {
    titulo: 'Terminar de común acuerdo',
    legal: true,
    donde: 'cambiar',
  },
  confirmarTerminacion: {
    titulo: 'Revisar la solicitud',
    legal: true,
    donde: 'aviso',
  },
  cancelarTerminacion: {
    titulo: 'Cancelar mi solicitud',
    legal: true,
    donde: 'cambiar',
  },
  corregir: {
    titulo: 'Corregir el contrato',
    legal: false,
    donde: 'cambiar',
  },
  corregirInquilino: {
    titulo: 'Corregir los datos de la persona',
    legal: false,
    donde: 'cambiar',
  },
  cancelarProgramado: {
    titulo: 'Cancelar contrato',
    legal: true,
    donde: 'cambiar',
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
