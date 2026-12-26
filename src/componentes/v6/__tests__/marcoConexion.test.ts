// EA1C C1: qué dice una pantalla sobre la conexión, según cómo van sus bloques. Siempre una sola cosa.
import { type Bloque, queSeVe } from '../MarcoConexion';

const datos: Bloque = { clase: 'datos' };
const esperando: Bloque = { clase: 'esperando' };
const boton: Bloque = { clase: 'boton' };
const fallo = (que: string): Bloque => ({ clase: 'fallo', que, reintentar: () => undefined });
const quieta = { conectando: false, sinSenal: false };
const conectando = { conectando: true, sinSenal: false };
const sinSenal = { conectando: false, sinSenal: true };

it.each([
  ['carga normal', [esperando], quieta, 'normal'],
  ['nada a la vista y el servidor dormido', [esperando, esperando], conectando, 'conectando'],
  ['un bloque falló y otro sigue esperando', [fallo('a'), esperando], conectando, 'conectando'],
  ['fallaron todos', [fallo('a'), fallo('b')], sinSenal, 'no-cargo'],
  ['con datos, mientras despierta', [datos, esperando], conectando, 'barra-conectando'],
  ['con datos, y algo no llegó', [datos, fallo('a')], quieta, 'barra-no-cargo'],
  ['con datos y sin señal', [datos], sinSenal, 'barra-no-cargo'],
  ['un formulario, mientras despierta', [], conectando, 'barra-conectando'],
  ['entrar: lo dice su botón', [boton], conectando, 'normal'],
  ['un formulario sin novedad', [], quieta, 'normal'],
] as const)('%s', (_caso, bloques, conexion, modo) => {
  expect(queSeVe(bloques, conexion).modo).toBe(modo);
});

it('nombra lo primero que falló, de arriba abajo', () => {
  expect(queSeVe([fallo('tus contratos'), fallo('tus pagos')], sinSenal)).toMatchObject({
    que: 'tus contratos',
  });
});
