// EA3 P7: todo el camino con dos personas y solo con la app, sin atajos por la API: publicar, encontrarlo sin cuenta, crear la
// cuenta al preguntar, hablar, la visita, el contrato y aceptarlo. Cada paso sale de tocar lo que la persona ve.
import { listarContratos } from '../../src/api/contratos';
import { olvidarCharlas } from '../../src/conversacion/memoria';
import { ponerFiltros } from '../../src/portal/busqueda';
import { leerPendiente, olvidarPendiente } from '../../src/portal/pendiente';
import { arrendador, CONTRASENA, type Persona } from '../personas';
import { marcar } from '../personas/comun';
import { listaParaPublicar } from '../portal';
import { red } from '../red';
import type { Telefono } from '../telefono';
import { barrioNuevo, nadie } from './lugares';
import { enUnidad } from './publicar';

jest.setTimeout(240_000);
afterEach(() => red.normal());

const CEDULA = `10${Date.now()}`.slice(0, 10);
/** El código de error de cualquier respuesta que no esperábamos. */
const fallas = () => red.peticiones.filter((p) => (p.estado ?? 0) >= 400).map((p) => `${p.estado} ${p.metodo} ${p.ruta}`);

it('de publicar a vivir ahí', async () => {
  olvidarCharlas();
  olvidarPendiente();
  ponerFiltros('principal', {});
  const barrio = barrioNuevo();
  const rodrigo: Persona = await arrendador('Rodrigo Ospina Valencia');
  const lugar = await listaParaPublicar(rodrigo, { barrio });
  red.olvidar();

  // 1. Publica en dos toques.
  await rodrigo.abrir(enUnidad(lugar), { deCero: true });
  await rodrigo.tocar('Publicar anuncio');
  await rodrigo.seguir();
  await rodrigo.tocar('Publicar');
  await rodrigo.seguir();
  expect(rodrigo.dice()).toContain('Ya está publicado');

  // 2. Alguien sin cuenta entra por «Busco arriendo», escoge el barrio y lo encuentra.
  const marta: Telefono = nadie();
  await marta.abrir('/', { deCero: true });
  await marta.tocar('Busco arriendo');
  await marta.seguir();
  ponerFiltros('principal', { zonas: [barrio] });
  await marta.abrir('/buscar');
  expect(marta.dice()).toContain('1 lugar');
  await marta.tocar(marta.raiz!.root.findAll((n) => /^anuncio-[A-Z0-9]{8}$/.test(String(n.props.testID)) && typeof n.props.onPress === 'function')[0].props.testID);
  await marta.seguir();
  expect(marta.dice()).toContain('Pagarías al mes, con todo');
  expect(marta.dice()).not.toContain(lugar.direccion);
  const anuncio = marta.salto;
  expect(anuncio).toBeUndefined();

  // 3. Pregunta: la cuenta se le pide al enviar y después sigue con lo escrito.
  await marta.tocar('Preguntar o pedir visita');
  await marta.seguir();
  await marta.tocar('personas-1');
  await marta.tocar('mascota-GATO');
  await marta.tocar('codeudor-SI');
  await marta.escribir('Tu mensaje', 'Hola, Rodrigo. ¿Se puede visitar este sábado?');
  await marta.tocar('Enviar');
  expect(marta.salto?.a).toBe('/registro-inquilino');
  const { ruta } = leerPendiente()!;
  await marta.seguir();
  expect(marta.dice()).toContain('Para preguntar, crea tu cuenta');
  expect(marta.dice()).toContain('Rodrigo necesita saber quién le escribe');
  await marta.escribir('Tu nombre completo', 'Marta Ruiz');
  await marta.escribir('Correo', `marta-${Date.now()}@prueba.test`);
  await marta.escribir('Celular', '3167778899');
  await marta.escribir('Contraseña', CONTRASENA);
  const casilla = marta.raiz!.root.findAll((n) => n.props.accessibilityRole === 'checkbox' && typeof n.props.onPress === 'function')[0];
  await marcar(marta as Persona, casilla.props.accessibilityLabel);
  await marta.tocar('Crear mi cuenta');
  expect(marta.salto).toEqual({ como: 'dismissTo', a: ruta });
  expect(marta.rol).toBe('inquilino');
  await marta.seguir();
  expect(red.peticiones.filter((p) => /\/preguntar$/.test(p.ruta))).toHaveLength(1);
  expect(marta.salto).toMatchObject({ a: { pathname: '/charla/[id]' } });
  const id = String((marta.salto!.a as { params: Record<string, unknown> }).params.id);
  await marta.seguir();
  expect(marta.dice()).toContain('Hola, Rodrigo. ¿Se puede visitar este sábado?');

  // 4. Él lo ve en su Inicio, le contesta y le propone la visita.
  await rodrigo.abrir('/panel', { deCero: true });
  expect(rodrigo.dice()).toContain('Marta espera tu respuesta');
  await rodrigo.tocar('Responder');
  await rodrigo.seguir();
  expect(rodrigo.dice()).toContain('1 persona, con un gato.');
  await rodrigo.escribir('Escribe un mensaje', 'Claro que sí');
  await rodrigo.tocar('enviar-mensaje');
  await rodrigo.tocar('Proponer una visita');
  await rodrigo.seguir();
  await rodrigo.tocar('Enviar a Marta');

  // 5. Ella escoge y solo ahí ve la dirección.
  await marta.abrir(`/charla/${id}`, { deCero: true });
  expect(marta.dice()).toContain('Claro que sí');
  expect(marta.dice()).not.toContain(lugar.direccion);
  await marta.tocar('Escoger un horario');
  await marta.seguir();
  await marta.tocar(marta.raiz!.root.findAll((n) => String(n.props.testID).startsWith('horario-') && typeof (n.props.onPress ?? n.props.onElegir) === 'function')[0].props.testID);
  await marta.tocar('confirmar-visita');
  expect(marta.dice()).toContain(lugar.direccion);

  // 6. Le arrienda: el contrato va casi lleno.
  await rodrigo.abrir(`/interesado/${id}/contrato`, { deCero: true });
  await rodrigo.tocar('Completar');
  await rodrigo.seguir();
  await rodrigo.escribir('Nombre completo', 'Marta Ruiz');
  await rodrigo.escribir('Cédula', CEDULA);
  await rodrigo.escribir('Celular', '3167778899');
  await rodrigo.tocar('Siguiente');
  await rodrigo.tocar('Siguiente');
  await marcar(rodrigo, '5');
  await rodrigo.tocar('Siguiente');
  await marcar(rodrigo, 'Transferencia');
  await rodrigo.escribir('Banco, tipo y número, o llave', 'Bancolombia ahorros 000');
  for (const paso of ['Siguiente', 'Siguiente', 'Ver el contrato completo', 'es-la-misma', 'Crear contrato']) await rodrigo.tocar(paso);
  await rodrigo.seguir();
  expect(rodrigo.dice()).toContain('Marta ya lo puede leer y aceptar en la conversación.');
  const [contrato, ...otros] = await rodrigo.pide(listarContratos);
  expect(otros).toEqual([]);

  // 7. Ella recibe el aviso, lo lee y lo acepta. Su Inicio ya es el de ese arriendo.
  await marta.abrir('/mensajes', { deCero: true });
  expect(marta.dice()).toContain('Tu contrato está listo');
  await marta.abrir(`/charla/${id}`);
  await marta.tocar('Ver el contrato');
  await marta.seguir();
  await marta.tocar('leerlo');
  await marta.tocar('Leí el contrato y estoy de acuerdo');
  await marta.escribir('Escribe tu cédula para confirmar que eres tú', CEDULA);
  await marta.tocar('aceptar');
  expect(marta.salto).toEqual({ como: 'dismissTo', a: '/mi-panel' });
  await marta.seguir();
  // El lugar ya estaba libre y se puso hoy: empieza de una vez.
  expect(marta.dice()).toMatch(/Te toca pagar|Lo que sigue/);
  expect(marta.dice()).toContain('Inicio | Mis pagos | Arreglos | Buscar | Cuenta');

  // 8. El anuncio ya no se ve, sin recargar a mano, y el lugar dice que está arrendado.
  await nadie().abrir(ruta.replace('/preguntar', ''), { deCero: true });
  await rodrigo.abrir(`/contrato/${contrato.id}`, { deCero: true });
  expect(rodrigo.dice()).toContain('Contrato de Marta');

  // En todo el camino, el servidor no dijo que no a nada más que al anuncio que ya se arrendó.
  expect(fallas()).toEqual([expect.stringMatching(/^404 GET \/portal\/anuncios\/[A-Z0-9]{8}$/)]);
  // R35: la dirección y el celular nunca fueron en una ruta.
  const rutas = red.peticiones.map((p) => decodeURIComponent(p.ruta)).join('\n');
  expect(rutas).not.toContain(lugar.direccion);
  expect(rutas).not.toContain('3167778899');
  expect(rutas).not.toContain(CEDULA);
});
