import { caminoDeEnlace, codigoDeEnlace } from '../enlace';

it.each([
  ['https://rentcheck.test/a/K7M2QX9A', 'K7M2QX9A'],
  ['https://rentcheck.test/a/k7m2qx9a?x=1', 'K7M2QX9A'],
  ['/a/K7M2QX9A/', 'K7M2QX9A'],
  ['rentcheck://anuncio/K7M2QX9A', 'K7M2QX9A'],
  ['https://rentcheck.test/e/K7M2QX9A', null],
  ['https://rentcheck.test/a/../../x', null],
  ['', null],
])('%s → %s', (enlace, codigo) => expect(codigoDeEnlace(enlace)).toBe(codigo));

it('solo cambia el camino de un anuncio', () => {
  expect(caminoDeEnlace('https://rentcheck.test/a/K7M2QX9A')).toBe('/anuncio/K7M2QX9A');
  expect(caminoDeEnlace('/activar/RC-ABCD-2345')).toBe('/activar/RC-ABCD-2345');
});
