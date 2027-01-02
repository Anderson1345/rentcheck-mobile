// EA3 P6: por dónde se llega a lo del portal y qué espera en cada Inicio; y que sin portal nada se nota (R32). Contra el borde
// de mentira.
import type { ComponentType } from 'react';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import LayoutArrendador from '../../app/(arrendador)/_layout';
import LayoutPestanasArrendador from '../../app/(arrendador)/(pestanas)/_layout';
import LayoutInquilino from '../../app/(inquilino)/_layout';
import LayoutPestanasInquilino from '../../app/(inquilino)/(pestanas)/_layout';
import type { Alerta, TipoAlerta } from '../api/alertas';
import { abrirApp, pasar } from '../pruebas/app';
import { borde, errorDelServidor } from '../pruebas/borde';
import { llenar, RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { miArriendoEa2 } from '../pruebas/datosEa2';
import type { panelEjemplo } from '../pruebas/datosPanel';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, hayBoton, pulsar, textosDe } from '../pruebas/pantallas';
import type { RolSesion } from '../sesion/tipos';

jest.mock('expo-secure-store', () => ({
  getItemAsync: async () => null,
  setItemAsync: async () => undefined,
  deleteItemAsync: async () => undefined,
}));
jest.mock('expo-file-system/legacy', () => ({ getInfoAsync: async () => ({ exists: false }) }));
jest.mock('expo-router', () => jest.requireActual('../pruebas/app').routerConLayouts);
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.setTimeout(60_000);

const SIN = { verificacion_correo: false, recuperacion_contrasena: false, ia: { activa: false } };
const portal = (activo: boolean) => ({ ...SIN, portal: { activo } });
/** A mediodía, en Bogotá, del 2 de octubre de 2026 (el de los datos de ejemplo). */
const HOY = new Date('2026-10-02T17:00:00Z');
const A_LAS_3 = '2026-10-02T20:00:00.000Z';
const DIRECCION = 'Calle 100 # 7-21';

beforeEach(() => {
  jest.useFakeTimers({ now: HOY });
  borde.reiniciar();
  llenar(borde);
  borde.cuando('GET /auth/capacidades', portal(true)).cuando('GET /inquilino/mi-arriendo', []);
});
afterEach(() => jest.useRealTimers());

async function abrir(archivo: string, params: Record<string, string> = {}) {
  const rol: RolSesion = archivo.startsWith('(arrendador)') ? 'arrendador' : 'inquilino';
  const Pantalla = jest.requireActual<{ default: ComponentType }>(`../../app/${archivo}`).default;
  const app = await abrirApp(
    {
      rol,
      grupo: rol === 'arrendador' ? LayoutArrendador : LayoutInquilino,
      pestanas: !archivo.includes('(pestanas)')
        ? undefined
        : rol === 'arrendador'
          ? LayoutPestanasArrendador
          : LayoutPestanasInquilino,
      nombre: archivo.split('/').at(-1),
      pantalla: <Pantalla />,
      params,
    },
    { despierto: true },
  );
  await pasar(3);
  return app.raiz;
}
const dice = (raiz: ReactTestRenderer) => textosDe(raiz).join(' | ').replace(/\u00a0/g, ' ');
const nodo = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
const tocar = async (raiz: ReactTestRenderer, testID: string) => {
  if (!nodo(raiz, testID)) throw new Error(`No hay «${testID}» en: ${dice(raiz)}`);
  await act(async () => nodo(raiz, testID).props.onPress());
  await pasar(1);
};
/** Lo que pidió, sin lo que es del marco (el perfil y si hay portal). */
const pidio = () =>
  borde.peticiones.map((p) => `${p.metodo} ${p.ruta}`).filter((r) => !/perfil$|\/auth\/capacidades$/.test(r));

const anuncio = (datos: object = {}) => ({
  id: 'a1',
  unidad_nombre: 'Apto 101',
  situacion: 'VISIBLE',
  revision: null,
  preguntaron: 1,
  esperan_respuesta: 1,
  ...datos,
});
const deQuienArrienda = (datos: object = {}) => ({
  id: 'c1',
  estado: 'ABIERTA',
  toca: 'RESPONDER',
  sin_leer: 1,
  anuncio: { id: 'a1', codigo: 'K7M2QX9A', titulo: 'Apartamento', unidad_id: 'u2', unidad: 'Apto 101' },
  quien_busca: { nombre: 'Marta' },
  visita: null,
  ...datos,
});
const deQuienBusca = (datos: object = {}) => ({
  id: 'c1',
  estado: 'ABIERTA',
  toca: 'ESPERAR',
  sin_leer: 0,
  anuncio: { codigo: 'K7M2QX9A', titulo: 'Apartamento de 2 habitaciones', barrio: 'Niza', arrienda: 'Rodrigo' },
  visita: null,
  ...datos,
});
const confirmada = { estado: 'CONFIRMADA', escogido: A_LAS_3, horarios: [A_LAS_3], lugar: { direccion: DIRECCION } };
const pagina = (...items: object[]) => ({ items, siguiente_cursor: null });

describe('el Inicio de quien arrienda', () => {
  const PANEL = '(arrendador)/(pestanas)/panel';
  const panel = (pendientes: object) => {
    const base = RUTAS_DE_EJEMPLO['GET /arrendadores/panel'] as ReturnType<typeof panelEjemplo>;
    return { ...base, pendientes: { ...base.pendientes, ...pendientes } };
  };
  const BASE = ['GET /arrendadores/panel', 'GET /alertas/conteo'];

  it('la visita de hoy es lo primero, en cuatro peticiones aunque haya pagos por revisar', async () => {
    borde
      .cuando('GET /arrendadores/panel', panel({ comprobantes_por_validar: 2 }))
      .cuando('GET /anuncios', [anuncio()])
      .cuando('GET /conversaciones', pagina(deQuienArrienda({ toca: 'IR_A_LA_VISITA', visita: confirmada })));
    const raiz = await abrir(PANEL);
    expect(dice(raiz)).toContain('Hoy tienes una visita');
    expect(dice(raiz)).toContain('Marta, a las 3:00 p. m., Apto 101');
    expect(pidio().sort()).toEqual([...BASE, 'GET /anuncios', 'GET /conversaciones'].sort());
    await pulsar(raiz, 'Ver la visita');
    expect(navegacion.push).toHaveBeenCalledWith({ pathname: '/interesado/[id]/visita', params: { id: 'c1' } });
  });

  it('si nadie ha preguntado no pide las conversaciones, y el pago por revisar dice de quién es', async () => {
    borde
      .cuando('GET /arrendadores/panel', panel({ comprobantes_por_validar: 1 }))
      .cuando('GET /anuncios', [anuncio({ preguntaron: 0, esperan_respuesta: 0 })]);
    await abrir(PANEL);
    expect(pidio().sort()).toEqual([...BASE, 'GET /anuncios', 'GET /pagos?estado=PENDIENTE'].sort());
  });

  it('sin unidades no puede haber anuncios: no los pide', async () => {
    const base = panel({});
    borde.cuando('GET /arrendadores/panel', { ...base, ocupacion: { ...base.ocupacion, unidades: 0, unidades_detalle: [] } });
    await abrir(PANEL);
    expect(pidio()).not.toContain('GET /anuncios');
  });

  it('si los anuncios fallan, el Inicio sigue como siempre', async () => {
    borde.cuando('GET /anuncios', errorDelServidor(500, 'ERROR_INTERNO'));
    const raiz = await abrir(PANEL);
    expect(dice(raiz)).toContain('Camilo te debe 1 mes');
    expect(dice(raiz)).not.toMatch(/Ocurrió un error|Reintentar/);
  });

  it('quien espera respuesta, «¿sigue libre?» y en revisión salen en «Lo que te toca»', async () => {
    borde
      .cuando('GET /anuncios', [
        anuncio(),
        anuncio({ id: 'a2', unidad_nombre: 'Casa', situacion: 'POR_CONFIRMAR', preguntaron: 0, esperan_respuesta: 0 }),
        anuncio({
          id: 'a3',
          unidad_nombre: 'Local',
          situacion: 'EN_REVISION',
          preguntaron: 0,
          esperan_respuesta: 0,
          revision: { desde: A_LAS_3, explicacion: null, puede_explicar: true },
        }),
      ])
      .cuando('GET /conversaciones', pagina(deQuienArrienda()));
    const raiz = await abrir('(arrendador)/pendientes');
    await tocar(raiz, 'tarea-preguntas');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/interesado/[id]', params: { id: 'c1' } });
    await tocar(raiz, 'tarea-sigueLibre');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/mi-anuncio/[id]', params: { id: 'a2' } });
    await tocar(raiz, 'tarea-enRevision');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/mi-anuncio/[id]', params: { id: 'a3' } });
  });
});

describe('el Inicio de quien vive en arriendo', () => {
  const INICIO = '(inquilino)/(pestanas)/mi-panel';

  it('la visita de hoy, sin la dirección; el contrato por aceptar, después; y el mes sigue a la vista', async () => {
    borde.cuando(
      'GET /inquilino/conversaciones',
      pagina(deQuienBusca({ id: 'c2', toca: 'ACEPTAR_CONTRATO' }), deQuienBusca({ toca: 'IR_A_LA_VISITA', visita: confirmada })),
    );
    const raiz = await abrir(INICIO);
    expect(dice(raiz)).toContain('Hoy tienes una visita a las 3:00 p. m.');
    expect(dice(raiz)).not.toContain(DIRECCION);
    expect(nodo(raiz, 'fila-del-mes')).toBeDefined();
    await pulsar(raiz, 'Ver la visita');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/charla/[id]/visita', params: { id: 'c1' } });
    await tocar(raiz, 'por-responder-contrato-c2');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/charla/[id]/contrato', params: { id: 'c2' } });
    expect(borde.hechas('GET /inquilino/conversaciones')).toHaveLength(1);
  });

  it('cuando ya avisó que se va, «Buscar otro lugar» lleva a Buscar', async () => {
    borde.cuando('GET /inquilino/conversaciones', pagina()).cuando('GET /inquilino/contratos/c1', {
      ...(RUTAS_DE_EJEMPLO['GET /inquilino/contratos/c1'] as object),
      aviso_no_renovacion: { estado: 'DADO', dado_por: 'INQUILINO' },
      terminacion_anticipada: { estado: 'NINGUNA' },
    });
    const raiz = await abrir(INICIO);
    expect(dice(raiz)).toContain('Aquí vas hasta el 31 de julio de 2027');
    await tocar(raiz, 'buscar-otro-lugar');
    expect(navegacion.push).toHaveBeenLastCalledWith('/buscar-arriendo');
  });

  it('en «Mi arriendo»: la visita es lo primero, y el mes pasa a una franja', async () => {
    const propio = miArriendoEa2();
    borde
      .cuando('GET /inquilino/contratos', [])
      .cuando('GET /inquilino/mi-arriendo', [propio])
      .cuando(`GET /inquilino/mi-arriendo/${propio.id}`, propio)
      .cuando('GET /inquilino/conversaciones', pagina(deQuienBusca({ toca: 'IR_A_LA_VISITA', visita: confirmada })));
    const raiz = await abrir(INICIO);
    expect(dice(raiz)).toContain('Hoy tienes una visita a las 3:00 p. m.');
    expect(nodo(raiz, 'fila-del-mes')).toBeDefined();
    await pulsar(raiz, 'Ver la visita');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/charla/[id]/visita', params: { id: 'c1' } });
  });
});

describe('Mis datos y cerrar la cuenta', () => {
  const DATOS = { arrendador: '(arrendador)/tus-datos', inquilino: '(inquilino)/mis-datos' } as const;

  it('dicen lo que de verdad se borra del portal en cada rol', async () => {
    const suya = dice(await abrir(DATOS.inquilino));
    expect(suya).toContain('También tus búsquedas, lo que guardaste, tus mensajes y a quién bloqueaste.');
    expect(suya).toContain('Si reportaste un anuncio, queda el motivo, sin tu nombre.');
    const arrienda = dice(await abrir(DATOS.arrendador));
    expect(arrienda).toContain('Tus anuncios se quitan, tus conversaciones se cierran y tus visitas se cancelan.');
    expect(arrienda).toContain('Quedan también los mensajes que escribiste antes de un contrato que sí se hizo.');
  });

  it.each(['arrendador', 'inquilino'] as const)('503 CUENTA_OCUPADA (%s): sigue abierta y se repite sin escribir otra vez', async (rol) => {
    borde.cuando('POST /cuenta/baja', errorDelServidor(503, 'CUENTA_OCUPADA'));
    const raiz = await abrir(DATOS[rol]);
    await tocar(raiz, 'casilla-entiendo');
    await escribirEn(raiz, 'Tu contraseña', 'clave123');
    await tocar(raiz, 'boton-decision');
    expect(dice(raiz)).toContain('Tu cuenta sigue abierta');
    expect(dice(raiz).includes('Puede que tus anuncios ya se hayan quitado')).toBe(rol === 'arrendador');
    await tocar(raiz, 'boton-decision');
    expect(borde.hechas('POST /cuenta/baja')).toHaveLength(2);
  });

  it('a las personas bloqueadas se llega desde «Mis datos» y desde «Quién ve lo tuyo»', async () => {
    await tocar(await abrir(DATOS.inquilino), 'bloqueados');
    expect(navegacion.push).toHaveBeenLastCalledWith('/mis-bloqueados');
    borde.cuando('GET /enlaces', []);
    await tocar(await abrir('(arrendador)/quien-ve'), 'bloqueados');
    expect(navegacion.push).toHaveBeenLastCalledWith('/bloqueados');
  });
});

describe('los avisos al celular', () => {
  const PREFERENCIAS = {
    disponible: true,
    preferencias: [
      { grupo: 'PAGOS', activo: true },
      { grupo: 'MENSAJES', activo: true },
    ],
  };
  it.each(['(arrendador)/avisos-celular', '(inquilino)/mis-avisos'])('%s: Mensajes, solo con portal', async (archivo) => {
    borde.cuando('GET /avisos/preferencias', PREFERENCIAS);
    expect(nodo(await abrir(archivo), 'aviso-MENSAJES')).toBeDefined();
    borde.cuando('GET /auth/capacidades', portal(false));
    const sin = await abrir(archivo);
    expect(nodo(sin, 'aviso-MENSAJES')).toBeUndefined();
    expect(nodo(sin, 'aviso-PAGOS')).toBeDefined();
  });
});

describe('sin portal nada se nota (R32)', () => {
  const PANTALLAS = [
    ['(arrendador)/(pestanas)/panel', ['GET /arrendadores/panel', 'GET /alertas/conteo']],
    ['(arrendador)/pendientes', ['GET /arrendadores/panel']],
    ['(arrendador)/quien-ve', ['GET /enlaces']],
    ['(arrendador)/tus-datos', ['GET /legal/politica/version']],
    ['(arrendador)/avisos-celular', ['GET /avisos/preferencias']],
    ['(inquilino)/mis-datos', ['GET /inquilino/contratos', 'GET /legal/politica/version']],
  ] as const;
  const apagadas = [
    ['no viene', SIN],
    ['es falso', portal(false)],
  ] as const;

  describe.each(apagadas)('portal.activo %s', (_como, capacidades) => {
    beforeEach(() => void borde.cuando('GET /auth/capacidades', capacidades));

    it.each(PANTALLAS)('%s pide lo de antes y no nombra nada del portal', async (archivo, rutas) => {
      borde.cuando('GET /enlaces', []);
      const raiz = await abrir(archivo);
      expect(pidio().sort()).toEqual([...rutas].sort());
      expect(dice(raiz)).not.toMatch(/anuncio|bloquead|visita|búsqueda|guardaste|Mensajes|Buscar otro/i);
    });

    it('quien vive en arriendo y ya avisó que se va ve su Inicio de siempre', async () => {
      borde.cuando('GET /inquilino/contratos/c1', {
        ...(RUTAS_DE_EJEMPLO['GET /inquilino/contratos/c1'] as object),
        aviso_no_renovacion: { estado: 'DADO', dado_por: 'INQUILINO' },
        terminacion_anticipada: { estado: 'NINGUNA' },
      });
      const raiz = await abrir('(inquilino)/(pestanas)/mi-panel');
      expect(nodo(raiz, 'buscar-otro-lugar')).toBeUndefined();
      expect(pidio().filter((r) => /conversaciones|portal|anuncios/.test(r))).toEqual([]);
      expect(hayBoton(raiz, 'Pagar')).toBe(true);
    });
  });
});

describe('cada aviso del portal, tocado en la lista de avisos', () => {
  const charla = { tipo: 'CONVERSACION', id: 'c1', contrato_id: null };
  const delAnuncio = { tipo: 'ANUNCIO', id: 'a1', contrato_id: null };
  const CASOS: [RolSesion, TipoAlerta, object | null, unknown][] = [
    ['arrendador', 'ANUNCIO_POR_CONFIRMAR', delAnuncio, { pathname: '/mi-anuncio/[id]', params: { id: 'a1' } }],
    ['arrendador', 'CONVERSACION_NUEVA', charla, { pathname: '/interesado/[id]', params: { id: 'c1' } }],
    ['arrendador', 'INVITACION_ARRIENDO_ANULADA', null, null],
    ['inquilino', 'VISITA_PROPUESTA', charla, { pathname: '/charla/[id]', params: { id: 'c1' } }],
    ['inquilino', 'CONTRATO_PARA_ACEPTAR', charla, { pathname: '/charla/[id]/contrato', params: { id: 'c1' } }],
    ['inquilino', 'BUSQUEDA_CON_ANUNCIOS', delAnuncio, { pathname: '/mis-busquedas', params: { anuncio: 'a1' } }],
    ['inquilino', 'BUSQUEDA_CON_ANUNCIOS', null, '/mis-busquedas'],
    ['inquilino', 'COBRO_ARREGLO_PERDONADO', { tipo: 'SOLICITUD_MANTENIMIENTO', id: 's1', contrato_id: null }, { pathname: '/solicitud/[id]', params: { id: 's1' } }],
  ];
  it.each(CASOS)('%s, %s', async (rol, tipo, recurso, destino) => {
    const alerta = { id: 'n1', tipo, mensaje: 'Lo que dice el servidor.', leida: false, creado_en: A_LAS_3, recurso } as unknown as Alerta;
    const raizDe = rol === 'arrendador' ? '/alertas' : '/inquilino/alertas';
    borde
      .cuando(`GET ${raizDe}${rol === 'arrendador' ? '/feed' : ''}?limite=20`, { items: [alerta], siguiente_cursor: null, no_leidas: 1 })
      .cuando(`PATCH ${raizDe}/n1/leida`, {});
    const raiz = await abrir(rol === 'arrendador' ? '(arrendador)/alertas-arrendador' : '(inquilino)/alertas');
    const fila = raiz.root.findAll(
      (n) => n.props.accessibilityRole === 'button' && typeof n.props.onPress === 'function' &&
        n.findAll((h) => h.props.children === 'Lo que dice el servidor.').length > 0,
    )[0];
    if (!fila) throw new Error(`No salió el aviso: ${dice(raiz)}`);
    await act(async () => fila.props.onPress());
    if (destino === null) expect(navegacion.push).not.toHaveBeenCalled();
    else expect(navegacion.push).toHaveBeenCalledWith(destino);
  });
});
