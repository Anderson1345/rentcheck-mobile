// EA3 P4: guardados, comparar, «Dilo con tus palabras», «Avísame» y «Mis búsquedas», contra el borde de mentira.
import type { ComponentType } from 'react';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import LayoutInquilino from '../../app/(inquilino)/_layout';
import LayoutPestanas from '../../app/(inquilino)/(pestanas)/_layout';
import LayoutPortal from '../../app/(portal)/_layout';
import type { AnuncioGuardado, AnuncioPublico, BusquedaGuardada } from '../api/portal';
import { empezarAviso, leerBusqueda, ponerFiltros, reiniciarBusqueda } from '../portal/busqueda';
import { leerPendiente, olvidarPendiente, ponerPendiente } from '../portal/pendiente';
import { abrirApp, pasar } from '../pruebas/app';
import { borde, errorDelServidor } from '../pruebas/borde';
import { llenar } from '../pruebas/datosApp';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, hayBoton, pulsar, textosDe } from '../pruebas/pantallas';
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

const anuncio = (codigo: string, datos: Partial<AnuncioPublico> = {}): AnuncioPublico => ({
  codigo,
  titulo: `Lugar ${codigo}`,
  descripcion: null,
  tipo: 'APARTAMENTO',
  ciudad: 'Bogotá',
  localidad: 'Suba',
  barrio: 'Niza',
  fotos: [{ url: `https://fotos.test/${codigo}.jpg`, miniatura_url: `https://fotos.test/mini-${codigo}.jpg` }],
  metros_cuadrados: 42,
  numero_habitaciones: 1,
  numero_banos: 1,
  piso: null,
  ascensor: null,
  acepta_mascotas: null,
  amoblado: null,
  parqueadero: null,
  administracion: null,
  servicios_incluidos: null,
  respaldo_pedido: null,
  libre_desde: null,
  al_mes: { total_centavos: 187_000_000, renglones: [] },
  arrienda: 'Rodrigo',
  ...datos,
});
const guardado = (codigo: string, estado: AnuncioGuardado['estado'] = 'VISIBLE'): AnuncioGuardado => ({
  codigo,
  guardado_en: '2026-10-01T10:00:00Z',
  estado,
  aviso: null,
  titulo: `Lugar ${codigo}`,
  tipo: 'APARTAMENTO',
  ciudad: 'Bogotá',
  localidad: 'Suba',
  barrio: 'Niza',
  anuncio: estado === 'VISIBLE' ? anuncio(codigo) : null,
});
const NADA = {
  tipo: null, ciudad: null, zonas: [], maximo_centavos: null, mascotas: null, amoblado: null, parqueadero: null,
  sin_codeudor: null, ascensor: null, con_historia: null, habitaciones_minimas: null,
};
const busqueda = (id: string, datos: Partial<BusquedaGuardada> = {}): BusquedaGuardada => ({
  id,
  filtros: { ...NADA, tipo: 'APARTAMENTO' },
  frecuencia: 'APENAS_SALGA',
  activa: true,
  desde: '2026-10-01T10:00:00Z',
  creado_en: '2026-10-01T10:00:00Z',
  avisados: [],
  ...datos,
});
const SIN_HISTORIA = {
  sin_datos: true,
  arriendos: [],
  arreglos: [],
  quien_arrienda: { correo_comprobado: false, dias_promedio_en_resolver: null, arriendos_con_paz_y_salvo: null, origen: 'REGISTRO' },
};

beforeEach(() => {
  jest.useFakeTimers({ now: new Date('2026-10-02T17:00:00Z') });
  mockLlavero.clear();
  reiniciarBusqueda();
  empezarAviso({});
  olvidarPendiente();
  borde.reiniciar();
  llenar(borde);
  borde
    .cuando('GET /auth/capacidades', { verificacion_correo: false, recuperacion_contrasena: false, portal: { activo: true } })
    .cuando('GET /inquilino/guardados', [])
    .cuando('GET /inquilino/busquedas', []);
});
afterEach(() => jest.useRealTimers());

async function abrir(archivo: string, { rol, params = {} }: { rol?: RolSesion; params?: Record<string, string> } = {}) {
  const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/${archivo}`).default;
  const pestana = archivo.includes('(pestanas)');
  const app = await abrirApp(
    {
      rol,
      grupo: archivo.startsWith('(portal)') ? LayoutPortal : LayoutInquilino,
      pestanas: pestana ? LayoutPestanas : undefined,
      nombre: archivo.split('/').at(-1),
      pantalla: <Pantalla />,
      params,
    },
    { despierto: true },
  );
  await pasar(2);
  return app;
}
const dice = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ');
const nodo = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  await act(async () => nodo(raiz, testID).props.onPress());
  await pasar(1);
};
const tocarBoton = async (raiz: ReactTestRenderer, titulo: string) => {
  await pulsar(raiz, titulo);
  await pasar(1);
};

describe('Guardados', () => {
  const GUARDADOS = '(inquilino)/(pestanas)/guardados';
  beforeEach(() =>
    void borde.cuando('GET /inquilino/guardados', [guardado('AAAA1111'), guardado('BBBB2222'), guardado('CCCC3333'), guardado('DDDD4444', 'YA_SE_ARRENDO')]),
  );
  const casilla = (raiz: ReactTestRenderer, codigo: string) => nodo(raiz, `comparar-${codigo}`)?.props.accessibilityState;

  it('marca dos y los compara; con dos, las demás casillas esperan y lo dice', async () => {
    const { raiz } = await abrir(GUARDADOS, { rol: 'inquilino' });
    expect(dice(raiz)).toContain('Marca dos para compararlos');
    await tocar(raiz, 'comparar-AAAA1111');
    await tocar(raiz, 'comparar-CCCC3333');
    expect(casilla(raiz, 'BBBB2222')).toEqual({ checked: false, disabled: true });
    expect(dice(raiz)).toContain('Ya marcaste dos. Para cambiar uno, desmárcalo');
    await tocarBoton(raiz, 'Comparar los 2');
    expect(navegacion.push).toHaveBeenCalledWith({ pathname: '/comparar', params: { a: 'AAAA1111', b: 'CCCC3333' } });
    await tocar(raiz, 'comparar-AAAA1111');
    expect(casilla(raiz, 'BBBB2222')).toEqual({ checked: false, disabled: false });
  });

  it('uno que ya no se ve lo dice, no se compara y se puede quitar; si falla, vuelve', async () => {
    const { raiz } = await abrir(GUARDADOS, { rol: 'inquilino' });
    expect(textosDe(raiz)).toContain('Ya se arrendó');
    expect(nodo(raiz, 'comparar-DDDD4444')).toBeUndefined();
    borde.cuando('DELETE /inquilino/guardados/DDDD4444', errorDelServidor(429, 'DEMASIADAS_SOLICITUDES'));
    await tocarBoton(raiz, 'Quitar');
    expect(textosDe(raiz)).toContain('Lugar DDDD4444');
    borde.cuando('DELETE /inquilino/guardados/DDDD4444', { codigo: 'DDDD4444', guardado: false });
    borde.cuando('GET /inquilino/guardados', [guardado('AAAA1111')]);
    await tocarBoton(raiz, 'Quitar');
    expect(textosDe(raiz)).not.toContain('Lugar DDDD4444');
    // Con uno solo no hay con qué comparar.
    expect(hayBoton(raiz, 'Comparar los 2')).toBe(false);
  });

  it('con contrato se llega desde Buscar y lleva «Volver»', async () => {
    const { raiz } = await abrir(GUARDADOS, { rol: 'inquilino' });
    navegacion.puedeVolver = false;
    await tocarBoton(raiz, 'Volver');
    expect(navegacion.replace).toHaveBeenCalledWith('/buscar-arriendo');
  });

  it('si ya no caben más, desde el anuncio lleva a Guardados', async () => {
    borde
      .cuando('GET /portal/anuncios/EEEE5555', { ...anuncio('EEEE5555'), contigo: { guardado: false, conversacion_id: null } })
      .cuando('GET /portal/anuncios/EEEE5555/historia', SIN_HISTORIA)
      .cuando('POST /inquilino/guardados/EEEE5555', errorDelServidor(409, 'MAXIMO_DE_GUARDADOS'));
    const { raiz } = await abrir('(portal)/anuncio/[codigo]/index', { rol: 'inquilino', params: { codigo: 'EEEE5555' } });
    await tocar(raiz, 'corazon');
    await tocarBoton(raiz, 'Ver tus guardados');
    expect(navegacion.push).toHaveBeenCalledWith('/guardados');
  });
});

describe('Comparar', () => {
  const COMPARAR = '(portal)/comparar';
  const RUTA = 'GET /portal/comparar?a=AAAA1111&b=BBBB2222';
  const params = { a: 'aaaa1111', b: 'BBBB2222' };

  it('sin cuenta: cuánto cambia, sin decir cuál es mejor, con máximo cuatro peticiones', async () => {
    borde
      .cuando(RUTA, { a: anuncio('AAAA1111'), b: anuncio('BBBB2222', { al_mes: { total_centavos: 175_500_000, renglones: [] } }), diferencia_centavos: 11_500_000 })
      .cuando('GET /portal/anuncios/AAAA1111/historia', { ...SIN_HISTORIA, sin_datos: false, arriendos: [{ mes: '2026-01', meses: 12, con_paz_y_salvo: null, origen: 'REGISTRO' }] })
      .cuando('GET /portal/anuncios/BBBB2222/historia', SIN_HISTORIA);
    const { raiz } = await abrir(COMPARAR, { params });
    expect(textosDe(raiz)).toContain('Lugar BBBB2222 cuesta $115.000 menos al mes');
    const historia = raiz.root.findAll((n) => n.props.testID === 'comparar-historia' && n.props.accessibilityLabel)[0];
    expect(historia.props.accessibilityLabel).toBe(
      'Historia en RentCheck. Lugar AAAA1111: 1 arriendo. Lugar BBBB2222: Nada registrado',
    );
    expect(borde.peticiones.filter((p) => !p.ruta.includes('/legal/')).length).toBeLessThanOrEqual(4);
    await tocar(raiz, 'preguntar-BBBB2222');
    expect(navegacion.push).toHaveBeenCalledWith('/anuncio/BBBB2222/preguntar');
  });

  it('sin historia en ninguno, ese renglón no sale', async () => {
    borde
      .cuando(RUTA, { a: anuncio('AAAA1111'), b: anuncio('BBBB2222'), diferencia_centavos: 0 })
      .cuando('GET /portal/anuncios/AAAA1111/historia', SIN_HISTORIA)
      .cuando('GET /portal/anuncios/BBBB2222/historia', SIN_HISTORIA);
    const { raiz } = await abrir(COMPARAR, { params });
    expect(dice(raiz)).not.toContain('Historia en RentCheck');
    expect(textosDe(raiz)).toContain('Los dos cuestan lo mismo al mes');
  });

  it.each([
    [['AAAA1111'], 'El primero ya no está disponible', '/anuncio/BBBB2222'],
    [['BBBB2222'], 'El segundo ya no está disponible', '/anuncio/AAAA1111'],
  ])('si falta %s lo dice y sigue con el otro', async (codigos, titulo, otro) => {
    borde.cuando(RUTA, {
      __error: { statusCode: 404, codigo: 'NO_ENCONTRADO', mensaje: 'x', message: 'x', detalles: { codigos } },
    });
    const { raiz } = await abrir(COMPARAR, { params });
    expect(textosDe(raiz)).toContain(titulo);
    await tocarBoton(raiz, 'Ver el otro');
    expect(navegacion.replace).toHaveBeenCalledWith(otro);
  });

  it('el mismo dos veces, o un enlace dañado, no le pregunta nada al servidor', async () => {
    const mismo = await abrir(COMPARAR, { params: { a: 'AAAA1111', b: 'aaaa1111' } });
    expect(textosDe(mismo.raiz)).toContain('Es el mismo lugar');
    expect(borde.peticiones.some((p) => p.ruta.startsWith('/portal/comparar'))).toBe(false);
  });
});

describe('«Dilo con tus palabras»', () => {
  const DECIRLO = '(portal)/decirlo';
  const entendido = (filtros: object, no_entendido: string[] = [], usada = false) => ({ filtros, no_entendido, ia: { usada } });

  it('sin cuenta se escribe; la pide al enviar y no manda nada', async () => {
    const { raiz } = await abrir(DECIRLO);
    await escribirEn(raiz, 'Di qué buscas', '  Algo en Suba ');
    await tocar(raiz, 'enviar-decirlo');
    expect(leerPendiente()).toEqual({ para: 'decir', ruta: '/decirlo', datos: { texto: 'Algo en Suba' } });
    expect(borde.hechas('POST /portal/entender')).toHaveLength(0);
  });

  it('al volver sigue con ese texto, una vez; muestra lo que entendió y lo que no, y busca solo con «Buscar así»', async () => {
    ponerPendiente({ para: 'decir', ruta: '/decirlo', datos: { texto: 'Algo en Suba cerca a un parque' } });
    borde.cuando('POST /portal/entender', entendido({ zonas: ['Suba'] }, ['cerca a un parque']));
    const { raiz } = await abrir(DECIRLO, { rol: 'inquilino' });
    expect(borde.hechas('POST /portal/entender').map((p) => p.cuerpo)).toEqual([{ texto: 'Algo en Suba cerca a un parque' }]);
    expect(dice(raiz)).toContain('Esto no lo pude poner en la búsqueda: «cerca a un parque».');
    expect(dice(raiz)).not.toMatch(/inteligencia|\bIA\b/i);
    expect(leerBusqueda()).toMatchObject({ principal: {}, dicha: { zonas: ['Suba'] } });
    await tocar(raiz, 'frase-zonas');
    expect(leerBusqueda().editando).toEqual({ destino: 'dicha', parte: 'zonas' });
    await tocarBoton(raiz, 'Buscar así');
    expect(leerBusqueda().principal).toEqual({ zonas: ['Suba'] });
    expect(navegacion.dismissTo).toHaveBeenCalledWith('/buscar-arriendo');
  });

  it('si no entendió nada lo dice y no ofrece buscar todo', async () => {
    borde.cuando('POST /portal/entender', entendido({}, ['hola']));
    const { raiz } = await abrir(DECIRLO, { rol: 'inquilino' });
    await escribirEn(raiz, 'Di qué buscas', 'hola');
    await tocar(raiz, 'enviar-decirlo');
    expect(dice(raiz)).toContain('Dilo de otra forma');
    expect(hayBoton(raiz, 'Buscar así')).toBe(false);
  });

  it('si falla, lo escrito se queda; dos toques son un solo envío', async () => {
    borde.cuando('POST /portal/entender', errorDelServidor(429, 'DEMASIADAS_SOLICITUDES'));
    const { raiz } = await abrir(DECIRLO, { rol: 'inquilino' });
    await escribirEn(raiz, 'Di qué buscas', 'Casa en Suba');
    const enviar = nodo(raiz, 'enviar-decirlo').props.onPress;
    await act(async () => {
      enviar();
      enviar();
    });
    await pasar(1);
    expect(borde.hechas('POST /portal/entender')).toHaveLength(1);
    expect(raiz.root.findAll((n) => n.props.testID === 'campo-decirlo')[0].props.value).toBe('Casa en Suba');
    expect(dice(raiz)).toContain('Demasiados intentos');
  });
});

describe('«Avísame»', () => {
  const AVISAME = '(portal)/avisame';

  it('sin cuenta se arma y la pide al guardar; al volver la guarda una sola vez', async () => {
    empezarAviso({ tipo: 'CASA' });
    const sin = await abrir(AVISAME);
    await tocar(sin.raiz, 'frecuencia-UNA_VEZ_AL_DIA');
    await tocarBoton(sin.raiz, 'Avísame');
    const datos = { filtros: { tipo: 'CASA' }, frecuencia: 'UNA_VEZ_AL_DIA' };
    expect(leerPendiente()).toEqual({ para: 'avisar', ruta: '/avisame', datos });

    borde.cuando('POST /inquilino/busquedas', busqueda('b1'));
    const { raiz } = await abrir(AVISAME, { rol: 'inquilino' });
    expect(borde.hechas('POST /inquilino/busquedas').map((p) => p.cuerpo)).toEqual([{ tipo: 'CASA', frecuencia: 'UNA_VEZ_AL_DIA' }]);
    expect(textosDe(raiz)).toContain('Te vamos a avisar');
    expect(dice(raiz)).toContain('Lo ves en tus avisos, aquí en la app');
    expect(dice(raiz)).not.toMatch(/celular|cread[oa]/i);
  });

  it('sin decir nada no manda; con cinco lleva a Mis búsquedas', async () => {
    const { raiz } = await abrir(AVISAME, { rol: 'inquilino' });
    await tocarBoton(raiz, 'Avísame');
    expect(dice(raiz)).toContain('al menos una cosa');
    expect(borde.hechas('POST /inquilino/busquedas')).toHaveLength(0);
    borde.cuando('POST /inquilino/busquedas', errorDelServidor(409, 'MAXIMO_DE_BUSQUEDAS'));
    await act(async () => ponerFiltros('aviso', { tipo: 'CASA' }));
    await tocarBoton(raiz, 'Avísame');
    await tocarBoton(raiz, 'Ver mis búsquedas');
    expect(navegacion.push).toHaveBeenCalledWith('/mis-busquedas');
  });

  it('cambiar una guardada manda también lo que se quitó, y vuelve', async () => {
    empezarAviso({ ...NADA, tipo: 'CASA', mascotas: true }, busqueda('b7', { frecuencia: 'UNA_VEZ_AL_DIA' }));
    borde.cuando('PATCH /inquilino/busquedas/b7', busqueda('b7'));
    const { raiz } = await abrir(AVISAME, { rol: 'inquilino' });
    await act(async () => ponerFiltros('aviso', { tipo: 'CASA' }));
    await tocarBoton(raiz, 'Guardar los cambios');
    expect(borde.hechas('PATCH /inquilino/busquedas/b7')[0].cuerpo).toEqual({ ...NADA, tipo: 'CASA', frecuencia: 'UNA_VEZ_AL_DIA' });
    expect(navegacion.back).toHaveBeenCalled();
  });

  it('con la cuenta de quien arrienda no se hace nada de esto', async () => {
    ponerPendiente({ para: 'avisar', ruta: '/avisame', datos: { filtros: { tipo: 'CASA' }, frecuencia: 'APENAS_SALGA' } });
    const { raiz } = await abrir(AVISAME, { rol: 'arrendador' });
    expect(textosDe(raiz)).toContain('Es para quien busca arriendo');
    expect(borde.peticiones.some((p) => p.metodo !== 'GET')).toBe(false);
  });
});

describe('Mis búsquedas', () => {
  const MIS = '(inquilino)/mis-busquedas';

  it('apaga al instante; si falla, vuelve a como estaba', async () => {
    borde.cuando('GET /inquilino/busquedas', [busqueda('b1')]).cuando('PATCH /inquilino/busquedas/b1', errorDelServidor(429, 'DEMASIADAS_SOLICITUDES'));
    const { raiz } = await abrir(MIS, { rol: 'inquilino' });
    const encendida = () => nodo(raiz, 'encender-b1').props.accessibilityState.checked;
    await act(async () => nodo(raiz, 'encender-b1').props.onPress());
    expect(encendida()).toBe(false);
    await pasar(1);
    expect(encendida()).toBe(true);
    expect(dice(raiz)).toContain('Demasiados intentos');
    borde.cuando('PATCH /inquilino/busquedas/b1', busqueda('b1', { activa: false }));
    borde.cuando('GET /inquilino/busquedas', [busqueda('b1', { activa: false })]);
    await tocar(raiz, 'encender-b1');
    expect(encendida()).toBe(false);
    expect(dice(raiz)).toContain('Apagada');
  });

  it('borrarla pregunta antes; una que ya no estaba cuenta como borrada', async () => {
    borde.cuando('GET /inquilino/busquedas', [busqueda('b1')]).cuando('DELETE /inquilino/busquedas/b1', errorDelServidor(404, 'NO_ENCONTRADO'));
    const { raiz } = await abrir(MIS, { rol: 'inquilino' });
    await tocarBoton(raiz, 'Borrar');
    expect(borde.hechas('DELETE /inquilino/busquedas/b1')).toHaveLength(0);
    borde.cuando('GET /inquilino/busquedas', []);
    await tocar(raiz, 'borrar-busqueda');
    expect(textosDe(raiz)).toContain('Todavía no tienes búsquedas');
  });

  it('con cinco no ofrece otra', async () => {
    borde.cuando('GET /inquilino/busquedas', ['1', '2', '3', '4', '5'].map((id) => busqueda(id)));
    const { raiz } = await abrir(MIS, { rol: 'inquilino' });
    expect(hayBoton(raiz, 'Agregar otra búsqueda')).toBe(false);
    expect(dice(raiz)).toContain('Puedes tener hasta 5');
  });

  it('desde un aviso abre ese anuncio en su lugar, aunque lo de la memoria no lo traiga', async () => {
    borde.cuando('GET /inquilino/busquedas', [busqueda('b1')]);
    const app = await abrir(MIS, { rol: 'inquilino' });
    borde.cuando('GET /inquilino/busquedas', [
      busqueda('b1', { avisados: [{ anuncio_id: 'an-9', codigo: 'NUEVO999', avisado_en: '2026-10-02T16:00:00Z' }] }),
    ]);
    const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/${MIS}`).default;
    await app.ir({ grupo: LayoutInquilino, nombre: 'otra', pantalla: <Pantalla key="aviso" />, params: { anuncio: 'an-9' } });
    expect(textosDe(app.raiz)).not.toContain('Agregar otra búsqueda');
    await pasar(1);
    expect(navegacion.back).toHaveBeenCalledTimes(1);
    expect(navegacion.push.mock.calls).toEqual([['/anuncio/NUEVO999']]);
  });

  it('con la app cerrada, sin nada detrás, también', async () => {
    borde.cuando('GET /inquilino/busquedas', [
      busqueda('b1', { avisados: [{ anuncio_id: 'an-9', codigo: 'NUEVO999', avisado_en: '2026-10-02T16:00:00Z' }] }),
    ]);
    const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/${MIS}`).default;
    await abrirApp({ rol: 'inquilino', grupo: LayoutInquilino, nombre: 'mis-busquedas', pantalla: <Pantalla />, params: { anuncio: 'an-9' } }, { despierto: true });
    navegacion.puedeVolver = false;
    await pasar(2);
    expect(navegacion.replace).toHaveBeenCalledWith('/anuncio/NUEVO999');
  });

  it('si ese aviso ya no está, se queda en la lista', async () => {
    borde.cuando('GET /inquilino/busquedas', [busqueda('b1')]);
    const { raiz } = await abrir(MIS, { rol: 'inquilino', params: { anuncio: 'viejo' } });
    expect(hayBoton(raiz, 'Agregar otra búsqueda')).toBe(true);
    expect(navegacion.replace).not.toHaveBeenCalled();
  });

  it('«Ver lugares» busca con esos filtros', async () => {
    borde.cuando('GET /inquilino/busquedas', [busqueda('b1', { filtros: { ...NADA, zonas: ['Suba'], mascotas: true } })]);
    const { raiz } = await abrir(MIS, { rol: 'inquilino' });
    await tocarBoton(raiz, 'Ver lugares');
    expect(leerBusqueda().principal).toEqual({ zonas: ['Suba'], mascotas: true });
    expect(navegacion.dismissTo).toHaveBeenCalledWith('/buscar-arriendo');
  });
});

describe('Cuenta', () => {
  const MAS = '(inquilino)/(pestanas)/mas';
  it('quien busca ve «Mis búsquedas» con cuántas avisan', async () => {
    borde.cuando('GET /inquilino/contratos', []).cuando('GET /inquilino/mi-arriendo', []);
    borde.cuando('GET /inquilino/busquedas', [busqueda('1'), busqueda('2', { activa: false })]);
    const { raiz } = await abrir(MAS, { rol: 'inquilino' });
    expect(textosDe(raiz)).toContain('1 activa');
    await tocar(raiz, 'puerta-busquedas');
    expect(navegacion.push).toHaveBeenCalledWith('/mis-busquedas');
    for (const t of ['Tengo un código', 'Llevar mi arriendo', 'Mi perfil', 'Mis datos', 'Avisos', 'Cerrar sesión']) {
      expect(textosDe(raiz)).toContain(t);
    }
  });
  it('sin portal no se nota ni se pide', async () => {
    borde.cuando('GET /auth/capacidades', { verificacion_correo: false, recuperacion_contrasena: false }).cuando('GET /inquilino/contratos', []);
    const { raiz } = await abrir(MAS, { rol: 'inquilino' });
    expect(dice(raiz)).not.toContain('búsquedas');
    expect(borde.hechas('GET /inquilino/busquedas')).toHaveLength(0);
  });
});
