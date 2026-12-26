// EA1C C1: qué dice una pantalla sobre la conexión, según cómo van sus bloques. Siempre una sola cosa.
import { type Bloque, queSeVe } from '../MarcoConexion';

const datos: Bloque = { clase: 'datos' };
const esperando: Bloque = { clase: 'esperando' };
const boton: Bloque = { clase: 'boton' };
const fallo = (que: string): Bloque => ({ clase: 'fallo', que, reintentar: () => undefined });
const quieta = { conectando: false, sinSenal: false, sinInternet: false };
const conectando = { ...quieta, conectando: true };
const sinSenal = { ...quieta, sinSenal: true };
/** Falta internet: mientras se espera, cuando ya falló y sin que nada de esta pantalla dependa de eso. */
const esperandoSinRed = { ...conectando, sinInternet: true };
const falloSinRed = { ...sinSenal, sinInternet: true };
const sinRedYNadaPendiente = { ...quieta, sinInternet: true };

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
  ['sin internet y nada a la vista', [esperando], esperandoSinRed, 'sin-internet'],
  ['sin internet, y ya se cansó de esperar', [fallo('a')], falloSinRed, 'sin-internet'],
  ['sin internet, con datos', [datos, esperando], esperandoSinRed, 'barra-sin-internet'],
  ['sin internet, y algo no llegó', [datos, fallo('a')], falloSinRed, 'barra-sin-internet'],
  ['sin internet, un formulario que envía', [], esperandoSinRed, 'barra-sin-internet'],
  ['sin internet, entrar: lo dice su botón', [boton], esperandoSinRed, 'normal'],
  ['sin internet, pero aquí no falta nada', [datos], sinRedYNadaPendiente, 'normal'],
] as const)('%s', (_caso, bloques, conexion, modo) => {
  expect(queSeVe(bloques, conexion).modo).toBe(modo);
});

it('nombra lo primero que falló, de arriba abajo', () => {
  expect(queSeVe([fallo('tus contratos'), fallo('tus pagos')], sinSenal)).toMatchObject({
    que: 'tus contratos',
  });
});
