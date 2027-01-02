// EA3 P3 contra el servidor de verdad: la visita de punta a punta con dos cuentas, con la respuesta perdida en cada envío, los
// choques, la dirección que se va al cancelar y «No vino» con el reloj adelantado.
import { Linking } from 'react-native';

import { cancelarVisita, cerrarConversacion, obtenerConversacion, proponerVisita } from '../../src/api/conversaciones';
import { horaDe } from '../../src/conversacion/horas';
import { diasSugeridos } from '../../src/conversacion/horarios';
import { olvidarCharlas } from '../../src/conversacion/memoria';
import { inquilino } from '../personas';
import { marcar, mientras } from '../personas/comun';
import { type Charla, charla, conVisita, enHoras, pregunta } from '../portal';
import { red } from '../red';
import { saltarADia, volverAlPresente } from '../tiempo';

jest.setTimeout(240_000);
beforeEach(olvidarCharlas);
afterEach(async () => {
  red.normal();
  await volverAlPresente();
});

const envios = (patron: RegExp) => red.peticiones.filter((p) => p.metodo === 'POST' && patron.test(p.ruta));
const deBusca = (c: Charla) => c.i.pide(() => obtenerConversacion('inquilino', c.id));
const deArrienda = (c: Charla) => c.a.pide(() => obtenerConversacion('arrendador', c.id));
/** Todo lo que el teléfono tiene en memoria de las consultas, como texto. */
const enMemoria = (c: Charla) => JSON.stringify(c.i.cliente.getQueryCache().getAll().map((q) => q.state.data));

it('proponer, escoger y cancelar, con la respuesta perdida en cada paso; la dirección solo mientras toca', async () => {
  const c = await charla();
  // Quien arrienda propone: los sugeridos ya vienen marcados, y quién recibe, puesto.
  await c.a.abrir(`/interesado/${c.id}`, { deCero: true });
  await c.a.tocar('Proponer una visita');
  await c.a.seguir();
  expect(c.a.dice()).toContain('¿Cuándo puede ir Camilo?');
  expect(c.a.valorDe('¿Quién recibe?')).toBe('Marta Ríos');
  red.olvidar();
  red.cortarDespues(/POST .*\/visitas$/);
  await c.a.tocar('Enviar a Camilo');
  // Se perdió la respuesta: la app miró cómo quedó y no la mandó otra vez.
  expect(envios(/visitas$/)).toHaveLength(1);
  expect(c.a.salto).toEqual({ como: 'dismissTo', a: { pathname: '/interesado/[id]', params: { id: c.id } } });
  await c.a.seguir();
  expect(c.a.dice()).toContain('Visita por confirmar');
  const { visita } = await deArrienda(c);
  expect(visita?.horarios).toHaveLength(3);

  // Quien busca escoge.
  await c.i.abrir(`/charla/${c.id}`, { deCero: true });
  expect(enMemoria(c)).not.toContain(c.direccion);
  await c.i.tocar('Escoger un horario');
  await c.i.seguir();
  expect(c.i.dice()).toContain('La dirección te llega al confirmar');
  expect(c.i.dice()).toContain('No pagues antes de ver el lugar y firmar');
  await c.i.tocar('confirmar-visita');
  expect(c.i.dice()).toContain('Escoge uno de los horarios.');
  await marcar(c.i, `horario-${visita!.horarios[1]}`);
  red.cortarDespues(/POST .*\/escoger$/);
  await c.i.tocar('confirmar-visita');
  await c.i.calma();
  expect(c.i.dice()).toContain(c.direccion);
  expect(c.i.dice()).toContain(`A las ${horaDe(visita!.horarios[1])} Te recibe Marta Ríos`);
  expect(c.i.dice()).toContain('Mira esto cuando estés allá');

  // Las salidas del teléfono; la dirección solo va a la app de mapas.
  const abiertos: string[] = [];
  const espia = jest.spyOn(Linking, 'openURL').mockImplementation(async (url) => void abiertos.push(url));
  await c.i.tocar('Cómo llegar, en la app de mapas');
  await c.i.tocar('Abrir el calendario en ese día');
  espia.mockRestore();
  expect(decodeURIComponent(abiertos[0])).toContain(c.direccion);
  expect(decodeURIComponent(abiertos[1])).not.toContain(c.direccion);

  // Las casillas quedan en el teléfono, sin nada personal.
  await marcar(c.i, 'mirar-agua');
  await c.i.abrir('/mensajes', { deCero: true });
  expect(enMemoria(c)).toContain(c.direccion);
  await c.i.abrir(`/charla/${c.id}/visita`);
  expect(c.i.opcion('Abre la ducha y la cocina a la vez')?.props.accessibilityState.checked).toBe(true);

  // No puede ir: se va de la pantalla, de la conversación y de la lista.
  await c.i.tocar('cancelar-visita');
  red.cortarDespues(/POST .*\/cancelar$/);
  await c.i.tocar('confirmar-cancelar');
  await c.i.calma();
  expect(c.i.dice()).toContain('Cancelaste la visita');
  expect(c.i.dice()).not.toContain(c.direccion);
  expect(enMemoria(c)).not.toContain(c.direccion);
  await c.a.abrir(`/interesado/${c.id}`, { deCero: true });
  expect(c.a.dice()).toContain('La visita se canceló');
  expect(c.a.hayBoton('Proponer una visita')).toBe(true);
});

it('ninguno sirve: quien arrienda lo ve y propone otros', async () => {
  const c = await charla();
  await c.a.pide(() => proponerVisita(c.id, { horarios: [enHoras(30)], recibe: 'Marta' }));
  await c.i.abrir(`/charla/${c.id}/visita`, { deCero: true });
  red.cortarDespues(/POST .*\/ninguno-sirve$/);
  await c.i.tocar('ninguno-sirve');
  await c.i.calma();
  expect(c.i.dice()).toContain('Ningún horario sirvió');
  await c.a.abrir(`/interesado/${c.id}`, { deCero: true });
  expect(c.a.hayBoton('Proponer otros horarios')).toBe(true);
});

it('la otra persona la canceló o la cambió mientras se miraba: se dice y se ve la de ahora, sin la dirección', async () => {
  const c = await charla();
  const { visitaId } = await conVisita(c);
  await c.i.abrir(`/charla/${c.id}/visita`, { deCero: true });
  expect(c.i.dice()).toContain(c.direccion);
  await mientras(c.i, c.a, () => cancelarVisita('arrendador', c.id, visitaId));
  // Ya estaba cancelada: cancelarla otra vez no es un error.
  await c.i.tocar('cancelar-visita');
  await c.i.tocar('confirmar-cancelar');
  await c.i.calma();
  expect(c.i.dice()).toContain('La visita se canceló');
  expect(enMemoria(c)).not.toContain(c.direccion);

  const primera = (await mientras(c.i, c.a, () => proponerVisita(c.id, { horarios: [enHoras(40)], recibe: 'Marta' }))).visita!;
  await c.i.abrir(`/charla/${c.id}/visita`, { deCero: true });
  const nueva = (await mientras(c.i, c.a, () => proponerVisita(c.id, { horarios: [enHoras(60)], recibe: 'Marta' }))).visita!;
  await c.i.tocar('confirmar-visita');
  await c.i.calma();
  expect(c.i.dice()).toContain('La visita cambió mientras tanto');
  expect(c.i.porId(`horario-${primera.horarios[0]}`)).toBeUndefined();
  expect(c.i.porId(`horario-${nueva.horarios[0]}`)).toBeDefined();
  expect((await deBusca(c)).visita?.estado).toBe('PROPUESTA');
});

it('cambiar la hora: avisa que la de antes ya no vale, y dice cuál choca con otra visita', async () => {
  const c = await charla();
  const luisa = await inquilino('Luisa Duarte');
  const otra = await pregunta(luisa, c.codigo);
  const { horario } = await conVisita({ ...c, i: luisa, id: otra.id }, 50);
  await conVisita(c, 72);
  await c.a.abrir('/interesados', { deCero: true });
  await c.a.abrir(`/interesado/${c.id}/visita`);
  await c.a.tocar('cambiar-hora');
  await c.a.seguir();
  expect(c.a.dice()).toContain('esa hora ya no vale');
  await c.a.pide(() => proponerVisita(c.id, { horarios: [horario], recibe: 'Marta' }));
  await c.a.abrir(`/interesado/${c.id}`, { deCero: true });
  expect(c.a.dice()).toContain('Ya tienes otra visita el');
  await c.a.abrir(`/interesado/${c.id}/proponer`);
  expect(c.a.dice()).toContain('Tienes otra');
});

it('cerrar la conversación también se lleva la dirección', async () => {
  const c = await charla();
  await conVisita(c);
  await c.i.abrir(`/charla/${c.id}/visita`, { deCero: true });
  expect(enMemoria(c)).toContain(c.direccion);
  await mientras(c.i, c.a, () => cerrarConversacion('arrendador', c.id));
  await c.i.cliente.invalidateQueries({ queryKey: ['conversaciones'] });
  await c.i.calma();
  expect(c.i.dice()).not.toContain(c.direccion);
  expect(enMemoria(c)).not.toContain(c.direccion);
});

it('después de la hora: «No vino» y «Arrendarle», y quien busca ya no puede cancelar', async () => {
  const c = await charla();
  await conVisita(c, 30);
  await c.a.abrir(`/interesado/${c.id}/visita`, { deCero: true });
  expect(c.a.porId('no-vino')).toBeUndefined();
  expect(c.a.porId('cambiar-hora')).toBeDefined();
  await saltarADia(2);
  await c.i.entrar();
  await c.i.abrir(`/charla/${c.id}/visita`, { deCero: true });
  expect(c.i.porId('cancelar-visita')).toBeUndefined();
  expect(c.i.dice()).toContain('La visita era el');
  await c.a.entrar();
  await c.a.abrir(`/interesado/${c.id}`, { deCero: true });
  expect(c.a.hayBoton('Arrendarle a Camilo')).toBe(true);
  await c.a.abrir(`/interesado/${c.id}/visita`);
  expect(c.a.porId('cambiar-hora')).toBeUndefined();
  await c.a.tocar('no-vino');
  red.cortarDespues(/POST .*\/no-vino$/);
  await c.a.tocar('confirmar-no-vino');
  await c.a.calma();
  expect(c.a.dice()).toContain('No hubo visita');
  expect(c.a.hayBoton('Proponer otros horarios')).toBe(true);
  expect((await deBusca(c)).visita).toMatchObject({ estado: 'NO_VINO', lugar: null });
});

it('marca hasta tres horarios, y los que propuso antes vuelven puestos', async () => {
  const c = await charla();
  await c.a.abrir(`/interesado/${c.id}/proponer`, { deCero: true });
  const [dia] = diasSugeridos(Date.now());
  const mio = new Date(`${dia}T09:00:00-05:00`).toISOString();
  await marcar(c.a, `horario-${mio}`);
  expect(c.a.dice()).toContain('Son máximo 3. Quita uno para marcar otro.');
  await marcar(c.a, `horario-${new Date(`${dia}T10:00:00-05:00`).toISOString()}`);
  await marcar(c.a, `horario-${mio}`);
  await c.a.escribir('¿Quién recibe?', 'Eustaquio, en la portería');
  await c.a.tocar('Enviar a Camilo');
  const { visita } = await deArrienda(c);
  expect(visita?.horarios).toContain(mio);
  expect(visita?.recibe).toBe('Eustaquio, en la portería');
  await c.a.abrir(`/interesado/${c.id}/proponer`, { deCero: true });
  expect(c.a.valorDe('¿Quién recibe?')).toBe('Eustaquio, en la portería');
  expect(c.a.porId(`horario-${mio}`)?.props.accessibilityState.checked).toBe(true);
});
