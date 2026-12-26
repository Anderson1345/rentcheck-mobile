// C8: texto normal con contraste de 4,5 a 1 o más en cada fondo donde la app lo pone.
import { v6 } from '../tema';

const c = v6.colores;
type Color = keyof typeof c;

const canal = (x: number) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
const luz = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => canal(parseInt(hex.slice(i, i + 2), 16) / 255));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
function contraste(a: Color, b: Color): number {
  const [claro, oscuro] = [luz(c[a]), luz(c[b])].sort((x, y) => y - x);
  return (claro + 0.05) / (oscuro + 0.05);
}

const TEMAS: Color[] = ['cielo', 'menta', 'ambarSuave', 'durazno', 'rojoSuave', 'azulSuave', 'verdeSuave', 'gris'];
const FONDOS: Color[] = ['fondo', 'relleno', 'losa', 'losaSombra', ...TEMAS];
const TEXTOS: Color[] = ['tinta', 'apoyo', 'rojo', 'verde', 'azul'];

it.each(TEXTOS.flatMap((t) => FONDOS.map((f) => [t, f] as const)))('%s sobre %s', (texto, fondo) => {
  expect(contraste(texto, fondo)).toBeGreaterThanOrEqual(4.5);
});

it.each([
  ['tinta', 'ambar'],
  ['sobreTinta', 'tinta'],
  ['sobreTinta', 'rojo'],
  ['sobreTinta', 'verde'],
  ['sobreTinta', 'azul'],
] as const)('%s sobre %s', (texto, fondo) => {
  expect(contraste(texto, fondo)).toBeGreaterThanOrEqual(4.5);
});
