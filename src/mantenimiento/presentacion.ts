// Cómo se dice un arreglo en la v6. El servidor no da título ni categoría: el dibujo sale de palabras de la
// descripción (LEEME §5, 32) y, si ninguna calza, son las herramientas. No decide nada sobre el arreglo.
import type { EstadoSolicitud, UrgenciaSolicitud } from '../api/mantenimiento';
import type { NombreDibujo } from '../componentes/v6/dibujos';

const POR_PALABRA: readonly [NombreDibujo, string, RegExp][] = [
  ['calentador', 'Calentador', /calentador|agua caliente/],
  ['calentador', 'Gas', /gas\b/],
  ['timbre', 'Citófono', /citofono|portero/],
  ['timbre', 'Timbre', /timbre/],
  ['bombillo', 'Bombillo', /bombill/],
  ['bombillo', 'Luz', /\bluz\b|luces|electric|enchufe|toma ?corriente|interruptor|lampara/],
  ['gota', 'Humedad', /humedad|moho/],
  ['gota', 'Gotera', /gotera|filtra|inunda|mojad/],
  ['grifo', 'Lavaplatos', /lavaplatos/],
  ['grifo', 'Lavamanos', /lavamanos/],
  ['grifo', 'Agua', /grifo|\bllave\b.*(agua|bano|cocina|ducha)|gote|fuga|tuberia|sifon|desague/],
  ['tina', 'Inodoro', /inodoro|sanitario|cisterna/],
  ['tina', 'Ducha', /ducha|tina/],
  ['tina', 'Baño', /bano/],
  ['puerta', 'Ventana', /ventana/],
  ['puerta', 'Puerta', /puerta|bisagra|chapa/],
  ['candado', 'Cerradura', /cerradura|candado/],
  ['candado', 'Reja', /\breja\b/],
  ['rodillo', 'Pintura', /pintura|pintar/],
  ['rodillo', 'Pared', /pared|enchape|baldosa/],
  ['cocina', 'Estufa', /estufa|horno/],
  ['cocina', 'Nevera', /nevera/],
  ['cocina', 'Cocina', /cocina|campana/],
];

const sinTildes = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

const loQueDice = (descripcion: string) => {
  const texto = sinTildes(descripcion);
  return POR_PALABRA.find(([, , patron]) => patron.test(texto));
};

export const dibujoDeArreglo = (descripcion: string): NombreDibujo =>
  loQueDice(descripcion)?.[0] ?? 'herramientas';

type ConTitulo = { descripcion: string; titulo?: string | null };

/** El título que le puso quien arrienda; si no tiene, lo que contaron. */
export const tituloDeArreglo = ({ titulo, descripcion }: ConTitulo): string =>
  titulo?.trim() || descripcion;

const NOMBRE_CORTO = 18;

/**
 * Lo que va debajo de la figura: su título o la palabra que usaron («Citófono») y, si no se reconoce, cómo empieza lo
 * que contaron.
 */
export function nombreDeArreglo(arreglo: ConTitulo): string {
  const palabra = arreglo.titulo?.trim() ? null : loQueDice(arreglo.descripcion)?.[1];
  if (palabra) return palabra;
  const texto = tituloDeArreglo(arreglo).replace(/\s+/g, ' ').trim();
  if (texto.length <= NOMBRE_CORTO) return texto;
  const corte = texto.lastIndexOf(' ', NOMBRE_CORTO);
  return `${texto.slice(0, corte > 6 ? corte : NOMBRE_CORTO).replace(/[,.;:]$/, '')}…`;
}

interface Abierto {
  estado: EstadoSolicitud;
  urgencia: UrgenciaSolicitud;
}

/** «2 por hacer, 1 urgente», «1 sin empezar», «Todo al día», para la fila Arreglos. */
export function textoArreglosAbiertos(solicitudes: readonly Abierto[]): {
  texto: string;
  urgente: boolean;
} {
  const abiertos = solicitudes.filter((s) => s.estado !== 'RESUELTO');
  if (abiertos.length === 0) return { texto: 'Nada por arreglar', urgente: false };
  const urgentes = abiertos.filter((s) => s.urgencia === 'ALTO').length;
  const sinEmpezar = abiertos.filter((s) => s.estado === 'PENDIENTE').length;
  const base =
    sinEmpezar === abiertos.length
      ? `${sinEmpezar} sin empezar`
      : sinEmpezar === 0
        ? `${abiertos.length} en arreglo`
        : `${abiertos.length} por hacer`;
  return {
    texto: urgentes > 0 ? `${base}, ${urgentes} ${urgentes === 1 ? 'urgente' : 'urgentes'}` : base,
    urgente: urgentes > 0,
  };
}
