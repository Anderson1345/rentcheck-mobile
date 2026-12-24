// Cómo se dice un arreglo en la v6. El servidor no da título ni categoría: el dibujo sale de palabras de la
// descripción (LEEME §5, 32) y, si ninguna calza, son las herramientas. No decide nada sobre el arreglo.
import type { EstadoSolicitud, UrgenciaSolicitud } from '../api/mantenimiento';
import type { NombreDibujo } from '../componentes/v6/dibujos';

const POR_PALABRA: readonly [NombreDibujo, RegExp][] = [
  ['calentador', /calentador|agua caliente|gas\b/],
  ['timbre', /timbre|citofono|portero/],
  ['bombillo', /bombill|\bluz\b|luces|electric|enchufe|toma ?corriente|interruptor|lampara/],
  ['gota', /humedad|gotera|filtra|inunda|moho|mojad/],
  ['grifo', /grifo|lavaplatos|lavamanos|\bllave\b.*(agua|bano|cocina|ducha|lava)|gote|fuga|tuberia|sifon|desague/],
  ['tina', /ducha|bano|inodoro|sanitario|cisterna|tina/],
  ['puerta', /puerta|ventana|bisagra|chapa/],
  ['candado', /cerradura|candado|\breja\b/],
  ['rodillo', /pintura|pintar|pared|enchape|baldosa/],
  ['cocina', /estufa|horno|cocina|nevera|campana/],
];

const sinTildes = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

export function dibujoDeArreglo(descripcion: string): NombreDibujo {
  const texto = sinTildes(descripcion);
  return POR_PALABRA.find(([, patron]) => patron.test(texto))?.[0] ?? 'herramientas';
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
