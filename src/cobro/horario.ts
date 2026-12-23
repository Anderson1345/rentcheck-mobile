// Horario de contacto de cobro (P1-A2, Ley 2300 de 2023): lunes a viernes de 7:00 a. m. a 7:00 p. m.
// (hasta las 18:59) y sábados de 8:00 a. m. a 3:00 p. m. (hasta las 14:59); nunca domingos ni festivos
// de Colombia. La hora es la de Colombia (UTC-5 fijo, sin horario de verano), igual que utilidades/fechas:
// no depende de la zona del teléfono. Función pura: recibe el instante.
import { esFestivoColombia } from './festivos';

const DESFASE_BOGOTA_MS = -5 * 60 * 60 * 1000;

export const TEXTO_FUERA_DE_HORARIO =
  'Fuera del horario de contacto de la Ley 2300 de 2023 (lun–vie 7 a. m.–7 p. m., sáb 8 a. m.–3 p. m., sin domingos ni festivos).';

/** Hasta qué hora se puede escribir ese día («7 p. m.», los sábados «3 p. m.»); null fuera del horario. */
export function horaDeCierre(instante: Date): string | null {
  if (!puedeContactar(instante)) return null;
  const esSabado = new Date(instante.getTime() + DESFASE_BOGOTA_MS).getUTCDay() === 6;
  return esSabado ? '3 p. m.' : '7 p. m.';
}

/** ¿En ese instante se puede contactar a un deudor? */
export function puedeContactar(instante: Date): boolean {
  const local = new Date(instante.getTime() + DESFASE_BOGOTA_MS);
  const diaSemana = local.getUTCDay(); // 0 domingo … 6 sábado
  if (diaSemana === 0) return false;
  if (esFestivoColombia(local.toISOString().slice(0, 10))) return false;
  const minutos = local.getUTCHours() * 60 + local.getUTCMinutes();
  if (diaSemana === 6) return minutos >= 8 * 60 && minutos < 15 * 60;
  return minutos >= 7 * 60 && minutos < 19 * 60;
}
