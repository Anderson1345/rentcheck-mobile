// EA3 P2: buscar y ver un anuncio, con el cliente y las consultas de verdad contra el borde de mentira. Con el servidor
// dormido y sin internet, sin sesión, y lo que no se ve en las pruebas con servidor.
import type { ComponentType } from 'react';
import { ScrollView } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Bienvenida from '../../app/(auth)/index';
import LayoutPortal from '../../app/(portal)/_layout';
import LayoutInquilino from '../../app/(inquilino)/_layout';
import LayoutPestanas from '../../app/(inquilino)/(pestanas)/_layout';
import PestanaBuscar from '../../app/(inquilino)/(pestanas)/buscar-arriendo';
import type { AnuncioDetalle, AnuncioPublico } from '../api/portal';
import { editarFiltros, leerBusqueda, ponerFiltros, reiniciarBusqueda } from '../portal/busqueda';
import { leerPendiente, olvidarPendiente, ponerPendiente } from '../portal/pendiente';
import { abrirApp, pasar } from '../pruebas/app';
import { borde, errorDelServidor } from '../pruebas/borde';
import { llenar } from '../pruebas/datosApp';
import { navegacion } from '../pruebas/navegacion';
import { hayBoton, pulsar, textosDe } from '../pruebas/pantallas';
import type { RolSesion } from '../sesion/tipos';

const mockLlavero = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockLlavero.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockLlavero.set(k, v),
  deleteItemAsync: async (k: string) => void mockLlavero.delete(k),
}));
jest.mock('expo-router', () => jest.requireActual('../pruebas/app').routerConLayouts);
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(60_000);

const CODIGO = 'K7M2QX9A';
const ANUNCIO: AnuncioPublico = {
  codigo: CODIGO,
  titulo: 'Apartaestudio con terraza',
  descripcion: 'Muy iluminado.',
  tipo: 'APARTAMENTO',
  ciudad: 'Bogotá',
  localidad: 'Chapinero',
  barrio: 'El Lago',
  fotos: [1, 2, 3].map((n) => ({ url: `https://fotos.test/${n}.jpg`, miniatura_url: `https://fotos.test/mini-${n}.jpg` })),
  metros_cuadrados: 42,
  numero_habitaciones: 1,
  numero_banos: 1,
  piso: null,
  ascensor: null,
  acepta_mascotas: true,
  amoblado: null,
  parqueadero: null,
  administracion: 'APARTE',
  servicios_incluidos: false,
  respaldo_pedido: 'CODEUDOR',
  libre_desde: null,
  al_mes: {
    total_centavos: 187_000_000,
    renglones: [{ concepto: 'ARRIENDO', valor_centavos: 160_000_000, incluido: false, origen: 'DECLARADO' }],
  },
  arrienda: 'Rodrigo',
};
const DETALLE: AnuncioDetalle = { ...ANUNCIO, contigo: null };
const SIN_HISTORIA = {
  sin_datos: true,
  arriendos: [],
  arreglos: [],
  quien_arrienda: { correo_comprobado: false, dias_promedio_en_resolver: null, arriendos_con_paz_y_salvo: null, origen: 'REGISTRO' },
};
const pagina = (items: AnuncioPublico[], mas: object = {}) => ({
  items,
  cantidad: items.length,
  siguiente_cursor: null,
  mas_barato: null,
  ...mas,
});
const LISTA = '/portal/anuncios?orden=NUEVOS';

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-02T17:00:00Z') });
  mockLlavero.clear();
  reiniciarBusqueda();
  olvidarPendiente();
  borde.reiniciar();
  llenar(borde);
  borde
    .cuando('GET /auth/capacidades', { verificacion_correo: false, recuperacion_contrasena: false, portal: { activo: true } })
    .cuando(`GET ${LISTA}`, pagina([ANUNCIO]))
    .cuando(`GET /portal/anuncios/${CODIGO}`, DETALLE)
    .cuando(`GET /portal/anuncios/${CODIGO}/historia`, SIN_HISTORIA)
    .cuando('GET /portal/zonas', { ciudades: [], localidades: [], barrios: [] })
    .cuando('GET /inquilino/guardados', []);
});
afterEach(() => jest.useRealTimers());

const pantallaDe = (ruta: string) => jest.requireActual<{ default: ComponentType }>(`../../app/(portal)/${ruta}`).default;
async function abrir(ruta: string, { rol, codigo = CODIGO }: { rol?: RolSesion; codigo?: string } = {}) {
  const Pantalla = pantallaDe(ruta);
  const app = await abrirApp({ rol, grupo: LayoutPortal, pantalla: <Pantalla />, params: { codigo } }, { despierto: true });
  await pasar(1);
  return app;
}
const dice = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const tocar = (raiz: ReactTestRenderer, testID: string) =>
  act(async () => raiz.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0].props.onPress());
const fotos = (raiz: ReactTestRenderer, testID: string): string[] => [
  ...new Set(raiz.root.findAll((n) => n.props.testID === testID && n.props.source?.uri).map((n) => n.props.source.uri as string)),
];

describe('la conexión, sin sesión', () => {
  const PUBLICAS = ['buscar', 'filtros', 'anuncio/[codigo]/index', 'anuncio/[codigo]/fotos', 'anuncio/[codigo]/historia'];
  const que = (raiz: ReactTestRenderer) => {
    const veces = (patron: RegExp) => textosDe(raiz).filter((t) => patron.test(t)).length;
    return {
      conectando: veces(/^Estamos conectando/),
      botones: veces(/^Probar otra vez/),
      errores: veces(/Demasiados intentos|^Reintentar|Ocurrió un error|No hay conexión|tuvo un problema/),
      cargando: raiz.root.findAll((n) => typeof n.type === 'string' && n.props.accessibilityLabel === 'Cargando').length,
    };
  };
  it.each(PUBLICAS)('%s con el servidor dormido lo dice una vez', async (ruta) => {
    borde.caer(429);
    const Pantalla = pantallaDe(ruta);
    const { raiz } = await abrirApp({ grupo: LayoutPortal, pantalla: <Pantalla />, params: { codigo: CODIGO } });
    await pasar(5);
    // Los filtros se pueden cambiar sin esperar a los barrios: ahí va en una barra.
    const entera = ruta !== 'filtros';
    expect(que(raiz)).toMatchObject({ errores: 0, botones: 0, ...(entera ? { conectando: 1 } : {}) });
    await pasar(125);
    expect(que(raiz)).toMatchObject({ errores: 0, conectando: 0, cargando: 0, botones: 1 });
    if (!entera) expect(hayBoton(raiz, 'Ver los lugares')).toBe(true);
  });
});

describe('Bienvenida', () => {
  const bienvenida = async () => {
    const app = await abrirApp({ pantalla: <Bienvenida /> }, { despierto: true });
    await pasar(1);
    return app.raiz;
  };
  it('con el portal activo suma «Busco arriendo»', async () => {
    const raiz = await bienvenida();
    await tocar(raiz, 'entrada-buscar');
    expect(navegacion.push).toHaveBeenCalledWith('/buscar');
    expect(hayBoton(raiz, 'Ya tengo cuenta')).toBe(true);
  });
  it('sin portal queda igual que siempre', async () => {
    borde.cuando('GET /auth/capacidades', { verificacion_correo: false, recuperacion_contrasena: false });
    const raiz = await bienvenida();
    expect(dice(raiz)).not.toContain('Busco arriendo');
    expect(hayBoton(raiz, 'Ya tengo cuenta')).toBe(true);
  });
});

describe('Buscar', () => {
  it('en la lista baja la foto pequeña, y si vence se pide la lista una sola vez', async () => {
    const otro = { ...ANUNCIO, codigo: 'OTRO2222', fotos: [{ url: 'x', miniatura_url: 'https://fotos.test/mini-otro.jpg' }] };
    borde.cuando(`GET ${LISTA}`, pagina([ANUNCIO, otro]));
    const { raiz } = await abrir('buscar');
    expect(fotos(raiz, `foto-${CODIGO}-foto`)).toEqual(['https://fotos.test/mini-1.jpg']);
    const fresca = { ...ANUNCIO, fotos: [{ url: 'y', miniatura_url: 'https://fotos.test/mini-nueva.jpg' }] };
    borde.cuando(`GET ${LISTA}`, pagina([fresca, otro]));
    for (const codigo of [CODIGO, 'OTRO2222']) {
      await act(async () =>
        raiz.root.findAll((n) => n.props.testID === `foto-${codigo}-foto` && n.props.onError)[0].props.onError(),
      );
    }
    await pasar(1);
    expect(fotos(raiz, `foto-${CODIGO}-foto`)).toEqual(['https://fotos.test/mini-nueva.jpg']);
    expect(borde.hechas(`GET ${LISTA}`)).toHaveLength(2);
  });

  it('uno que viene otra vez en la página siguiente sale una sola vez', async () => {
    borde
      .cuando(`GET ${LISTA}`, pagina([ANUNCIO], { cantidad: 2, siguiente_cursor: 'sigue' }))
      .cuando(`GET ${LISTA}&cursor=sigue`, pagina([ANUNCIO, { ...ANUNCIO, codigo: 'OTRO2222', titulo: 'Otro' }], { cantidad: 2 }));
    const { raiz } = await abrir('buscar');
    await pulsar(raiz, 'Ver más lugares');
    await pasar(1);
    expect(textosDe(raiz).filter((t) => t === ANUNCIO.titulo)).toHaveLength(1);
    expect(textosDe(raiz)).toContain('Otro');
  });

  it('un cursor que ya no sirve siempre no deja la app pidiendo sin parar', async () => {
    borde
      .cuando(`GET ${LISTA}`, pagina([ANUNCIO], { cantidad: 30, siguiente_cursor: 'malo' }))
      .cuando(`GET ${LISTA}&cursor=malo`, errorDelServidor(400, 'CURSOR_INVALIDO'));
    const { raiz } = await abrir('buscar');
    await pulsar(raiz, 'Ver más lugares');
    await pasar(5);
    expect(borde.hechas(`GET ${LISTA}`)).toHaveLength(2);
    expect(textosDe(raiz)).toContain(ANUNCIO.titulo);
  });

  it('empieza con la última búsqueda del teléfono, sin pedir antes la abierta', async () => {
    mockLlavero.set('portal_ultima_busqueda', JSON.stringify({ filtros: { tipo: 'CASA' }, orden: 'PRECIO' }));
    const ruta = '/portal/anuncios?tipo=CASA&orden=PRECIO';
    borde.cuando(`GET ${ruta}`, pagina([]));
    const { raiz } = await abrir('buscar');
    expect(borde.peticiones.map((p) => p.ruta).filter((r) => r.startsWith('/portal/anuncios'))).toEqual([ruta]);
    expect(dice(raiz)).toContain('No hay nada así por ahora');
  });

  it('cada parte de la frase se oye en orden y dice que se puede cambiar', async () => {
    ponerFiltros('principal', { maximo_centavos: 200_000_000 });
    borde.cuando('GET /portal/anuncios?maximo_centavos=200000000&orden=NUEVOS', pagina([ANUNCIO]));
    const { raiz } = await abrir('buscar');
    const partes = raiz.root.findAll(
      (n) => /^frase-(tipo|zonas|valor|detalles)$/.test(String(n.props.testID)) && typeof n.type === 'string',
    );
    expect(partes.map((p) => p.props.accessibilityLabel)).toEqual([
      'Busco un lugar',
      'en cualquier barrio',
      'hasta $2.000.000 en total',
      'que tenga…',
    ]);
    expect(partes.every((p) => p.props.accessibilityHint === 'Se puede cambiar')).toBe(true);
    await tocar(raiz, 'frase-valor');
    expect(leerBusqueda().editando).toEqual({ destino: 'principal', parte: 'valor' });
    expect(navegacion.push).toHaveBeenCalledWith('/filtros');
  });

  it('al volver con la cuenta termina de guardar el que se tocó', async () => {
    ponerPendiente({ para: 'guardar', ruta: '/buscar', datos: { codigo: CODIGO } });
    borde.cuando(`POST /inquilino/guardados/${CODIGO}`, { codigo: CODIGO, guardado: true });
    await abrir('buscar', { rol: 'inquilino' });
    expect(borde.hechas(`POST /inquilino/guardados/${CODIGO}`)).toHaveLength(1);
    expect(leerPendiente()).toBeNull();
  });

  it('«Entrar» vuelve aquí', async () => {
    const { raiz } = await abrir('buscar');
    await pulsar(raiz, 'Entrar');
    expect(navegacion.push).toHaveBeenCalledWith('/login-inquilino');
    expect(leerPendiente()).toEqual({ para: 'entrar', ruta: '/buscar' });
  });

  it('la pestaña de quien vive en arriendo trae Guardados y Mensajes', async () => {
    const { raiz } = await abrirApp(
      { rol: 'inquilino', grupo: LayoutInquilino, pestanas: LayoutPestanas, nombre: 'buscar-arriendo', pantalla: <PestanaBuscar /> },
      { despierto: true },
    );
    await pasar(2);
    expect(dice(raiz)).toContain(ANUNCIO.titulo);
    expect(hayBoton(raiz, 'Volver')).toBe(false);
    await pulsar(raiz, 'Guardados');
    expect(navegacion.push).toHaveBeenCalledWith('/guardados');
  });
});

describe('Filtros', () => {
  it('cambia solo el borrador del aviso cuando se abrió desde ahí', async () => {
    ponerFiltros('principal', { tipo: 'CASA' });
    ponerFiltros('aviso', { tipo: 'CASA', habitaciones_minimas: 6 });
    editarFiltros('aviso', 'habitaciones');
    const { raiz } = await abrir('filtros');
    expect(textosDe(raiz)).toContain('6 o más');
    await tocar(raiz, 'tipo-LOCAL');
    await pulsar(raiz, 'Listo');
    expect(leerBusqueda()).toMatchObject({ principal: { tipo: 'CASA' }, aviso: { tipo: 'LOCAL' } });
    expect(leerBusqueda().aviso.habitaciones_minimas).toBeUndefined();
    expect(navegacion.back).toHaveBeenCalled();
  });
  it('lo contrario que se pidió con las propias palabras se ve y se puede quitar', async () => {
    ponerFiltros('principal', { mascotas: false });
    editarFiltros('principal');
    const { raiz } = await abrir('filtros');
    expect(textosDe(raiz)).toContain('No acepte mascotas');
    await tocar(raiz, 'varias-mascotas');
    expect(textosDe(raiz)).toContain('Acepte mascotas');
    await pulsar(raiz, 'Ver los lugares');
    expect(leerBusqueda().principal).toEqual({});
  });
  it('sin los barrios se puede cambiar lo demás', async () => {
    borde.cuando('GET /portal/zonas', errorDelServidor(429, 'DEMASIADAS_SOLICITUDES'));
    editarFiltros('principal');
    const { raiz } = await abrir('filtros');
    await pasar(3);
    expect(hayBoton(raiz, 'Reintentar')).toBe(true);
    await tocar(raiz, 'valor-150000000');
    await pulsar(raiz, 'Ver los lugares');
    expect(leerBusqueda().principal).toEqual({ maximo_centavos: 150_000_000 });
  });
});

describe('El anuncio', () => {
  it('las fotos grandes bajan cuando se van a ver', async () => {
    const { raiz } = await abrir('anuncio/[codigo]/index');
    expect(fotos(raiz, 'foto-del-anuncio')).toEqual(['https://fotos.test/1.jpg', 'https://fotos.test/2.jpg']);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['1 de 3', '2 de 3', '3 de 3']));
    const deslizable = raiz.root.findAllByType(ScrollView).find((n) => n.props.horizontal)!;
    await act(async () => deslizable.props.onScroll({ nativeEvent: { contentOffset: { x: deslizable.props.snapToInterval } } }));
    expect(fotos(raiz, 'foto-del-anuncio')).toHaveLength(3);
  });

  it('no dice lo que nadie respondió, ni inventa el depósito o la historia', async () => {
    const { raiz } = await abrir('anuncio/[codigo]/index');
    for (const no of [/parqueadero/i, /amobla/i, /ascensor/i, /depósito/, /Historia del lugar/, /Correo comprobado/]) {
      expect(dice(raiz)).not.toMatch(no);
    }
    expect(dice(raiz)).toContain('Acepta mascotas');
  });

  it('el espacio de cada foto sale solo si viene', async () => {
    borde.cuando(`GET /portal/anuncios/${CODIGO}`, {
      ...DETALLE,
      fotos: DETALLE.fotos.map((f, i) => ({ ...f, espacio: i === 2 ? 'Cocina' : 'Sala' })),
    });
    const { raiz } = await abrir('anuncio/[codigo]/fotos');
    expect(textosDe(raiz).filter((t) => t === 'Sala')).toHaveLength(1);
    expect(textosDe(raiz)).toContain('Cocina');
  });

  it('con la cuenta se pide otra vez, sin borrar lo que se veía', async () => {
    const app = await abrir('anuncio/[codigo]/index');
    expect(borde.hechas(`GET /portal/anuncios/${CODIGO}`)).toHaveLength(1);
    borde.cuando(`GET /portal/anuncios/${CODIGO}`, { ...DETALLE, contigo: { guardado: true, conversacion_id: 'c9' } });
    const { sesionDe } = jest.requireActual<typeof import('../pruebas/app')>('../pruebas/app');
    const { token, usuario } = sesionDe('inquilino');
    await act(async () => {
      await app.controlador.iniciarSesion({ access_token: token, inquilino: usuario } as never);
    });
    expect(textosDe(app.raiz)).toContain(ANUNCIO.titulo);
    await pasar(1);
    await pulsar(app.raiz, 'Ver la conversación');
    expect(navegacion.push).toHaveBeenCalledWith({ pathname: '/charla/[id]', params: { id: 'c9' } });
    expect(app.raiz.root.findAllByProps({ accessibilityLabel: `Quitar de guardados: ${ANUNCIO.titulo}` }).length).toBeGreaterThan(0);
  });

  it('uno que se arrienda mientras se mira se deja de mostrar', async () => {
    const { raiz } = await abrir('anuncio/[codigo]/index');
    borde.cuando(`GET /portal/anuncios/${CODIGO}`, errorDelServidor(404, 'ANUNCIO_ARRENDADO'));
    const marco = raiz.root.findAll((n) => n.props.refreshControl)[0];
    await act(async () => marco.props.refreshControl.props.onRefresh());
    await pasar(1);
    expect(dice(raiz)).toContain('Ya se arrendó');
    expect(hayBoton(raiz, 'Preguntar o pedir visita')).toBe(false);
  });

  it('si solo falla la historia, el resto se ve y se puede reintentar', async () => {
    borde.cuando(`GET /portal/anuncios/${CODIGO}/historia`, errorDelServidor(429, 'DEMASIADAS_SOLICITUDES'));
    const { raiz } = await abrir('anuncio/[codigo]/index');
    expect(dice(raiz)).toContain(ANUNCIO.titulo);
    expect(hayBoton(raiz, 'Reintentar')).toBe(true);
  });

  it('un enlace que no es de un anuncio no pregunta nada al servidor', async () => {
    const { raiz } = await abrir('anuncio/[codigo]/index', { codigo: 'no-es' });
    expect(dice(raiz)).toContain('Ese enlace no es de un anuncio');
    expect(borde.peticiones.some((p) => p.ruta.startsWith('/portal/anuncios'))).toBe(false);
  });
});
