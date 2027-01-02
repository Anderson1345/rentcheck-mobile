// EA3 P5 contra el servidor de verdad, con dos cuentas: del chat al contrato casi lleno, el asistente de siempre, leerlo,
// aceptarlo con la cédula y el Inicio nuevo. Con la respuesta perdida en cada envío y sin perder otro contrato a medias.
import { listarContratos } from '../../src/api/contratos';
import { listarConversaciones, obtenerContratoPorAceptar, obtenerConversacion } from '../../src/api/conversaciones';
import { leerBorrador } from '../../src/contratos/borrador';
import { leerEnEspera } from '../../src/conversacion/memoria';
import { compartidos } from '../archivos';
import { enDias, guardarEscenario, inquilino, type Persona } from '../personas';
import { marcar, propias } from '../personas/comun';
import { type Charla, charla, conVisita, pregunta } from '../portal';
import { red } from '../red';

const CEDULA = `10${Date.now()}`.slice(0, 10);
let c: Charla;
let otra: Persona;
let idOtra: string;
let contratoId: string;
beforeAll(async () => {
  c = await charla({ titulo: 'El de la terraza' });
  otra = await inquilino('Jairo Peña');
  idOtra = (await pregunta(otra, c.codigo)).id;
  await conVisita(c);
});
afterEach(() => red.normal());

const elSuyo = { pathname: '/interesado/[id]/contrato', params: {} as Record<string, string> };
const porAceptar = () => `/charla/${c.id}/contrato`;

it('va casi lleno: dice de dónde salió cada cosa y qué falta, con pocas peticiones', async () => {
  elSuyo.params = { id: c.id };
  await c.a.abrir(elSuyo, { deCero: true });
  expect(c.a.dice()).toMatch(/El contrato de \S+ va casi lleno/);
  for (const texto of ['De la ficha', 'De la conversación', 'Su nombre completo', 'Su cédula', 'Qué día te paga', 'Cómo te va a pagar'])
    expect(c.a.dice()).toContain(texto);
  expect(c.a.dice()).toContain('$1.000.000');
  expect(propias(c.a).length).toBeLessThanOrEqual(4);
  guardarEscenario('contrato-arrienda', { arrendador: { de: c.a, rutas: [`/interesado/${c.id}/contrato`, `/contrato/nuevo?conversacion=${c.id}`] } });
});

it('un contrato a medias de otra persona no se pierde: se pregunta cuál seguir', async () => {
  const usuario = c.a.guardada?.usuario?.id as string;
  await c.a.abrir('/contrato/nuevo', { deCero: true });
  await c.a.tocar(c.a.dice().includes('Unidad principal') ? 'Unidad principal' : 'Siguiente');
  await c.a.escribir('Nombre completo', 'Pedro Otro');
  await c.a.tocar('Guardar y seguir después');
  await c.a.tocar('Guardar y salir');
  expect((await leerBorrador(usuario))?.datos.nombre).toBe('Pedro Otro');

  await c.a.abrir(elSuyo, { deCero: true });
  await c.a.tocar('Completar');
  expect(c.a.dice()).toContain('Tienes otro contrato a medias');
  expect(c.a.hayBoton('Seguir el de Pedro')).toBe(true);
  await c.a.tocar('hoja-otro-contrato').catch(() => undefined);
  const primero = (await c.a.pide(() => obtenerConversacion('arrendador', c.id))).quien_busca.nombre;
  await c.a.tocar(`Hacer el de ${primero}`);
  await c.a.seguir();
  expect(c.a.valorDe('Nombre completo')).toBe(primero);
  expect((await leerBorrador(usuario))?.datos.nombre).toBe('Pedro Otro');
});

it('el asistente abre en lo que falta; crearlo con la respuesta perdida deja uno solo y cierra lo demás', async () => {
  await c.a.abrir({ pathname: '/contrato/nuevo', params: { conversacion: c.id, mudanza: enDias(15) } }, { deCero: true });
  expect(c.a.dice()).toContain('Paso 2 de 8');
  await c.a.escribir('Nombre completo', 'Camilo Peña Gil');
  await c.a.escribir('Cédula', CEDULA);
  await c.a.escribir('Celular', '3109876543');
  await c.a.tocar('Siguiente');
  await c.a.tocar('Siguiente');
  await marcar(c.a, '5');
  await c.a.tocar('Siguiente');
  await marcar(c.a, 'Transferencia');
  await c.a.escribir('Banco, tipo y número, o llave', 'Bancolombia ahorros 000');
  for (const paso of ['Siguiente', 'Siguiente', 'Ver el contrato completo']) await c.a.tocar(paso);
  // Sin decir que es la misma persona no se crea.
  await c.a.tocar('Crear contrato');
  expect(c.a.dice()).toContain('Falta que confirmes que es');
  expect(await c.a.pide(listarContratos)).toHaveLength(0);
  await c.a.tocar('es-la-misma');
  red.cortarDespues('POST /contratos');
  await c.a.tocar('Crear contrato');
  expect(c.a.salto).toMatchObject({ como: 'replace', a: { pathname: '/contrato/[id]/creado', params: { conversacion: c.id } } });
  const contratos = await c.a.pide(listarContratos);
  expect(contratos).toHaveLength(1);
  contratoId = contratos[0].id;
  // Empieza el día en que se quiere mudar.
  expect(contratos[0]).toMatchObject({ estado: 'PROGRAMADO' });
  expect(contratos[0].fecha_inicio).toContain(enDias(15));
  await c.a.seguir();
  expect(c.a.dice()).toContain('en la conversación');
  await c.a.tocar('Volver a la conversación');
  await c.a.seguir();
  expect(c.a.dice()).toContain('Ver el contrato');

  // La otra conversación quedó cerrada, y quien preguntó se entera.
  const { items } = await c.a.pide(() => listarConversaciones('arrendador', {}));
  expect(items.find((x) => x.id === idOtra)).toMatchObject({ estado: 'CERRADA', motivo_cierre: 'SE_ARRENDO' });
  await otra.abrir(`/charla/${idOtra}`, { deCero: true });
  expect(otra.dice()).toContain('El lugar ya se arrendó');
});

it('quien busca lo ve en el chat, lo lee completo y solo entonces lo puede aceptar', async () => {
  await c.i.abrir(`/charla/${c.id}`, { deCero: true });
  await c.i.tocar('Ver el contrato');
  await c.i.abrir(porAceptar(), { deCero: true });
  expect(propias(c.i).length).toBeLessThanOrEqual(4);
  expect(c.i.dice()).toContain('te hizo el contrato');
  expect(c.i.dice()).toContain('$1.000.000');
  guardarEscenario('contrato-busca', { busca: { de: c.i, rutas: [`/charla/${c.id}`, porAceptar()] } });
  const aceptar = () => c.i.porId('aceptar')?.props;
  expect(c.i.opcion('Leí el contrato y estoy de acuerdo')?.props.accessibilityState).toMatchObject({ disabled: true });
  const antes = compartidos.length;
  await c.i.tocar('leerlo');
  expect(compartidos).toHaveLength(antes + 1);
  expect(compartidos.at(-1)?.nombre).toMatch(/^contrato-v1\.pdf$/);
  await c.i.tocar('Leí el contrato y estoy de acuerdo');
  expect(aceptar()?.deshabilitado ?? false).toBe(false);

  // «Hay algo mal» vuelve al chat con el mensaje empezado.
  await c.i.tocar('Hay algo mal');
  expect(c.i.salto).toMatchObject({ como: 'dismissTo', a: { pathname: '/charla/[id]', params: { id: c.id } } });
  expect(leerEnEspera('inquilino', c.id).escrito).toContain('hay algo por corregir');
});

it('con otra cédula no entra; con la suya, aunque se pierda la respuesta, queda en su Inicio y con sus pestañas', async () => {
  await c.i.abrir(porAceptar(), { deCero: true });
  await c.i.tocar('leerlo');
  await c.i.tocar('Leí el contrato y estoy de acuerdo');
  await c.i.escribir('Escribe tu cédula para confirmar que eres tú', '99999999');
  await c.i.tocar('aceptar');
  expect(c.i.salto).toBeUndefined();
  expect(c.i.dice()).toMatch(/código|no es válid/i);
  await c.i.escribir('Escribe tu cédula para confirmar que eres tú', CEDULA);
  red.cortarDespues(`POST /inquilino/conversaciones/${c.id}/aceptar-contrato`);
  await c.i.tocar('aceptar');
  // La respuesta se perdió: al mirar otra vez, ya es suyo.
  expect(c.i.dice()).toContain('Ya tienes tu arriendo');
  await c.i.tocar('Ver mi inicio');
  expect(c.i.salto).toEqual({ como: 'dismissTo', a: '/mi-panel' });
  await c.i.seguir();
  const pestanas = c.i.raiz?.root
    .findAll((n) => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function')
    .map((n) => String(n.props.accessibilityLabel).split(',')[0]);
  expect([...new Set(pestanas)]).toEqual(['Inicio', 'Mis pagos', 'Arreglos', 'Buscar', 'Cuenta']);
  const visto = await c.i.pide(() => obtenerContratoPorAceptar(c.id));
  expect(visto).toMatchObject({ id: contratoId, aceptado_en: expect.any(String) });
  guardarEscenario('contrato-nuevo', { vive: { de: c.i, rutas: ['/mi-panel', `/charla/${c.id}`] }, arrendador: { de: c.a, rutas: [`/interesado/${c.id}`, `/contrato/${contratoId}/creado?conversacion=${c.id}`] } });
});
