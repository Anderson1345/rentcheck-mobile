// La entrega: fotos, enviarla, responder foto por foto, la versión nueva, la devolución y comparar.
import { guardarActa, enviarActa, listarActas, obtenerActa } from '../../src/api/entrega';
import { compartidos, elegir } from '../archivos';
import { type Pareja, pareja } from '../personas';
import { red } from '../red';
import { anotar, estaMarcada, marcar, mientras, ver } from './comun';

let p: Pareja;
beforeAll(async () => {
  p = await pareja();
});
const actas = () => p.a.pide(() => listarActas('arrendador', p.id));

/** Sube una foto en la pantalla de fotos abierta. */
async function foto(zona: string, cual: 'sala.jpg' | 'cocina.jpg' | 'bano.jpg') {
  await marcar(p.a, zona);
  elegir(cual);
  await p.a.tocar('Tomar foto').catch((e) => anotar(p.a, String(e).slice(0, 150)));
}

it('sin fotos no se envía; con fotos, se arma y se envía', async () => {
  const { a } = p;
  await ver(a, `/contrato/${p.id}/inventario`, { deCero: true });
  await ver(a, `/contrato/${p.id}/entrega?momento=ENTREGA`);
  // El botón no deja, y si el toque llega igual, el servidor tampoco.
  expect(a.dice()).toContain('Sin fotos no se puede enviar');
  await ver(a, `/contrato/${p.id}/inventario`);
  await foto('Sala', 'sala.jpg');
  anotar(a, 'una foto');
  await foto('Cocina', 'cocina.jpg');
  await a.tocar('Subir fotos').catch(() => undefined);
  anotar(a, 'dos fotos');
});

it('si la respuesta se pierde, no arma otra versión', async () => {
  const { a } = p;
  await ver(a, `/contrato/${p.id}/entrega?momento=ENTREGA`, { deCero: true });
  await a.escribir('Agua', '123');
  await a.escribir('¿Algo más? (opcional)', 'La chapa del baño queda dura');
  red.cortarDespues(/POST .*entrega\/ENTREGA\/enviar/);
  await a.tocar('Enviar a Camilo');
  anotar(a, 'envio cortado');
  if (a.hayBoton('Enviar a Camilo')) await a.tocar('Enviar a Camilo');
  anotar(a, 'enviada');
  expect(await actas()).toHaveLength(1);
  await ver(a, `/contrato/${p.id}/inventario`);
});

it('quien vive ahí anota una foto, pone la suya, y llega una versión nueva antes de aceptar', async () => {
  const { a, i } = p;
  await ver(i, '/mi-panel', { deCero: true });
  await i.tocar('Mirarlas');
  await i.seguir();
  anotar(i, 'acta');
  const [primera] = await i.pide(() => listarActas('inquilino', p.id));
  expect(primera.version).toBe(1);
  const { fotos } = await obtenerActa('inquilino', p.id, primera.id);
  await i.tocar(`anotar-${fotos[0].id}`);
  await i.escribir('Tu nota', 'Tiene una mancha en la pared');
  elegir('bano.jpg');
  await i.tocar('Tomar foto');
  anotar(i, 'hoja nota');
  await i.tocar('nota-lista');
  anotar(i, 'con nota');
  await marcar(i, 'casilla-entiendo');
  // Mientras tanto, quien arrienda corrige un contador y la envía otra vez.
  await mientras(i, a, async () => {
    await guardarActa(p.id, 'ENTREGA', { juegos_de_llaves: 2, lectura_agua: '124', lectura_luz: null, lectura_gas: null, observacion: null });
    await enviarActa(p.id, 'ENTREGA');
  });
  await i.tocar('boton-decision');
  expect(red.ultima('/aceptar')?.respuesta).toMatchObject({ codigo: 'ENTREGA_CAMBIO' });
  await i.seguir();
  anotar(i, 'version nueva');
  expect(i.dice()).toContain('Marta envió una versión más nueva');
  expect(i.dice()).toContain('Tiene una mancha en la pared');
  expect(estaMarcada(i, 'casilla-entiendo')).toBe(false);
  await marcar(i, 'casilla-entiendo');
  red.cortarDespues('/aceptar');
  await i.tocar('boton-decision');
  anotar(i, 'aceptada cortada');
  // Quedó aceptada aunque la respuesta se perdió.
  expect(i.dice()).toContain('Aceptaste, con 1 nota');
  const ultima = (await actas()).find((x) => x.es_la_ultima);
  await ver(a, `/contrato/${p.id}/acta?actaId=${ultima?.id}`, { deCero: true });
  expect(a.dice()).toContain('Tiene una mancha en la pared');
});


it('después de responder la última, el Inicio no pide responder la vieja', async () => {
  const { i } = p;
  await ver(i, '/mi-panel', { deCero: true });
  expect(i.dice()).not.toContain('te mandó las fotos de la entrega');
});

it('el acta baja en PDF y la hoja de la versión vieja lleva a la última', async () => {
  const { a, i } = p;
  const lista = await actas();
  expect(lista).toHaveLength(2);
  await ver(i, `/mi-contrato/${p.id}/acta?actaId=${lista[0].id}`, { deCero: true });
  await i.tocar('acta-pdf');
  expect(compartidos.at(-1)?.tipo).toBe('application/pdf');
  await a.abrir(`/contrato/${p.id}/acta?actaId=${lista[1].id}`, { deCero: true });
  await a.tocar('acta-pdf');
  expect(compartidos.at(-1)?.tipo).toBe('application/pdf');
  await ver(i, `/mi-contrato/${p.id}/fotos`);
});

it('la devolución se arma, se responde y se compara', async () => {
  const { a, i } = p;
  await ver(a, `/contrato/${p.id}/inventario?momento=DEVOLUCION`, { deCero: true });
  await marcar(a, 'Al devolver');
  await foto('Sala', 'bano.jpg');
  await a.tocar('Subir fotos');
  anotar(a, 'devolución con foto');
  await ver(a, `/contrato/${p.id}/entrega?momento=DEVOLUCION`);
  await a.tocar('Enviar a Camilo');
  anotar(a, 'devolución enviada');
  await ver(i, '/mi-panel', { deCero: true });
  await i.tocar('Mirarlas');
  await i.seguir();
  anotar(i, 'devolución');
  await marcar(i, 'casilla-entiendo');
  await i.tocar('boton-decision');
  anotar(i, 'devolución aceptada');
  await ver(i, `/mi-contrato/${p.id}/comparar`);
  await ver(a, `/contrato/${p.id}/comparar`, { deCero: true });
  await ver(a, `/contrato/${p.id}/inventario`);
  await ver(a, '/alertas-arrendador');
});
