// Las visitas de hoy, para el Inicio de los dos roles. Sin la dirección: solo la dice la pantalla de la visita (R35).
import { horaBogota, hoyBogota } from '../utilidades/fechas';

/** Después de la hora, todavía puede ir de camino. */
const MARGEN_MS = 60 * 60_000;

/** «3:00 p. m.», en hora de Bogotá. Con espacios que no se parten: con letra grande, «m.» no queda sola en otro renglón. */
export function horaDeVisita(instante: string): string {
  const [hora, minutos] = horaBogota(instante).split(':');
  const h = Number(hora);
  return `${h % 12 === 0 ? 12 : h % 12}:${minutos}\u00a0${h < 12 ? 'a' : 'p'}.\u00a0m.`;
}

interface ConVisita {
  visita: { estado: string; escogido: string | null } | null;
}
export interface VisitaDeHoy<C> {
  conversacion: C;
  hora: string;
}

/** Las confirmadas para hoy que no han pasado, la más próxima primero. */
export function visitasDeHoy<C extends ConVisita>(conversaciones: readonly C[], ahora: Date): VisitaDeHoy<C>[] {
  // Con `Date`: a las 7 p. m. de Bogotá es medianoche UTC, y ese texto solo se leería como un día.
  const esHoy = (cuando: string) => hoyBogota(new Date(cuando)) === hoyBogota(ahora);
  return conversaciones
    .flatMap((conversacion) => {
      const { estado, escogido } = conversacion.visita ?? {};
      return estado === 'CONFIRMADA' && escogido && esHoy(escogido) && Date.parse(escogido) + MARGEN_MS > ahora.getTime()
        ? [{ conversacion, escogido }]
        : [];
    })
    .sort((a, b) => Date.parse(a.escogido) - Date.parse(b.escogido))
    .map(({ conversacion, escogido }) => ({ conversacion, hora: horaDeVisita(escogido) }));
}
