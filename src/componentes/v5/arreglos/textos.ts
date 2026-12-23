import type { EstadoSolicitud, UrgenciaSolicitud } from '@/api/mantenimiento';
import { formatearFechaLarga } from '@/utilidades/fechas';

export const estadoArreglo: Record<EstadoSolicitud, string> = {
  PENDIENTE: 'Sin iniciar',
  EN_PROCESO: 'En arreglo',
  RESUELTO: 'Resuelto',
};

/** «Sin iniciar · creado el 1 de octubre de 2026»: el día de Bogotá en que se pidió. */
export const estadoYFecha = (estado: EstadoSolicitud, creadoEn: string) =>
  `${estadoArreglo[estado]} · creado el ${formatearFechaLarga(creadoEn)}`;

export const urgenciaArreglo: Record<UrgenciaSolicitud, string> = {
  ALTO: 'Urgente',
  MEDIO: 'Pronto',
  BAJO: 'Puede esperar',
};

export function distintivoArreglo(urgencia: UrgenciaSolicitud) {
  return urgencia === 'ALTO' ? urgenciaArreglo.ALTO : undefined;
}
