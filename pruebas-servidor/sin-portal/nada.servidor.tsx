// EA3 P7: con un servidor que no tiene portal (el publicado hoy), nada se nota (R32): ninguna pantalla lo nombra ni lo pide, las
// pestañas son las de siempre y lo que se abra por un enlace dice «Ahora no está disponible». Corre solo contra el puerto
// 3003, donde se levanta el servidor de `main` (jest.config.js).
import { api } from '../../src/api/cliente';
import type { Capacidades } from '../../src/api/auth';
import { rutasDe } from '../navegador';
import { arrendador, enDias, inquilino, lugar, pareja, type Pareja, type Persona } from '../personas';
import { nadie } from '../portal/lugares';

const DEL_PORTAL =
  /^\/(anuncio|avisame|buscar|buscar-arriendo|comparar|decirlo|filtros|guardados|mensajes|mis-busquedas|mis-bloqueados|bloqueados|charla|interesados?|mi-anuncio|mis-anuncios)(\/|$)|\/(publicar|vista-previa)$/;
const LO_NOMBRA =
  /anuncio|publicar|buscar arriendo|busco arriendo|buscar otro lugar|guardados|mis búsquedas|avísame|interesad|preguntaron|¿sigue libre|personas bloqueadas|tus mensajes/i;
const LO_PIDE = /\/(portal|anuncios?|conversaciones|guardados|busquedas|bloqueos)(\/|\?|$)/;
const DE_PASO = /galeria|diagnostico|codigo/;

let p: Pareja;
let libre: { inmuebleId: string; unidadId: string };
let sola: Persona;
let nueva: Persona;
beforeAll(async () => {
  p = await pareja();
  const { inmueble, unidad } = await lugar(p.a);
  libre = { inmuebleId: inmueble.id, unidadId: unidad.id };
  sola = await inquilino('Laura Gil');
  nueva = await arrendador('Rodrigo Ospina');
});

it('este servidor no tiene portal', async () => {
  const c = await sola.pide(() => api.get<Capacidades>('/auth/capacidades'));
  expect(c.portal?.activo ?? false).toBe(false);
});

const MES = enDias(0).slice(0, 7);
const llenar = (ruta: string) =>
  `${ruta}?mes=${MES}`
    .replace(/^\/inmueble\/\[id\]/, `/inmueble/${libre.inmuebleId}`)
    .replace('[id]', p.id)
    .replace('[unidadId]', libre.unidadId)
    .replace('[codigo]', 'ABCD2345')
    .replace('[momento]', 'arrendar')
    .replace('[periodo]', MES)
    .replace('[servicio]', 'AGUA')
    // Una cosa que no existe: aquí importa que no se nombre el portal, no lo que trae.
    .replace(/\[\w+\]/g, p.id);

async function pasear(quien: Persona, rutas: string[]) {
  const mal: string[] = [];
  for (const ruta of rutas) {
    await quien.abrir(llenar(ruta), { deCero: true });
    const nombra = quien.textos().filter((t) => LO_NOMBRA.test(t));
    const pide = quien.peticiones.map((x) => x.ruta).filter((r) => LO_PIDE.test(r));
    if (nombra.length + pide.length > 0) mal.push(`${ruta}: ${[...nombra, ...pide].join(' | ')}`);
  }
  return mal;
}
const deSiempre = (rol: 'arrendador' | 'inquilino') =>
  rutasDe(rol).filter((r) => !DEL_PORTAL.test(r) && !DE_PASO.test(r) && !/mi-arriendo\/\[id\]/.test(r));

it('quien arrienda no ve ni pide nada del portal, con arriendos y sin nada', async () => {
  expect(await pasear(p.a, deSiempre('arrendador'))).toEqual([]);
  expect(await pasear(nueva, deSiempre('arrendador').filter((r) => !r.includes('[')))).toEqual([]);
}, 300_000);

it('quien vive en arriendo y una cuenta sin contrato, tampoco; las pestañas son las cuatro de siempre', async () => {
  expect(await pasear(p.i, deSiempre('inquilino'))).toEqual([]);
  expect(await pasear(sola, deSiempre('inquilino').filter((r) => !r.includes('[')))).toEqual([]);
  for (const quien of [p.i, sola]) {
    await quien.abrir('/mi-panel', { deCero: true });
    const pestanas = quien
      .raiz!.root.findAll((n) => n.props.accessibilityRole === 'tab' && typeof n.props.onPress === 'function')
      .map((n) => String(n.props.accessibilityLabel).split(',')[0]);
    expect([...new Set(pestanas)]).toEqual(['Inicio', 'Mis pagos', 'Arreglos', 'Cuenta']);
    expect(quien.salto).toBeUndefined();
  }
}, 300_000);

it('sin sesión, la bienvenida es la de siempre', async () => {
  const t = nadie();
  await t.abrir('/', { deCero: true });
  expect(t.textos().filter((x) => LO_NOMBRA.test(x))).toEqual([]);
});

it('buscar «publicar», «letrero» o «busco apartamento» no ofrece nada del portal', async () => {
  for (const [quien, ruta] of [[p.a, '/que-hacer'], [p.i, '/mi-que-hacer']] as const) {
    await quien.abrir(ruta, { deCero: true });
    for (const texto of ['publicar', 'letrero', 'cita', 'busco apartamento', 'bloquear']) {
      await quien.escribir('Busca o pregunta algo', texto);
      expect(quien.textos().filter((t) => LO_NOMBRA.test(t) || /Quién preguntó|Mensajes|Guardados/.test(t))).toEqual([]);
    }
  }
});

it('lo que se abra por un enlace dice que ahora no está y deja volver, con sesión y sin ella', async () => {
  const mal: string[] = [];
  for (const [quien, rol] of [[p.a, 'arrendador'], [p.i, 'inquilino'], [nadie(), 'anonimo']] as const) {
    for (const ruta of rutasDe(rol).filter((r) => DEL_PORTAL.test(r))) {
      await quien.abrir(llenar(ruta), { deCero: true, hayAnterior: false });
      // Las pestañas que sin portal no existen llevan al Inicio.
      if (quien.salto?.a === '/mi-panel') continue;
      if (!quien.dice().includes('Ahora no está disponible') || !quien.hayBoton('Volver')) mal.push(`${rol} ${ruta}: ${quien.dice()}`);
    }
  }
  expect(mal).toEqual([]);
}, 300_000);
