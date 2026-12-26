// EA2 B7: «Mi arriendo», lo que lleva quien vive ahí por su cuenta, y la invitación a quien le arrienda.
import { Alert, Share } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Cuenta from '../../app/(inquilino)/(pestanas)/mas';
import Inicio from '../../app/(inquilino)/(pestanas)/mi-panel';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import Arreglos from '../../app/(inquilino)/(pestanas)/solicitudes';
import Propio from '../../app/(inquilino)/mi-arriendo/[id]/index';
import Dano from '../../app/(inquilino)/mi-arriendo/[id]/dano';
import Editar from '../../app/(inquilino)/mi-arriendo/[id]/editar';
import Fotos from '../../app/(inquilino)/mi-arriendo/[id]/fotos';
import Invitar from '../../app/(inquilino)/mi-arriendo/[id]/invitar';
import Mes from '../../app/(inquilino)/mi-arriendo/[id]/mes';
import Pago from '../../app/(inquilino)/mi-arriendo/[id]/pago';
import QuienArrienda from '../../app/(inquilino)/mi-arriendo/[id]/quien-arrienda';
import Nuevo from '../../app/(inquilino)/mi-arriendo/nuevo';
import MisArriendos from '../../app/(inquilino)/mis-arriendos';
import type { InvitacionDetalle } from '../api/miArriendo';
import { elegirArriendoPropio } from '../miArriendo/elegido';
import { comoVaElPago, comoVaLaInvitacion, diaDePago, mesQueToca } from '../miArriendo/textos';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { fallo, invitacionEa2, miArriendoEa2, pagoPropioEa2 } from '../pruebas/datosEa2';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, pulsar, respuestaDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';
import { servidor } from '../pruebas/servidor';

jest.mock('expo-router', () => jest.requireActual('../pruebas/navegacion').routerFalso);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: jest.requireActual('../pruebas/servidor').servidor.api,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../componentes/v6/vibrar', () => ({
  vibrarExito: jest.fn(),
  vibrarAdvertencia: jest.fn(),
}));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: async () => ({ tipo: 'elegida', archivo: { uri: 'file:///mia.jpg' } }),
}));
jest.mock('../utilidades/comprobante', () => ({
  ...jest.requireActual('../utilidades/comprobante'),
  prepararFoto: async () => ({
    uri: 'file:///lista.jpg',
    name: 'foto.jpg',
    type: 'image/jpeg',
    nombreVisible: 'Foto',
  }),
}));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, nodo, espera } = caminos({
  '/mi-panel': ['inquilino', Inicio],
  '/pagos': ['inquilino', MisPagos],
  '/solicitudes': ['inquilino', Arreglos],
  '/mas': ['inquilino', Cuenta],
  '/mis-arriendos': ['inquilino', MisArriendos],
  '/mi-arriendo/nuevo': ['inquilino', Nuevo],
  '/mi-arriendo/[id]': ['inquilino', Propio],
  '/mi-arriendo/[id]/editar': ['inquilino', Editar],
  '/mi-arriendo/[id]/mes': ['inquilino', Mes],
  '/mi-arriendo/[id]/pago': ['inquilino', Pago],
  '/mi-arriendo/[id]/dano': ['inquilino', Dano],
  '/mi-arriendo/[id]/fotos': ['inquilino', Fotos],
  '/mi-arriendo/[id]/invitar': ['inquilino', Invitar],
  '/mi-arriendo/[id]/quien-arrienda': ['inquilino', QuienArrienda],
});

const RAIZ = '/inquilino/mi-arriendo';
const suya = (pantalla = '', params: Record<string, string> = {}) => ({
  pathname: `/mi-arriendo/[id]${pantalla}`,
  params: { id: 'r1', ...params },
});
const cuerpos = (ruta: string) => servidor.hechas(ruta).map((l) => l.cuerpo);
const dosToques = (raiz: ReactTestRenderer, testID: string) =>
  act(async () => {
    const boton = nodo(raiz, testID, 'onPress');
    boton.props.onPress();
    boton.props.onPress();
  });
/** Lo que no se puede decir de algo que solo anotó una persona. */
const PROHIBIDO = /deb[eo]s|vencid|confirmad|en mora/i;

let compartir: jest.SpyInstance;
beforeEach(() => {
  fijarReloj();
  elegirArriendoPropio(null);
  servidor.reiniciar();
  navegacion.reiniciar({});
  // Quien confirma en un cuadro del teléfono toca lo último.
  jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botones) => botones?.at(-1)?.onPress?.());
  compartir = jest
    .spyOn(Share, 'share')
    .mockResolvedValue({ action: 'sharedAction', activityType: undefined });
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO))
    servidor.cuando(ruta, respuesta);
  servidor
    .cuando('GET /inquilino/contratos', [])
    .cuando(`GET ${RAIZ}`, [miArriendoEa2()])
    .cuando(`GET ${RAIZ}/r1`, miArriendoEa2())
    .cuando(`GET ${RAIZ}/r1/danos`, [])
    .cuando(`GET ${RAIZ}/r1/fotos`, []);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
  jest.restoreAllMocks();
});

describe('sin contrato, en las pestañas de siempre', () => {
  it('Inicio: el mes que toca, anotar y que solo lo ve quien lo lleva', async () => {
    const raiz = await abrir('/mi-panel');
    const texto = textos(raiz);
    expect(texto).toContain('Te toca pagar octubre');
    expect(texto).toContain('$950.000');
    expect(texto).toContain('Faltan 3 días, hasta el 5 de octubre');
    expect(texto).toContain('Solo lo ves tú.');
    expect(texto).toContain('Fotos | Arreglos | Invitar');
    expect(texto).not.toMatch(PROHIBIDO);
    await tocar(raiz, 'anotar-que-pague');
    expect(navegacion.push).toHaveBeenCalledWith(suya('/pago', { mes: '2026-10' }));
  });

  it('Mis pagos: un mes sin anotar sale oscuro y dice «Sin anotar», nunca que se debe', async () => {
    const raiz = await abrir('/pagos');
    const texto = textos(raiz);
    expect(texto).toContain('Hay 2 meses sin anotar');
    expect(texto).toContain('Anotado | Sin anotar');
    expect(texto).toContain('Solo lo ves tú.');
    expect(texto).not.toMatch(PROHIBIDO);
    const clases = raiz.root
      .findAll((n) => n.props.clase !== undefined && n.props.alto !== undefined)
      .map((n) => n.props.clase);
    expect(clases).not.toContain('debe');
  });

  it('Arreglos: los suyos; y sin llevar ninguno, ofrece el código o llevarlo', async () => {
    let raiz = await abrir('/solicitudes');
    expect(textos(raiz)).toContain('Anotar un daño');
    servidor.cuando(`GET ${RAIZ}`, []);
    raiz = await abrir('/mi-panel');
    expect(textos(raiz)).toContain('Agregar contrato con código');
    await tocar(raiz, 'lo-llevo-yo');
    expect(navegacion.push).toHaveBeenCalledWith('/mi-arriendo/nuevo');
  });

  it('con contrato, el contrato manda en Inicio y lo propio queda en Cuenta', async () => {
    servidor.cuando('GET /inquilino/contratos', RUTAS_DE_EJEMPLO['GET /inquilino/contratos']);
    let raiz = await abrir('/mi-panel');
    expect(textos(raiz)).not.toContain('Mi apartamento');
    expect(nodo(raiz, 'anotar-que-pague', 'onPress')).toBeUndefined();
    raiz = await abrir('/mas');
    await tocar(raiz, 'lo-que-llevas');
    expect(navegacion.push).toHaveBeenCalledWith('/mis-arriendos');
    raiz = await abrir('/mis-arriendos');
    await tocar(raiz, 'propio-r1');
    expect(navegacion.push).toHaveBeenLastCalledWith(suya());
  });

  it('con cinco no deja empezar otro', async () => {
    servidor.cuando(
      `GET ${RAIZ}`,
      ['a', 'b', 'c', 'd', 'e'].map((id) => miArriendoEa2({ id })),
    );
    const raiz = await abrir('/mis-arriendos');
    expect(textos(raiz)).toContain('Puedes llevar hasta 5');
    expect(nodo(raiz, 'llevar-otro', 'onPress').props.deshabilitado).toBe(true);
  });
});

describe('empezar, corregir y terminar', () => {
  it('se crea una sola vez, con la misma clave al repetir', async () => {
    servidor.cuando(`POST ${RAIZ}`, fallo('ERROR', undefined, 500));
    const raiz = await abrir('/mi-arriendo/nuevo');
    await pulsar(raiz, 'Empezar');
    expect(textos(raiz)).toContain('Ponle un nombre.');
    await escribirEn(raiz, '¿Cómo le dices al lugar?', 'Mi apartamento');
    await escribirEn(raiz, '¿Cuánto pagas al mes?', '950.000');
    await tocar(raiz, 'dia-5');
    expect(respuestaDe(raiz, 'Anotas desde')).toBe('Octubre de 2026');
    await pulsar(raiz, 'Empezar');
    servidor.cuando(`POST ${RAIZ}`, miArriendoEa2());
    await pulsar(raiz, 'Empezar');
    const [a, b] = servidor.hechas(`POST ${RAIZ}`);
    expect(a.cuerpo).toEqual({
      lugar: 'Mi apartamento',
      valor_centavos: 95_000_000,
      dia_pago: 5,
      desde: '2026-10',
    });
    expect(b.encabezados).toEqual(a.encabezados);
    expect(navegacion.replace).toHaveBeenCalledWith(suya());
  });

  it('corregir manda solo lo que cambió; dejar de llevarlo avisa que no se deshace', async () => {
    servidor
      .cuando(`PATCH ${RAIZ}/r1`, miArriendoEa2())
      .cuando(`POST ${RAIZ}/r1/terminar`, miArriendoEa2());
    let raiz = await abrir(suya('/editar'));
    await escribirEn(raiz, '¿Cuánto pagas al mes?', '1.000.000');
    await pulsar(raiz, 'Guardar');
    expect(cuerpos(`PATCH ${RAIZ}/r1`)).toEqual([{ valor_centavos: 100_000_000 }]);
    raiz = await abrir(suya());
    await tocar(raiz, 'terminar-propio');
    expect(textos(raiz)).toContain('No se puede deshacer');
    await act(async () =>
      raiz.root
        .findAll((n) => n.props.testID === 'casilla-entiendo' && n.props.onCambiar)[0]
        .props.onCambiar(true),
    );
    await dosToques(raiz, 'boton-decision');
    expect(servidor.hechas(`POST ${RAIZ}/r1/terminar`)).toHaveLength(1);
  });

  it('uno que ya terminó solo se mira', async () => {
    servidor.cuando(`GET ${RAIZ}/r1`, miArriendoEa2({ estado: 'TERMINADO' }));
    const raiz = await abrir(suya());
    expect(textos(raiz)).toContain('Lo dejaste de llevar');
    for (const id of ['anotar-que-pague', 'terminar-propio', 'corregir-propio', 'puerta-invitar']) {
      expect(nodo(raiz, id, 'onPress')).toBeUndefined();
    }
  });
});

describe('pagos y daños', () => {
  it('anota un pago con foto; si está mal, se anula y se anota otro', async () => {
    const PAGOS = `POST ${RAIZ}/r1/pagos`;
    servidor
      .cuando(PAGOS, pagoPropioEa2('x2', '2026-10'))
      .cuando(`${PAGOS}/x1/anular`, pagoPropioEa2('x1', '2026-08'));
    let raiz = await abrir(suya('/pago', { mes: '2026-10' }));
    expect(respuestaDe(raiz, 'Es el pago de')).toBe('Octubre de 2026');
    await pulsar(raiz, 'Guardar');
    expect(textos(raiz)).toContain('Escoge cómo pagaste.');
    await tocar(raiz, 'medio-EFECTIVO');
    await pulsar(raiz, 'Elegir foto');
    await espera();
    await pulsar(raiz, 'Guardar');
    expect(servidor.hechas(PAGOS)).toMatchObject([
      {
        cuerpo: {
          mes: '2026-10',
          valor_centavos: '95000000',
          fecha: '2026-10-02',
          medio: 'EFECTIVO',
        },
        archivo: { uri: 'file:///lista.jpg' },
      },
    ]);
    raiz = await abrir(suya('/mes', { mes: '2026-08' }));
    expect(textos(raiz)).toContain('Lo anotaste tú');
    await tocar(raiz, 'anular-x1');
    expect(servidor.hechas(`${PAGOS}/x1/anular`)).toHaveLength(1);
  });

  it('lo marcado desde el enlace no dice «confirmado» ni quién fue', () => {
    expect(comoVaElPago(pagoPropioEa2('x', '2026-08', { desde_el_enlace: 'MARCADO' }))).toBe(
      'Se marcó desde el enlace',
    );
    expect(
      comoVaElPago(pagoPropioEa2('x', '2026-08', { desde_el_enlace: 'SIN_MARCAR' })),
    ).not.toMatch(PROHIBIDO);
    expect(
      comoVaLaInvitacion(invitacionEa2({ respondida_en: '2026-10-02T15:00:00.000Z' })).detalle,
    ).toContain('No se sabe quién lo abrió');
  });

  it('un daño se anota y después se le ponen fotos', async () => {
    const DANOS = `POST ${RAIZ}/r1/danos`;
    const dano = {
      id: 'd1',
      que_paso: 'Gotea el lavaplatos',
      avisado_el: null,
      avisado_como: null,
      arreglado_el: null,
      creado_en: '2026-10-02T15:00:00.000Z',
      fotos: [],
    };
    servidor
      .cuando(DANOS, () => {
        servidor.cuando(`GET ${RAIZ}/r1/danos`, [dano]);
        return dano;
      })
      .cuando(`${DANOS}/d1/fotos`, {
        id: 'f1',
        espacio: null,
        subida_en: '2026-10-02T15:00:00.000Z',
        foto_url: null,
      });
    const raiz = await abrir(suya('/dano'));
    await escribirEn(raiz, '¿Qué pasó?', 'Gotea el lavaplatos');
    await pulsar(raiz, 'Guardar');
    await espera();
    expect(textos(raiz)).toContain('Quedó anotado. Ahora puedes ponerle fotos.');
    await pulsar(raiz, 'Elegir de la galería');
    await espera();
    expect(cuerpos(DANOS)).toEqual([{ que_paso: 'Gotea el lavaplatos' }]);
    expect(servidor.hechas(`${DANOS}/d1/fotos`)[0].encabezados?.['Idempotency-Key']).toBeTruthy();
  });

  it('una foto del lugar pide de dónde es y se puede quitar', async () => {
    const FOTOS = `${RAIZ}/r1/fotos`;
    servidor
      .cuando(`GET ${FOTOS}`, [
        {
          id: 'f1',
          espacio: 'Sala',
          subida_en: '2026-10-01T15:00:00.000Z',
          foto_url: 'https://b.test/f1.jpg',
        },
      ])
      .cuando(`POST ${FOTOS}`, {})
      .cuando(`DELETE ${FOTOS}/f1`, undefined);
    const raiz = await abrir(suya('/fotos'));
    await pulsar(raiz, 'Elegir de la galería');
    expect(textos(raiz)).toContain('Elige la zona de la foto.');
    await pulsar(raiz, 'Cocina').catch(async () => {
      const celda = raiz.root.findAll((n) => n.props.titulo === 'Cocina' && n.props.onPress)[0];
      await act(async () => celda.props.onPress());
    });
    await pulsar(raiz, 'Elegir de la galería');
    await espera();
    expect(cuerpos(`POST ${FOTOS}`)).toEqual([{ espacio: 'Cocina' }]);
    await tocar(raiz, 'quitar-foto-f1');
    expect(servidor.hechas(`DELETE ${FOTOS}/f1`)).toHaveLength(1);
  });
});

describe('segunda vuelta (B10)', () => {
  it('mientras no se sabe si lleva uno, no dice que no tiene; si falla, deja reintentar', async () => {
    servidor.cuando(`GET ${RAIZ}`, () => new Promise(() => undefined));
    let raiz = await abrir('/mi-panel');
    expect(nodo(raiz, 'lo-llevo-yo', 'onPress')).toBeUndefined();
    servidor.cuando(`GET ${RAIZ}`, fallo('ERROR', undefined, 500));
    raiz = await abrir('/mi-panel');
    expect(nodo(raiz, 'lo-llevo-yo', 'onPress')).toBeUndefined();
    // Un servidor de antes no conoce la ruta: se ofrece lo de siempre.
    servidor.cuando(`GET ${RAIZ}`, fallo('NO', undefined, 404));
    raiz = await abrir('/mi-panel');
    expect(textos(raiz)).toContain('Agregar contrato con código');
  });

  it('el Inicio que quedó abierto cambia de día', async () => {
    const raiz = await abrir('/mi-panel');
    expect(textos(raiz)).toContain('Faltan 3 días');
    fijarReloj('2026-10-04T17:00:00Z');
    await act(async () =>
      raiz.root.findAll((n) => n.props.testID === 'inicio-propio' && n.props.onRefrescar)[0]
        .props.onRefrescar(),
    );
    await espera();
    expect(textos(raiz)).toContain('Falta 1 día');
  });

  it('dejar de llevarlo no se deshace: va con casilla', async () => {
    servidor.cuando(`POST ${RAIZ}/r1/terminar`, miArriendoEa2({ estado: 'TERMINADO' }));
    const raiz = await abrir(suya());
    await tocar(raiz, 'terminar-propio');
    expect(nodo(raiz, 'boton-decision', 'onPress').props.deshabilitado).toBe(true);
    expect(nodo(raiz, 'boton-decision', 'onPress').props.variante).toBe('rojo');
  });

  it('borrar el nombre de quien arrienda sí se manda', async () => {
    servidor.cuando(`PATCH ${RAIZ}/r1`, miArriendoEa2({ nombre_arrendador: null }));
    const raiz = await abrir(suya('/editar'));
    await escribirEn(raiz, '¿Quién te arrienda? (opcional)', '');
    await pulsar(raiz, 'Guardar');
    expect(cuerpos(`PATCH ${RAIZ}/r1`)).toEqual([{ nombre_arrendador: '' }]);
  });

  it('el mes dice lo que suma el servidor, y un medio nuevo no lo tumba', async () => {
    servidor.cuando(
      `GET ${RAIZ}/r1`,
      miArriendoEa2({
        meses: [{ mes: '2026-08', estado: 'ANOTADO', anotado_centavos: 120_000_000 }],
        pagos: [pagoPropioEa2('x1', '2026-08', { medio: 'CRIPTO' as never })],
      }),
    );
    const raiz = await abrir(suya('/mes', { mes: '2026-08' }));
    expect(textos(raiz)).toContain('Anotaste $1.200.000');
    expect(textos(raiz)).toContain('otro medio');
  });

  it('una foto que no subió se manda igual al reintentar, sin reducirla otra vez', async () => {
    const reducir = jest.spyOn(jest.requireMock('../utilidades/comprobante'), 'prepararFoto');
    servidor.cuando(`POST ${RAIZ}/r1/fotos`, fallo('ERROR', undefined, 500));
    const raiz = await abrir(suya('/fotos'));
    const sala = raiz.root.findAll((n) => n.props.titulo === 'Sala' && n.props.onPress)[0];
    await act(async () => sala.props.onPress());
    await pulsar(raiz, 'Elegir de la galería');
    await espera();
    await pulsar(raiz, 'Probar otra vez');
    await espera();
    expect(servidor.hechas(`POST ${RAIZ}/r1/fotos`)).toHaveLength(2);
    expect(reducir).toHaveBeenCalledTimes(1);
  });

  it('la lista no dice «solo lo ves tú» si alguno está compartido', async () => {
    servidor.cuando(`GET ${RAIZ}`, [miArriendoEa2({ invitacion: invitacionEa2() })]);
    const raiz = await abrir('/mis-arriendos');
    expect(textos(raiz)).not.toContain('Solo lo ves tú');
  });

  it('si ya había una invitación creada en otro teléfono, aparece para anularla', async () => {
    const raiz = await abrir(suya('/invitar'));
    servidor
      .cuando(`POST ${RAIZ}/r1/invitaciones`, fallo('YA_HAY_INVITACION'))
      .cuando(`GET ${RAIZ}/r1`, miArriendoEa2({ invitacion: invitacionEa2() }));
    await tocar(raiz, 'crear-invitacion');
    await espera();
    expect(nodo(raiz, 'anular-invitacion', 'onPress')).toBeDefined();
  });
});

describe('invitar', () => {
  const INVITAR = `POST ${RAIZ}/r1/invitaciones`;
  const URL = 'https://rentcheck.test/i/ABC123';

  it('los pagos van siempre; fotos y daños, si los escoge. Se comparte al crearla y la dirección no sale en la ruta', async () => {
    servidor.cuando(INVITAR, { ...invitacionEa2(), url: URL });
    const raiz = await abrir(suya('/invitar'));
    expect(textos(raiz)).toContain('Invita a Doña Elvira');
    await act(async () =>
      raiz.root
        .findAll((n) => n.props.testID === 'con-fotos' && n.props.onCambiar)[0]
        .props.onCambiar(true),
    );
    await dosToques(raiz, 'crear-invitacion');
    await espera();
    expect(cuerpos(INVITAR)).toEqual([{ con_fotos: true, con_danos: false }]);
    expect(compartir).toHaveBeenCalledTimes(1);
    expect(compartir.mock.calls[0][0].message).toContain(URL);
    expect(textos(raiz)).toContain('El enlace se ve una sola vez');
    expect(textos(raiz)).not.toContain(URL);
    expect(
      JSON.stringify([navegacion.push.mock.calls, navegacion.replace.mock.calls]),
    ).not.toContain('ABC123');
  });

  it('con una abierta solo se puede anular; vencida, deja crear otra', async () => {
    servidor
      .cuando(`GET ${RAIZ}/r1`, miArriendoEa2({ invitacion: invitacionEa2() }))
      .cuando(`${INVITAR}/i1/anular`, invitacionEa2({ estado: 'ANULADA' }));
    let raiz = await abrir(suya('/invitar'));
    expect(textos(raiz)).toContain('Sin respuesta todavía');
    expect(nodo(raiz, 'crear-invitacion', 'onPress')).toBeUndefined();
    await tocar(raiz, 'anular-invitacion');
    expect(servidor.hechas(`${INVITAR}/i1/anular`)).toHaveLength(1);
    servidor.cuando(
      `GET ${RAIZ}/r1`,
      miArriendoEa2({ invitacion: invitacionEa2({ vencida: true }) }),
    );
    raiz = await abrir(suya('/invitar'));
    expect(textos(raiz)).toContain('Se venció');
    expect(nodo(raiz, 'crear-invitacion', 'onPress')).toBeDefined();
  });
});

describe('¿es quien te arrienda?', () => {
  const INVITACION = `${RAIZ}/r1/invitaciones/i1`;
  const compartido = (id: string, mes: string) => ({
    id,
    mes,
    valor_centavos: 95_000_000,
    fecha: `${mes}-05`,
    medio: 'EFECTIVO' as const,
    desde_el_enlace: null,
  });
  const detalle = (huella: string, canon = 95_000_000): InvitacionDetalle => ({
    ...invitacionEa2({ estado: 'TOMADA', tomada_en: '2026-10-02T10:00:00.000Z' }),
    propuesta: {
      arrendador_nombre: 'Elvira Mendoza',
      condiciones: {
        lugar: 'Apto 301',
        direccion: 'Calle 45 # 12-30',
        ciudad: 'Bogotá',
        inquilino_nombre: 'Camila Torres',
        inquilino_telefono: '3205550144',
        inquilino_cedula: null,
        canon_centavos: canon,
        dia_pago: 5,
        fecha_inicio: '2026-08-01',
        fecha_fin: '2027-07-31',
        acuerdo: 'DE_PALABRA',
        cuentas_desde: '2026-08-01',
        saldo_anterior_centavos: 0,
        deposito_centavos: 0,
      },
      pagos_aceptados: [compartido('x2', '2026-09')],
      pagos_no_aceptados: [compartido('x1', '2026-08')],
      meses: [
        { mes: '2026-08', estado: 'SIN_PAGAR', arriendo_centavos: canon, pagado_centavos: 0 },
        { mes: '2026-09', estado: 'PAGADO', arriendo_centavos: canon, pagado_centavos: canon },
      ],
      sin_pagar_centavos: canon,
      huella,
    },
  });
  beforeEach(() =>
    servidor
      .cuando(`GET ${RAIZ}/r1`, miArriendoEa2({ invitacion: invitacionEa2({ estado: 'TOMADA' }) }))
      .cuando(`GET ${INVITACION}`, detalle('h1')),
  );
  const entiendo = (raiz: ReactTestRenderer) =>
    act(async () =>
      raiz.root
        .findAll((n) => n.props.testID === 'casilla-entiendo' && n.props.onCambiar)[0]
        .props.onCambiar(true),
    );

  it('muestra quién es, qué propone, qué pagos no marcó y cómo queda; acepta con la huella que vio', async () => {
    servidor.cuando(`POST ${INVITACION}/respuesta`, {
      ...detalle('h1'),
      estado: 'ACEPTADA',
      propuesta: null,
    });
    let raiz = await abrir(suya());
    await tocar(raiz, 'invitacion-tomada');
    raiz = await abrir(suya('/quien-arrienda'));
    const texto = textos(raiz);
    for (const t of [
      '¿Elvira Mendoza es quien te arrienda?',
      '$950.000, el día 5',
      'Va hasta | 31 de julio de 2027',
      'No marcó el pago de agosto',
      'Tu anotación se conserva',
      'Saldrían sin pagar $950.000',
      'No es',
    ]) {
      expect(texto).toContain(t);
    }
    expect(nodo(raiz, 'boton-decision', 'onPress').props.deshabilitado).toBe(true);
    await entiendo(raiz);
    await dosToques(raiz, 'boton-decision');
    expect(cuerpos(`POST ${INVITACION}/respuesta`)).toEqual([
      { respuesta: 'ES_QUIEN_ME_ARRIENDA', huella: 'h1' },
    ]);
    await tocar(raiz, 'entrar-al-contrato');
    expect(navegacion.dismissTo).toHaveBeenCalledWith('/mi-panel');
  });

  it('si la propuesta cambió, la muestra otra vez y suelta la casilla', async () => {
    servidor.cuando(`POST ${INVITACION}/respuesta`, () => {
      servidor.cuando(`GET ${INVITACION}`, detalle('h2', 98_000_000));
      return fallo('PROPUESTA_CAMBIO');
    });
    const raiz = await abrir(suya('/quien-arrienda'));
    await entiendo(raiz);
    await tocar(raiz, 'boton-decision');
    await espera();
    expect(textos(raiz)).toContain('Cambió lo que te propone');
    expect(textos(raiz)).toContain('$980.000, el día 5');
    expect(nodo(raiz, 'boton-decision', 'onPress').props.deshabilitado).toBe(true);
    servidor.cuando(`POST ${INVITACION}/respuesta`, {
      ...detalle('h2'),
      estado: 'NO_ES',
      propuesta: null,
    });
    await tocar(raiz, 'no-es');
    expect(cuerpos(`POST ${INVITACION}/respuesta`).at(-1)).toEqual({
      respuesta: 'NO_ES',
      huella: 'h2',
    });
  });
});

describe('¿es quien te arrienda?, segunda vuelta (B10)', () => {
  const INVITACION = `${RAIZ}/r1/invitaciones/i1`;
  const mes = (clave: string) => ({
    mes: clave,
    estado: 'SIN_PAGAR' as const,
    arriendo_centavos: 95_000_000,
    pagado_centavos: 0,
  });
  const detalle = (
    propuesta: Partial<NonNullable<InvitacionDetalle['propuesta']>> = {},
  ): InvitacionDetalle => ({
    ...invitacionEa2({ estado: 'TOMADA' }),
    propuesta: {
      arrendador_nombre: 'Elvira Mendoza',
      condiciones: {
        lugar: 'Apto 301',
        direccion: 'Calle 45 # 12-30',
        ciudad: 'Bogotá',
        inquilino_nombre: 'Camila Torres',
        inquilino_telefono: '3205550144',
        inquilino_cedula: null,
        canon_centavos: 95_000_000,
        dia_pago: 5,
        fecha_inicio: '2025-08-01',
        fecha_fin: '2027-07-31',
        acuerdo: 'DE_PALABRA',
        cuentas_desde: '2025-08-01',
        saldo_anterior_centavos: 0,
        deposito_centavos: 0,
      },
      pagos_aceptados: [],
      pagos_no_aceptados: [],
      meses: [mes('2026-09')],
      sin_pagar_centavos: 0,
      huella: 'h1',
      ...propuesta,
    },
  });
  const aceptar = async (raiz: ReactTestRenderer) => {
    await act(async () =>
      raiz.root
        .findAll((n) => n.props.testID === 'casilla-entiendo' && n.props.onCambiar)[0]
        .props.onCambiar(true),
    );
    await tocar(raiz, 'boton-decision');
    await espera();
  };
  beforeEach(() =>
    servidor
      .cuando(`GET ${RAIZ}/r1`, miArriendoEa2({ invitacion: invitacionEa2({ estado: 'TOMADA' }) }))
      .cuando(`GET ${INVITACION}`, detalle()),
  );

  it('si la propuesta ya no vale, lo dice y no deja responderla otra vez', async () => {
    const raiz = await abrir(suya('/quien-arrienda'));
    servidor
      .cuando(`POST ${INVITACION}/respuesta`, fallo('PROPUESTA_YA_NO_VALE'))
      .cuando(`GET ${INVITACION}`, fallo('PROPUESTA_YA_NO_VALE'));
    await aceptar(raiz);
    expect(textos(raiz)).toContain('Lo que te propusieron ya no se puede hacer');
    expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();
  });

  it('sin pagos aceptados no dice que tienen recibo', async () => {
    servidor.cuando(`POST ${INVITACION}/respuesta`, { ...detalle(), estado: 'ACEPTADA' });
    const raiz = await abrir(suya('/quien-arrienda'));
    await aceptar(raiz);
    expect(textos(raiz)).toContain('Ya tienes tu contrato');
    expect(textos(raiz)).not.toContain('ya tienen recibo');
  });

  it('el mismo mes de dos años no se confunde', async () => {
    const compartido = (id: string, m: string) => ({
      id,
      mes: m,
      valor_centavos: 95_000_000,
      fecha: `${m}-05`,
      medio: 'EFECTIVO' as const,
      desde_el_enlace: null,
    });
    servidor.cuando(
      `GET ${INVITACION}`,
      detalle({ pagos_no_aceptados: [compartido('a', '2025-09'), compartido('b', '2026-09')] }),
    );
    const raiz = await abrir(suya('/quien-arrienda'));
    expect(textos(raiz)).toContain('septiembre de 2025 y septiembre de 2026');
  });
});

it('el mes que toca: antes, el día, después y ya anotado; el 31 en un mes corto es el último', () => {
  const mes = (estado: 'ANOTADO' | 'SIN_ANOTAR') => ({
    mes: '2026-10',
    estado,
    anotado_centavos: 0,
  });
  expect(mesQueToca(mes('SIN_ANOTAR'), 5, '2026-10-04').explicacion).toBe(
    'Falta 1 día, hasta el 5 de octubre',
  );
  expect(mesQueToca(mes('SIN_ANOTAR'), 5, '2026-10-05').explicacion).toBe('Es hoy');
  const pasado = mesQueToca(mes('SIN_ANOTAR'), 5, '2026-10-20');
  expect(pasado.frase).toBe('Octubre, sin anotar');
  expect(`${pasado.frase} ${pasado.explicacion}`).not.toMatch(PROHIBIDO);
  expect(mesQueToca(mes('ANOTADO'), 5, '2026-10-20').frase).toBe('Ya anotaste octubre');
  expect(diaDePago('2026-02', 31)).toBe('2026-02-28');
  expect(diaDePago('2028-02', 30)).toBe('2028-02-29');
});
