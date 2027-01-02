// El día y la hora de un instante, siempre en Bogotá. Un instante entra como Date: las 7:00 p. m. son las 00:00 UTC del día
// siguiente, y como texto se leería como ese otro día.
import { conMayuscula } from '../pagos/presentacion';
import { diaDeLaSemana, diaDeNegocio, diasEntre, formatearFechaLarga, horaBogota } from '../utilidades/fechas';

/** «AAAA-MM-DD» en Bogotá. */
export const diaDe = (instante: string): string => diaDeNegocio(new Date(instante));

/** «15:00» → «3:00 p. m.», en un solo renglón: con letra grande, «m.» no queda sola. */
export function horaEnPalabras(hora24: string): string {
  const [hora, minutos] = hora24.split(':');
  const h = Number(hora);
  return `${h % 12 === 0 ? 12 : h % 12}:${minutos}\u00a0${h < 12 ? 'a.' : 'p.'}\u00a0m.`;
}
export const horaDe = (instante: string): string => horaEnPalabras(horaBogota(instante));

const sinAnio = (dia: string) => formatearFechaLarga(dia).replace(/ de \d{4}$/, '');
/** «Sábado 26 de diciembre». */
export const diaCompleto = (dia: string): string => conMayuscula(`${diaDeLaSemana(dia)} ${sinAnio(dia)}`);
/** «sábado 26»: cabe en un título, y el número no queda solo en otro renglón. */
export const diaCorto = (dia: string): string => `${diaDeLaSemana(dia)}\u00a0${Number(dia.slice(8))}`;
/** «sábado 26 de diciembre, 10:00 a. m.». */
export const cuandoEs = (instante: string): string => {
  const dia = diaDe(instante);
  return `${diaDeLaSemana(dia)} ${sinAnio(dia)}, ${horaDe(instante)}`;
};

/** Las 15:00 de ese día en Bogotá, como lo recibe el servidor. */
export const instanteDe = (dia: string, hora24: string): string => {
  const [h, m] = hora24.split(':');
  return new Date(`${dia}T${h.padStart(2, '0')}:${m}:00-05:00`).toISOString();
};

/** «Hoy», «Ayer» o el día, para separar los mensajes. */
export function cualDia(dia: string, hoy: string): string {
  const hace = diasEntre(dia, hoy);
  if (hace === 0) return 'Hoy';
  if (hace === 1) return 'Ayer';
  return hace < 300 ? diaCompleto(dia) : formatearFechaLarga(dia);
}

export const yaPaso = (instante: string, ahora: number): boolean => Date.parse(instante) <= ahora;
