// Mi panel del inquilino (R3-B): solo presentación de lo que responde el servidor (panel, estado de
// cuenta y solicitudes). Montos, estados y vencidos son del servidor; aquí solo se da formato, se cuenta
// cuántos días faltan para la fecha límite (día de Bogotá) y se elige qué parte de la lista mostrar.

import type { PuntualidadPanel } from '../api/inquilino';
import type { TonoEstado } from '../tema';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { diaDeLaSemana, diasEntre, formatearFechaLarga, hoyBogota } from '../utilidades/fechas';

/** Hasta 5 días antes de la fecha límite el chip pide atención (advertencia); antes, informa. */
const DIAS_AVISO = 5;

/** Chip de la tarjeta del próximo pago: "Faltan N días", "Vence hoy" o "Vencido hace N días". */
export function plazoDePago(
  fechaLimite: string,
  hoy: string = hoyBogota(),
): { texto: string; tono: TonoEstado } {
  const dias = diasEntre(hoy, fechaLimite);
  if (dias < 0) {
    const n = -dias;
    return { texto: `Vencido hace ${n} ${n === 1 ? 'día' : 'días'}`, tono: 'peligro' };
  }
  if (dias === 0) return { texto: 'Vence hoy', tono: 'advertencia' };
  return {
    texto: dias === 1 ? 'Falta 1 día' : `Faltan ${dias} días`,
    tono: dias <= DIAS_AVISO ? 'advertencia' : 'informacion',
  };
}

/** "Fecha límite: lunes 5 de octubre". */
export function textoFechaLimite(fechaLimite: string): string {
  const diaYMes = formatearFechaLarga(fechaLimite).split(' de ').slice(0, 2).join(' de ');
  return `Fecha límite: ${diaDeLaSemana(fechaLimite)} ${diaYMes}`;
}

/** "2 períodos vencidos · Total pendiente $ 3.000.000" (cantidad y total del servidor). */
export function textoVencidosPanel(cantidad: number, totalPendienteCentavos: number): string {
  const periodos = cantidad === 1 ? 'período vencido' : 'períodos vencidos';
  return `${cantidad} ${periodos} · Total pendiente ${centavosAPesosTexto(totalPendienteCentavos)}`;
}

/**
 * "8 de 9 pagos a tiempo" (B-87). Sale tal cual de la puntualidad que calcula el servidor; sin ella o con
 * `total` en 0 no hay línea (no se inventa un "0 de 0").
 */
export function textoPuntualidad(puntualidad: PuntualidadPanel | undefined | null): string | null {
  if (!puntualidad || !(puntualidad.total > 0)) return null;
  return `${puntualidad.a_tiempo} de ${puntualidad.total} pagos a tiempo`;
}

/** "hoy", "ayer" o "hace N días", por día de Bogotá. */
export function textoHace(creadoEn: string, ahora: Date = new Date()): string {
  const dias = Math.max(0, diasEntre(creadoEn, hoyBogota(ahora)));
  if (dias === 0) return 'hoy';
  if (dias === 1) return 'ayer';
  return `hace ${dias} días`;
}
