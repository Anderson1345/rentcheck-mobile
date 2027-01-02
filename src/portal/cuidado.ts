// Lo que se dice al reportar y al bloquear. Nunca que la otra persona se entera, ni de quién es la culpa.
import type { RolDeConversacion } from '../api/conversaciones';
import type { MotivoReporte } from '../api/portal';

/** Lo que manda el servidor cuando no hay un nombre que mostrar: no se le dice «Bloquear a Cuenta cerrada». */
const SIN_NOMBRE: Record<string, string> = {
  'Quien arrienda': 'quien arrienda',
  'Quien busca': 'quien preguntó',
  'Cuenta cerrada': 'esta persona',
};
export const aQuien = (nombre: string | null | undefined): string => {
  const limpio = nombre?.trim() || 'Quien arrienda';
  return SIN_NOMBRE[limpio] ?? limpio;
};

/**
 * El servidor nunca dice quién reportó. Un mal trato, en cambio, pasa entre dos: la otra persona puede adivinarlo, así que no
 * se promete que no lo sabrá.
 */
export const quienSeEntera = (motivo: MotivoReporte | null): string =>
  motivo === 'ME_TRATO_MAL' ? 'No le decimos quién lo reportó' : 'La otra persona no sabrá que fuiste tú';

/** Dónde está la lista de cada rol. */
export const DONDE_SE_QUITA: Record<RolDeConversacion, string> = {
  arrendador: 'Cuenta, en «Quién ve lo tuyo»',
  inquilino: 'Cuenta, en «Mis datos»',
};
