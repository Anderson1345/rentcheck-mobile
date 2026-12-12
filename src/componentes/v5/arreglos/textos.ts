import type { EstadoSolicitud, UrgenciaSolicitud } from '@/api/mantenimiento';

export const estadoArreglo: Record<EstadoSolicitud, string> = {
  PENDIENTE: 'Sin iniciar',
  EN_PROCESO: 'En arreglo',
  RESUELTO: 'Resuelto',
};

export const urgenciaArreglo: Record<UrgenciaSolicitud, string> = {
  ALTO: 'Urgente',
  MEDIO: 'Pronto',
  BAJO: 'Puede esperar',
};

export function distintivoArreglo(urgencia: UrgenciaSolicitud) {
  return urgencia === 'ALTO' ? urgenciaArreglo.ALTO : undefined;
}
