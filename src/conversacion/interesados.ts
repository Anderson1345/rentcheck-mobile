// Quienes preguntaron, en grupos que salen solo de a quién le toca y de la visita. Adentro de cada grupo van tal como los manda
// el servidor: por orden de llegada, sin ningún otro orden (R36).
import type { ConversacionArrienda } from '../api/conversaciones';
import { yaPaso } from './horas';

export type GrupoDeInteresados = 'responder' | 'visita' | 'paso' | 'espera' | 'cerradas';
const TITULO: Record<GrupoDeInteresados, string> = {
  responder: 'Por responder',
  visita: 'Con visita',
  paso: 'Su visita ya pasó',
  espera: 'Falta que respondan',
  cerradas: 'Conversaciones cerradas',
};

export function grupoDe(c: ConversacionArrienda, ahora: number): GrupoDeInteresados {
  if (c.estado === 'CERRADA' || c.la_bloqueaste) return 'cerradas';
  if (c.toca === 'RESPONDER' || c.toca === 'PROPONER_OTRO_HORARIO') return 'responder';
  if (c.visita?.estado === 'CONFIRMADA' && c.visita.escogido) return yaPaso(c.visita.escogido, ahora) ? 'paso' : 'visita';
  return 'espera';
}

export function enGrupos(
  lista: readonly ConversacionArrienda[],
  ahora: number,
): { clave: GrupoDeInteresados; titulo: string; personas: ConversacionArrienda[] }[] {
  return (Object.keys(TITULO) as GrupoDeInteresados[])
    .map((clave) => ({ clave, titulo: TITULO[clave], personas: lista.filter((c) => grupoDe(c, ahora) === clave) }))
    .filter((g) => g.personas.length > 0);
}
