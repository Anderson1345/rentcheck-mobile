// Buscar en el celular: sin servidor y sin IA. Cada palabra escrita tiene que ser el comienzo de alguna palabra de lo
// que se busca, sin tildes ni mayúsculas.
export const MAXIMO_DE_ACCIONES = 5;

const llano = (texto: string) =>
  texto
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

const enPalabras = (texto: string) => llano(texto).split(/[^a-z0-9]+/).filter(Boolean);

/** Se escriben al hablar y no dicen qué se busca. */
const DE_RELLENO = new Set(
  'a al como de del el en es la las le les lo los me mi mis para por puedo que quiero se su sus tu un una y yo'.split(' '),
);

/** De lo escrito, lo que sirve para buscar: una letra suelta no dice nada, un número sí. */
function loEscrito(texto: string): string[] {
  const escritas = enPalabras(texto).filter((p) => p.length > 1 || /\d/.test(p));
  const conSentido = escritas.filter((p) => !DE_RELLENO.has(p));
  return conSentido.length > 0 ? conSentido : escritas;
}

export const seBusca = (texto: string): boolean => loEscrito(texto).length > 0;

export function hallar<T>(texto: string, cosas: readonly T[], comoSeLlama: (cosa: T) => string, maximo = Infinity): T[] {
  const escritas = loEscrito(texto);
  if (escritas.length === 0) return [];
  const halladas: T[] = [];
  for (const cosa of cosas) {
    if (halladas.length >= maximo) break;
    const suyas = enPalabras(comoSeLlama(cosa));
    if (escritas.every((p) => suyas.some((s) => s.startsWith(p)))) halladas.push(cosa);
  }
  return halladas;
}
