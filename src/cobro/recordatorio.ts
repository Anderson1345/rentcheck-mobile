// Lógica pura del recordatorio de cobro (P1-A2): por qué un botón queda deshabilitado, cuánto se debe según
// el estado de cuenta y desde qué fecha. Nada de esto decide reglas de negocio nuevas: la mora la dice el
// servidor (estados VENCIDO y PARCIAL, `dias_mora` del Panel); aquí solo se arma el texto del mensaje.
import { puedeContactar } from './horario';

export type MotivoBloqueo = 'sin_telefono' | 'ya_enviado' | 'fuera_de_horario';

/** Por qué no se puede enviar ahora, o null si se puede. Sin teléfono manda; luego "ya enviado hoy". */
export function motivoBloqueo(datos: {
  numero: string | null;
  yaEnviadoHoy: boolean;
  ahora: Date;
}): MotivoBloqueo | null {
  if (datos.numero === null) return 'sin_telefono';
  if (datos.yaEnviadoHoy) return 'ya_enviado';
  if (!puedeContactar(datos.ahora)) return 'fuera_de_horario';
  return null;
}

/** La fecha límite de un período en mora, a partir de hoy y de los días de mora que da el servidor. */
export function fechaLimiteDeMora(hoy: string, diasMora: number): string {
  const ms = Date.parse(`${hoy}T00:00:00Z`) - diasMora * 24 * 60 * 60 * 1000;
  return new Date(ms).toISOString().slice(0, 10);
}
