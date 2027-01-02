// EA3 P0: las ayudas del portal contra el servidor de verdad: una unidad lista para publicar, su anuncio, la conversación y la
// visita; qué pestañas salen; y que la foto sube con su miniatura en un solo envío.
import { obtenerAnuncioDeUnidad } from '../src/api/anuncios';
import { listarConversaciones, obtenerConversacion } from '../src/api/conversaciones';
import { obtenerFicha } from '../src/api/ficha';
import { buscarAnuncios, obtenerAnuncio } from '../src/api/portal';
import { elegir } from './archivos';
import { arrendador, inquilino, type Persona } from './personas';
import { type Charla, charla, conVisita, listaParaPublicar } from './portal';
import { marcar } from './personas/comun';
import { red } from './red';

let c: Charla;
beforeAll(async () => {
  c = await charla({ titulo: 'Con buena luz' });
});

it('a la unidad lista no le falta nada', async () => {
  const a = await arrendador();
  const u = await listaParaPublicar(a);
  const hay = await a.pide(() => obtenerAnuncioDeUnidad(u.inmuebleId, u.unidadId));
  expect({ faltan: hay.faltan, anuncio: hay.anuncio, ocupada: hay.ocupada }).toEqual({ faltan: [], anuncio: null, ocupada: false });
});

it('el anuncio se ve sin cuenta, y con la de quien preguntó dice que ya hay conversación', async () => {
  const nadie = await inquilino();
  const visto = await nadie.pide(() => obtenerAnuncio(c.codigo));
  expect(visto.titulo).toBe('Con buena luz');
  expect((await c.i.pide(() => obtenerAnuncio(c.codigo))).contigo).toMatchObject({ conversacion_id: c.id });
  const lista = await c.i.pide(() => buscarAnuncios({ zonas: ['Niza'], maximo_centavos: 200_000_000, mascotas: true }));
  expect(lista.items.map((x) => x.codigo)).toContain(c.codigo);
});

it('la conversación la ven los dos, y la dirección solo llega con la visita confirmada', async () => {
  const antes = await c.i.pide(() => obtenerConversacion('inquilino', c.id));
  expect(JSON.stringify(antes)).not.toContain(c.direccion);
  await conVisita(c);
  const despues = await c.i.pide(() => obtenerConversacion('inquilino', c.id));
  expect(despues.visita?.lugar?.direccion).toBe(c.direccion);
  const deA = await c.a.pide(() => listarConversaciones('arrendador', { anuncioId: c.anuncio.id }));
  expect(deA.items.map((x) => x.id)).toEqual([c.id]);
});

it('una cuenta sin contrato ve Buscar, Guardados, Mensajes y Cuenta, y empieza en Buscar', async () => {
  const pestanas = (p: Persona) =>
    p.raiz?.root
      .findAll((n) => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function')
      .map((n) => String(n.props.accessibilityLabel).split(',')[0]);
  await c.i.abrir('/mi-panel', { deCero: true });
  expect([...new Set(pestanas(c.i))]).toEqual(['Buscar', 'Guardados', 'Mensajes', 'Cuenta']);
  expect(c.i.salto?.a).toBe('/buscar-arriendo');
});

it('una foto de la ficha sube con su miniatura, en un solo envío', async () => {
  const u = await listaParaPublicar(await arrendador(), { fotos: [] });
  await u.a.abrir({ pathname: '/inmueble/[id]/unidad/[unidadId]/fotos', params: { id: u.inmuebleId, unidadId: u.unidadId } }, { deCero: true });
  await marcar(u.a, 'Sala');
  elegir('sala.jpg');
  const desde = red.peticiones.length;
  await u.a.tocar('Tomar foto');
  await u.a.calma();
  const subidas = red.peticiones.slice(desde).filter((p) => p.metodo === 'POST');
  expect(subidas.map((p) => p.estado)).toEqual([201]);
  const { fotos } = await u.a.pide(() => obtenerFicha(u.inmuebleId, u.unidadId));
  expect(fotos).toHaveLength(1);
  expect(fotos[0].miniatura_url).not.toBe(fotos[0].foto_url);
});
