// EA3 P7: la respuesta se pierde en los envíos del portal que no se prueban en otro archivo. El servidor ya lo hizo: la app lo
// muestra como quedó y repetir no hace nada de más.
import { listarGuardados } from '../../src/api/portal';
import { inquilino } from '../personas';
import { publicado } from '../portal';
import { red } from '../red';
import { saltarADia, volverAlPresente } from '../tiempo';
import { elAnuncio, enAnuncio } from './publicar';

jest.setTimeout(180_000);
afterEach(async () => {
  red.normal();
  await volverAlPresente();
});
const envios = (patron: RegExp) => red.peticiones.filter((p) => p.metodo !== 'GET' && patron.test(p.ruta));

it('volver a mostrarlo', async () => {
  const p = await publicado();
  await p.a.abrir(enAnuncio(p.anuncio.id), { deCero: true });
  await p.a.tocar('Pausar');
  expect((await elAnuncio(p.a, p.anuncio.id)).situacion).toBe('PAUSADO');
  await p.a.abrir(enAnuncio(p.anuncio.id), { deCero: true });
  red.olvidar();
  red.cortarDespues(/POST .*\/activar$/);
  await p.a.tocar('Volver a mostrarlo');
  await p.a.calma();
  expect(envios(/activar$/)).toHaveLength(1);
  expect((await elAnuncio(p.a, p.anuncio.id)).situacion).toBe('VISIBLE');
  expect(p.a.hayBoton('Pausar')).toBe(true);
});

it('«Sigue libre»', async () => {
  const p = await publicado();
  await saltarADia(16);
  await p.a.entrar();
  await p.a.abrir(enAnuncio(p.anuncio.id), { deCero: true });
  expect(p.a.dice()).toContain('¿Sigue libre?');
  red.cortarDespues(/POST .*\/sigue-libre$/);
  await p.a.tocar('Sí, sigue libre');
  await p.a.calma();
  expect((await elAnuncio(p.a, p.anuncio.id)).situacion).toBe('VISIBLE');
  expect(p.a.dice()).not.toContain('¿Sigue libre?');
});

it('el corazón: se ve guardado, aunque no haya llegado la respuesta, y es uno solo', async () => {
  const p = await publicado();
  const i = await inquilino();
  await i.abrir(`/anuncio/${p.codigo}`, { deCero: true });
  red.cortarDespues(/POST \/inquilino\/guardados\//);
  await i.tocar('corazon');
  await i.calma();
  expect((await i.pide(listarGuardados)).map((g) => g.codigo)).toEqual([p.codigo]);
  await i.abrir('/guardados', { deCero: true });
  expect(i.porId(`guardado-${p.codigo}`)).toBeDefined();
});
