// Los horarios de una visita: los que se sugieren, los que se pueden y los que ya no. Todo en hora de Bogotá, sin importar la
// zona del teléfono. Puro.
import { festivosColombia } from '../cobro/festivos';
import { diaDeLaSemana, hoyBogota } from '../utilidades/fechas';
import { diaDe, instanteDe } from './horas';

export const MAXIMO_HORARIOS = 3;
export const HORAS_SUGERIDAS = ['09:00', '10:00', '15:00', '17:00'] as const;
const DIAS_SUGERIDOS = 3;
const HORA_MS = 3_600_000;
const DIA_MS = 24 * HORA_MS;
/** El servidor acepta de una hora en adelante y hasta 30 días. Un minuto de más: entre tocar y llegar pasa algo de tiempo. */
const DESDE_MS = HORA_MS + 60_000;
const DIAS_HACIA_ADELANTE = 30;

export const sumarDias = (dia: string, dias: number): string =>
  new Date(Date.parse(`${dia}T12:00:00Z`) + dias * DIA_MS).toISOString().slice(0, 10);

export type PorQueNoSePuede = 'pronto' | 'lejos';
export function porQueNoSePuede(instante: string, ahora: number): PorQueNoSePuede | null {
  const falta = Date.parse(instante) - ahora;
  if (falta < DESDE_MS) return 'pronto';
  return falta > DIAS_HACIA_ADELANTE * DIA_MS ? 'lejos' : null;
}
export const sePuede = (instante: string, ahora: number): boolean => porQueNoSePuede(instante, ahora) === null;

/** Qué días se pueden escoger a mano. */
export const rangoDeDias = (ahora: number): { desde: string; hasta: string } => {
  const hoy = hoyBogota(new Date(ahora));
  return { desde: hoy, hasta: sumarDias(hoy, DIAS_HACIA_ADELANTE) };
};

/** Un día en que la gente suele poder: ni domingo ni festivo. Los demás se ponen a mano. */
const sirve = (dia: string) => diaDeLaSemana(dia) !== 'domingo' && !festivosColombia(Number(dia.slice(0, 4))).includes(dia);
/** Los tres próximos, desde mañana. */
export function diasSugeridos(ahora: number): string[] {
  const dias: string[] = [];
  const hoy = hoyBogota(new Date(ahora));
  for (let n = 1; dias.length < DIAS_SUGERIDOS && n < 15; n += 1) {
    const dia = sumarDias(hoy, n);
    if (sirve(dia)) dias.push(dia);
  }
  return dias;
}

/**
 * Los que empiezan marcados: los de la propuesta anterior que todavía sirvan o, si no hay, uno por la mañana y otro por la
 * tarde del primer día y uno del segundo. Ninguno a una hora que ya esté ocupada.
 */
export function horariosPuestos(ahora: number, anteriores: readonly string[], ocupados: ReadonlySet<string>): string[] {
  const siguen = anteriores.filter((h) => sePuede(h, ahora));
  if (siguen.length > 0) return enOrden(siguen);
  const [uno, dos] = diasSugeridos(ahora);
  return [instanteDe(uno, '10:00'), instanteDe(uno, '15:00'), instanteDe(dos, '17:00')].filter((h) => !ocupados.has(h));
}

export const enOrden = (horarios: readonly string[]): string[] =>
  [...new Set(horarios)].sort((a, b) => Date.parse(a) - Date.parse(b));

/** Los días con sus horas: los sugeridos y los que se pusieron a mano, en orden y sin repetir. */
export function porDias(ahora: number, puestos: readonly string[]): { dia: string; horarios: string[] }[] {
  const sugeridos = diasSugeridos(ahora).flatMap((dia) => HORAS_SUGERIDAS.map((hora) => instanteDe(dia, hora)));
  const dias = new Map<string, string[]>();
  for (const h of enOrden([...sugeridos, ...puestos])) dias.set(diaDe(h), [...(dias.get(diaDe(h)) ?? []), h]);
  return [...dias].map(([dia, horarios]) => ({ dia, horarios }));
}

/** El mismo instante escrito de dos formas es el mismo horario. */
export const mismosHorarios = (a: readonly string[], b: readonly string[]): boolean =>
  JSON.stringify(enOrden(a).map((h) => Date.parse(h))) === JSON.stringify(enOrden(b).map((h) => Date.parse(h)));
