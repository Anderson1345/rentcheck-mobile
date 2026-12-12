// Fechas y nombres de mes tal como se leen en las pantallas del inquilino (v5). Solo formato.

import { conMayuscula, mesDelPeriodo } from '../../../pagos/presentacion';
import { formatearFechaLarga } from '../../../utilidades/fechas';

/** "2026-10-05T00:00:00.000Z" → "5 de octubre". */
export const diaYMes = (fecha: string) =>
  formatearFechaLarga(fecha).split(' de ').slice(0, 2).join(' de ');

/** "2026-10-01T00:00:00.000Z" → "Octubre". */
export const nombreDelMes = (periodo: string) => conMayuscula(mesDelPeriodo(periodo));
