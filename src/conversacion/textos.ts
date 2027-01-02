// Una conversación en palabras, para los dos roles. Sin suponer el género de nadie ni decir cómo es (R36).
import type {
  Conversacion,
  ConversacionArrienda,
  ConversacionBusca,
  Presentacion,
  RolDeConversacion,
} from '../api/conversaciones';
import { plural } from '../panel/presentacion';
import { textoCierre, textoCodeudor, textoToca, textoVisita } from '../portal/textos';
import { formatearFechaLarga } from '../utilidades/fechas';
import { CUENTA_CERRADA } from './charla';
import { cuandoEs, horaDe, yaPaso } from './horas';

const conPunto = (partes: readonly (string | null)[]) =>
  partes.filter((p): p is string => p !== null).map((p) => `${p}.`).join(' ');

const CON_MASCOTA: Record<Presentacion['mascota'] & string, string> = {
  NO: '',
  GATO: ', con un gato',
  PERRO: ', con un perro',
  OTRA: ', con otra mascota',
};
/** «2 personas, con un gato». */
export const quienesVivirian = ({ personas, mascota }: Presentacion): string | null =>
  personas === null
    ? null
    : `${personas} ${plural(personas, 'persona', 'personas')}${mascota === null ? '' : (CON_MASCOTA[mascota] ?? ', con mascota')}`;

/** El renglón de la lista: «2 personas, con un gato. Tiene codeudor». */
export const resumenDePresentacion = (p: Presentacion): string =>
  [quienesVivirian(p), textoCodeudor(p.codeudor)].filter((t): t is string => t !== null).join('. ');

/** La tarjeta del chat. */
export function presentacionCompleta(p: Presentacion): string | null {
  const texto = conPunto([
    quienesVivirian(p),
    p.mudanza_desde === null ? null : `Se quiere mudar el ${formatearFechaLarga(p.mudanza_desde).replace(/ de \d{4}$/, '')}`,
    textoCodeudor(p.codeudor),
  ]);
  return texto === '' ? null : texto;
}

// ---- Con quién se habla ----

/** Lo que manda el servidor cuando el nombre no se puede mostrar. */
const SIN_NOMBRE = new Set(['Quien arrienda', 'Quien busca', CUENTA_CERRADA]);
/** Para decirlo dentro de una frase: «Falta que Marta responda». */
export const enFrase = (nombre: string, rol: RolDeConversacion): string =>
  SIN_NOMBRE.has(nombre) ? (rol === 'arrendador' ? 'quien preguntó' : 'quien arrienda') : nombre;

export const esDeArrienda = (c: Conversacion[RolDeConversacion]): c is ConversacionArrienda => 'quien_busca' in c;
/** Con quién y de qué lugar, según quién mira. */
export function conQuien(c: Conversacion[RolDeConversacion]): { nombre: string; lugar: string } {
  return esDeArrienda(c)
    ? { nombre: c.quien_busca.nombre, lugar: c.anuncio.unidad }
    : { nombre: (c as ConversacionBusca).anuncio.arrienda, lugar: c.anuncio.titulo };
}

// ---- Por qué no se puede escribir ----

/** null: se puede. `soloLeer`: el servidor dijo que ya no, y puede ser un bloqueo: no se dice nada más. */
export function porQueNoSeEscribe(c: Conversacion[RolDeConversacion], rol: RolDeConversacion, soloLeer: boolean): { titulo: string; texto: string } | null {
  const otra = enFrase(conQuien(c).nombre, rol);
  if (c.estado === 'CERRADA') return { titulo: textoCierre(c.motivo_cierre, rol), texto: 'Puedes leerla, pero ya no se escribe aquí.' };
  if (c.la_bloqueaste) return { titulo: `Bloqueaste a ${otra}`, texto: 'Puedes leer lo que hablaron. Para escribirle, quita el bloqueo.' };
  return soloLeer ? { titulo: 'Ya no se puede escribir en esta conversación', texto: 'Puedes leer lo que hablaron.' } : null;
}

// ---- La visita ----

/** Cómo va la visita en dos renglones. */
export function visitaEnPalabras(
  c: Conversacion[RolDeConversacion],
  rol: RolDeConversacion,
  ahora: number,
): { titulo: string; detalle: string } | null {
  const { visita } = c;
  if (!visita) return null;
  const otra = enFrase(conQuien(c).nombre, rol);
  const titulo = textoVisita(visita.estado);
  switch (visita.estado) {
    case 'PROPUESTA': {
      const quedan = visita.horarios.filter((h) => !yaPaso(h, ahora)).length;
      if (quedan === 0) return { titulo: 'Los horarios ya pasaron', detalle: rol === 'arrendador' ? 'Propón otros' : 'Pide otros' };
      const cuantos = `${quedan} ${plural(quedan, 'horario', 'horarios')}`;
      return rol === 'arrendador'
        ? { titulo, detalle: `Falta que ${otra} escoja entre ${cuantos}`.replace('entre 1 horario', 'el horario') }
        : { titulo: 'Te proponen visitar el lugar', detalle: `Hay ${cuantos} para escoger` };
    }
    case 'CONFIRMADA': {
      if (!visita.escogido) return { titulo, detalle: '' };
      return yaPaso(visita.escogido, ahora)
        ? { titulo: 'La visita ya pasó', detalle: `Era el ${cuandoEs(visita.escogido)}` }
        : { titulo, detalle: `El ${cuandoEs(visita.escogido)}` };
    }
    case 'NINGUNO_SIRVE':
      return { titulo, detalle: rol === 'arrendador' ? 'Propón otros' : `Falta que ${otra} proponga otros` };
    case 'CANCELADA':
      return { titulo: visita.cancelada_por_ti ? 'Cancelaste la visita' : titulo, detalle: visita.escogido ? `Era el ${cuandoEs(visita.escogido)}` : '' };
    default:
      return { titulo, detalle: '' };
  }
}

/** «Ya tienes otra visita a las 10:00 a. m.» null si no choca ninguna. */
export function textoChoque(horarios: readonly string[]): string | null {
  return horarios.length === 0 ? null : `Ya tienes otra visita el ${horarios.map(cuandoEs).join(' y el ')}.`;
}

// ---- En la lista de quien busca ----

const MAXIMO_RENGLON = 90;
const corto = (texto: string) => {
  const enUno = texto.replace(/\s+/g, ' ').trim();
  return enUno.length > MAXIMO_RENGLON ? `${enUno.slice(0, MAXIMO_RENGLON - 1).trimEnd()}…` : enUno;
};
/** Cómo va esa conversación, en un renglón. `espera`: le toca a quien mira. */
export function enLaLista(c: ConversacionBusca, ahora: number): { texto: string; espera: boolean } {
  if (c.estado === 'CERRADA' && c.toca !== 'ACEPTAR_CONTRATO') {
    return { texto: `${textoCierre(c.motivo_cierre, 'inquilino')}. Conversación cerrada`, espera: false };
  }
  switch (c.toca) {
    case 'ACEPTAR_CONTRATO':
    case 'ESCOGER_HORARIO':
      return { texto: textoToca(c.toca), espera: true };
    case 'RESPONDER':
      return { texto: c.ultimo_mensaje ? corto(c.ultimo_mensaje.texto) : textoToca(c.toca), espera: c.sin_leer > 0 };
    case 'IR_A_LA_VISITA':
      return { texto: c.visita?.escogido ? `Visita el ${cuandoEs(c.visita.escogido)}` : textoToca(c.toca), espera: false };
    case 'NADA':
      return { texto: c.la_bloqueaste ? 'Bloqueaste a esta persona' : 'Conversación cerrada', espera: false };
    default: {
      const sigue = c.visita?.estado === 'NINGUNO_SIRVE' ? visitaEnPalabras(c, 'inquilino', ahora)?.detalle : null;
      return { texto: sigue ?? textoToca('ESPERAR'), espera: false };
    }
  }
}

/** Quién y cuándo, para el lector de pantalla. */
export const aLas = (instante: string): string => `a las ${horaDe(instante)}`;
