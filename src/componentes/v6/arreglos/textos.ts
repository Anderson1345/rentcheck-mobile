import type { UrgenciaSolicitud } from '@/api/mantenimiento';

export const urgenciaArreglo: Record<UrgenciaSolicitud, string> = {
  ALTO: 'Urgente',
  MEDIO: 'Pronto',
  BAJO: 'Puede esperar',
};
