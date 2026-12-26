// EA2 B6: todo en un PDF, cartas guardadas, avisos de cobro y anular un paz y salvo.
import { Linking } from 'react-native';
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Cobrar from '../../app/(arrendador)/cobrar';
import AnularPazArrendador from '../../app/(arrendador)/contrato/[id]/anular-paz';
import CartaArrendador from '../../app/(arrendador)/contrato/[id]/carta';
import CartasArrendador from '../../app/(arrendador)/contrato/[id]/cartas';
import ExpedienteArrendador from '../../app/(arrendador)/contrato/[id]/expediente';
import GuardarArrendador from '../../app/(arrendador)/contrato/[id]/guardar-carta';
import HojaEmpresa from '../../app/(arrendador)/contrato/[id]/hoja-empresa';
import Papeles from '../../app/(arrendador)/contrato/[id]/papeles';
import PazArrendador from '../../app/(arrendador)/contrato/[id]/paz-y-salvo';
import AnularPazInquilino from '../../app/(inquilino)/mi-contrato/[id]/anular-paz';
import CartaInquilino from '../../app/(inquilino)/mi-contrato/[id]/carta';
import ExpedienteInquilino from '../../app/(inquilino)/mi-contrato/[id]/expediente';
import PazInquilino from '../../app/(inquilino)/mi-contrato/[id]/paz-y-salvo';
import type { Soporte } from '../api/papeles';
import type { PazYSalvo } from '../api/recibos';
import { reiniciarRegistroEnMemoria } from '../cobro/registro';
import { destinoDeError } from '../pagos/errorConDestino';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { cuentaEa2, fallo } from '../pruebas/datosEa2';
import { morosoEjemplo, panelEjemplo } from '../pruebas/datosPanel';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { escribirEn, pulsar } from '../pruebas/pantallas';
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
const mockGuardado = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockGuardado.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockGuardado.set(k, v),
  deleteItemAsync: async (k: string) => void mockGuardado.delete(k),
}));
const mockCompartir = jest.fn();
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...a: unknown[]) => mockCompartir(...a),
}));
jest.mock('../utilidades/foto', () => ({
  ...jest.requireActual('../utilidades/foto'),
  elegirFoto: async () => ({ tipo: 'elegida', archivo: { uri: 'file:///original.jpg' } }),
}));
jest.mock('../utilidades/comprobante', () => ({
  ...jest.requireActual('../utilidades/comprobante'),
  prepararFoto: async () => ({
    uri: 'file:///carta.jpg',
    name: 'foto.jpg',
    type: 'image/jpeg',
    nombreVisible: 'Foto',
  }),
}));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, nodo, espera } = caminos({
  '/cobrar': ['arrendador', Cobrar],
  '/contrato/[id]/papeles': ['arrendador', Papeles],
  '/contrato/[id]/expediente': ['arrendador', ExpedienteArrendador],
  '/contrato/[id]/cartas': ['arrendador', CartasArrendador],
  '/contrato/[id]/carta': ['arrendador', CartaArrendador],
  '/contrato/[id]/guardar-carta': ['arrendador', GuardarArrendador],
  '/contrato/[id]/hoja-empresa': ['arrendador', HojaEmpresa],
  '/contrato/[id]/paz-y-salvo': ['arrendador', PazArrendador],
  '/contrato/[id]/anular-paz': ['arrendador', AnularPazArrendador],
  '/mi-contrato/[id]/expediente': ['inquilino', ExpedienteInquilino],
  '/mi-contrato/[id]/carta': ['inquilino', CartaInquilino],
  '/mi-contrato/[id]/paz-y-salvo': ['inquilino', PazInquilino],
  '/mi-contrato/[id]/anular-paz': ['inquilino', AnularPazInquilino],
});

const suyo = (pantalla: string, params: Record<string, string> = {}) => ({
  pathname: `/contrato/[id]/${pantalla}`,
  params: { id: 'c1', ...params },
});
const mio = (pantalla: string, params: Record<string, string> = {}) => ({
  pathname: `/mi-contrato/[id]/${pantalla}`,
  params: { id: 'c1', ...params },
});
const cuerpos = (ruta: string) => servidor.hechas(ruta).map((l) => l.cuerpo);
const dosToques = (raiz: ReactTestRenderer, testID: string) =>
  act(async () => {
    const boton = nodo(raiz, testID, 'onPress');
    boton.props.onPress();
    boton.props.onPress();
  });
const cambiarSwitch = (raiz: ReactTestRenderer, testID: string, valor: boolean) =>
  act(async () =>
    raiz.root
      .findAll((n) => n.props.testID === testID && n.props.onCambiar)[0]
      .props.onCambiar(valor),
  );

const PREVIA = {
  secciones: [
    {
      seccion: 'CONTRATO',
      titulo: 'El contrato y sus cambios',
      cantidad: 2,
      fotos: 0,
      archivos: 2,
    },
    { seccion: 'PAGOS', titulo: 'Pagos y recibos', cantidad: 5, fotos: 3, archivos: 0 },
    { seccion: 'SOPORTES', titulo: 'Cartas guardadas', cantidad: 0, fotos: 0, archivos: 0 },
  ],
  paginas: 19,
  quedan_por_pedir: 5,
};
const PREVIAS = 'GET /contratos/c1/expediente/vista-previa';

beforeEach(() => {
  fijarReloj();
  reiniciarRegistroEnMemoria();
  mockGuardado.clear();
  mockCompartir.mockReset();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO))
    servidor.cuando(ruta, respuesta);
  servidor
    .cuando('GET /contratos/c1', {
      ...contratoDeServicios.arrendador,
      tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
    })
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino)
    .cuando('GET /contratos/c1/estado-cuenta', cuentaEa2())
    .cuando(PREVIAS, PREVIA)
    .cuando('GET /inquilino/contratos/c1/expediente/vista-previa', PREVIA);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

it('Papeles queda con cuatro puertas y el código', async () => {
  const raiz = await abrir(suyo('papeles'));
  expect(textos(raiz)).toContain(
    'Paz y salvo | Todo en un PDF | Hoja para la empresa | Cartas guardadas',
  );
  expect(textos(raiz)).toContain('Su código para entrar');
});

describe('todo en un PDF', () => {
  it('dice qué hay y cuántos quedan; se quita una sección y se baja lo escogido, una vez', async () => {
    const PDF = 'GET /contratos/c1/expediente/pdf?secciones=CONTRATO,SOPORTES';
    servidor
      .cuando(`${PREVIAS}?secciones=CONTRATO,SOPORTES`, { ...PREVIA, paginas: 9 })
      .cuando(PDF, 'x');
    const raiz = await abrir(suyo('expediente'));
    await espera();
    const texto = textos(raiz);
    expect(texto).toContain('Todo lo de Julián en un PDF');
    expect(texto).toContain('Unas 19 páginas');
    expect(texto).toContain('5 registros, 3 fotos');
    expect(texto).toContain('No hay nada guardado');
    expect(texto).toContain('Puedes pedir 5 más en esta hora');
    await cambiarSwitch(raiz, 'seccion-PAGOS', false);
    await espera();
    expect(textos(raiz)).toContain('Unas 9 páginas');
    await dosToques(raiz, 'crear-expediente');
    await espera();
    expect(servidor.hechas(PDF)).toHaveLength(1);
    expect(mockCompartir).toHaveBeenCalledTimes(1);
  });

  it('en ZIP dice que lleva los originales y comparte un zip', async () => {
    servidor.cuando('GET /inquilino/contratos/c1/expediente/zip', 'x');
    const raiz = await abrir(mio('expediente'));
    await espera();
    await tocar(raiz, 'respuesta-formato');
    await tocar(raiz, 'formato-zip');
    expect(textos(raiz)).toContain('2 registros, 2 archivos');
    await tocar(raiz, 'crear-expediente');
    await espera();
    expect(mockCompartir.mock.calls[0][1]).toMatchObject({ mimeType: 'application/zip' });
  });

  it('puede tardar: lo dice y se puede cancelar sin mostrar un error', async () => {
    let soltar: () => void = () => undefined;
    servidor.cuando(
      'GET /contratos/c1/expediente/pdf',
      () => new Promise((r) => (soltar = () => r('x'))),
    );
    const raiz = await abrir(suyo('expediente'));
    await espera();
    await tocar(raiz, 'crear-expediente');
    expect(textos(raiz)).toContain('Puede tardar hasta tres minutos');
    await tocar(raiz, 'cancelar-expediente');
    await act(async () => soltar());
    await espera();
    expect(mockCompartir).not.toHaveBeenCalled();
    expect(textos(raiz)).not.toContain('No pudimos');
    expect(nodo(raiz, 'cancelar-expediente', 'onPress')).toBeUndefined();
  });

  it('si se agota el tiempo no habla de «guardado» y avisa que pudo contar', async () => {
    const { ErrorTimeout } = jest.requireActual('../api/cliente');
    servidor.cuando('GET /contratos/c1/expediente/pdf', new ErrorTimeout());
    const raiz = await abrir(suyo('expediente'));
    await espera();
    await tocar(raiz, 'crear-expediente');
    await espera();
    expect(textos(raiz)).toContain('No alcanzó a bajar');
    expect(textos(raiz)).toContain('Puede contar como uno de los de esta hora');
    expect(textos(raiz)).not.toContain('quedó guardado');
  });

  it('sin más por pedir en esta hora, no se puede', async () => {
    servidor.cuando(PREVIAS, { ...PREVIA, quedan_por_pedir: 0 });
    const raiz = await abrir(suyo('expediente'));
    await espera();
    expect(textos(raiz)).toContain('Ya pediste los de esta hora');
    expect(nodo(raiz, 'crear-expediente', 'onPress').props.deshabilitado).toBe(true);
  });
});

describe('cartas guardadas', () => {
  const carta = (extra: Partial<Soporte> = {}): Soporte => ({
    id: 'k1',
    tipo: 'COMUNICACION',
    titulo: 'Carta de la administración',
    fecha_documento: '2026-09-14',
    subido_por: 'INQUILINO',
    creado_en: '2026-09-14T15:00:00.000Z',
    huella: 'abc',
    archivo_url: 'https://b.test/k1.jpg?token=T',
    archivo_tipo: 'IMAGEN',
    retirado_en: null,
    motivo_retiro: null,
    ...extra,
  });

  it('lista quién guardó cada una; solo quien la guardó la puede retirar, con motivo', async () => {
    const RETIRAR = 'POST /inquilino/contratos/c1/soportes/k1/retirar';
    servidor
      .cuando('GET /contratos/c1/soportes', { soportes: [carta()], maximo: 50 })
      .cuando('GET /inquilino/contratos/c1/soportes', { soportes: [carta()], maximo: 50 })
      .cuando(RETIRAR, carta({ retirado_en: '2026-10-02T15:00:00.000Z' }));
    let raiz = await abrir(suyo('cartas'));
    expect(textos(raiz)).toContain('Lo guardó Julián el 14 de septiembre de 2026');
    await tocar(raiz, 'carta-k1');
    raiz = await abrir(suyo('carta', { soporteId: 'k1' }));
    expect(nodo(raiz, 'retirar-carta', 'onPress')).toBeUndefined();
    raiz = await abrir(mio('carta', { soporteId: 'k1' }));
    await tocar(raiz, 'retirar-carta');
    expect(textos(raiz)).toContain('ya no podrá abrirlo');
    expect(nodo(raiz, 'boton-decision', 'onPress').props).toMatchObject({
      deshabilitado: true,
      variante: 'rojo',
    });
    await cambiarSwitch(raiz, 'casilla-entiendo', true);
    await tocar(raiz, 'boton-decision');
    expect(textos(raiz)).toContain('Cuenta por qué lo retiras.');
    await escribirEn(raiz, 'El motivo', 'Es de otro arriendo');
    await dosToques(raiz, 'boton-decision');
    expect(cuerpos(RETIRAR)).toEqual([{ motivo: 'Es de otro arriendo' }]);
  });

  it('desde la hoja se guarda la respuesta de la empresa, con la misma clave al repetir', async () => {
    const GUARDAR = 'POST /contratos/c1/soportes';
    let raiz = await abrir(suyo('hoja-empresa'));
    await tocar(raiz, 'guardar-respuesta');
    expect(navegacion.push).toHaveBeenCalledWith(
      suyo('guardar-carta', { tipo: 'RESPUESTA_EMPRESA' }),
    );
    servidor.cuando(GUARDAR, fallo('ERROR', undefined, 500));
    raiz = await abrir(suyo('guardar-carta', { tipo: 'RESPUESTA_EMPRESA' }));
    await pulsar(raiz, 'Guardar');
    expect(servidor.hechas(GUARDAR)).toHaveLength(0);
    await pulsar(raiz, 'Elegir foto');
    await espera();
    await escribirEn(raiz, '¿Cómo se llama?', 'Respuesta de energía');
    await act(async () =>
      raiz.root
        .findAll((n) => n.props.etiqueta === '¿Qué fecha dice?' && n.props.onCambio)[0]
        .props.onCambio('2026-10-01'),
    );
    await pulsar(raiz, 'Guardar');
    servidor.cuando(GUARDAR, carta());
    await pulsar(raiz, 'Guardar');
    const [a, b] = servidor.hechas(GUARDAR);
    expect(a.cuerpo).toEqual({
      tipo: 'RESPUESTA_EMPRESA',
      titulo: 'Respuesta de energía',
      fecha_documento: '2026-10-01',
    });
    expect(b.encabezados).toEqual(a.encabezados);
  });
});

describe('avisos de cobro', () => {
  const AVISOS = '/contratos/c1/avisos-cobro';
  const hoy = (medio: string, si: boolean) => ({
    medio,
    ultimo_en: si ? '2026-10-02T14:00:00.000Z' : null,
    hoy: si,
  });
  const abrirCobrar = () => abrir({ pathname: '/cobrar', params: { contratoId: 'c1' } });
  let url: jest.SpyInstance;
  beforeEach(() => {
    url = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    servidor
      .cuando(
        'GET /arrendadores/panel',
        panelEjemplo({ morosos: [morosoEjemplo({ contrato_id: 'c1' })] }),
      )
      .cuando('GET /contratos/c1/acuerdos', { se_puede_cubrir: [], acuerdos: [] })
      .cuando(`GET ${AVISOS}`, { ultimos: [hoy('WHATSAPP', false), hoy('LLAMADA', false)] });
  });
  afterEach(() => url.mockRestore());

  it('al abrir WhatsApp o la llamada queda anotado; si anotarlo falla, no se nota', async () => {
    servidor.cuando(`POST ${AVISOS}`, fallo('ERROR', undefined, 500));
    const raiz = await abrirCobrar();
    await espera();
    await pulsar(raiz, 'Mejor llamar');
    await pulsar(raiz, 'Enviar por WhatsApp');
    await espera();
    expect(url).toHaveBeenCalledTimes(2);
    expect(cuerpos(`POST ${AVISOS}`)).toEqual([{ medio: 'LLAMADA' }, { medio: 'WHATSAPP' }]);
    const texto = textos(raiz);
    expect(texto).toContain('Hoy ya abriste WhatsApp');
    expect(texto).not.toMatch(/No pudimos|[Ee]nviado/);
  });

  it('si ya se abrió hoy desde otro teléfono, lo dice y no se escribe dos veces', async () => {
    servidor.cuando(`GET ${AVISOS}`, { ultimos: [hoy('WHATSAPP', true), hoy('LLAMADA', true)] });
    const raiz = await abrirCobrar();
    await espera();
    expect(textos(raiz)).toContain('Hoy ya abriste WhatsApp para este contrato.');
    expect(textos(raiz)).toContain('Ya abriste la llamada hoy');
    await pulsar(raiz, 'Enviar por WhatsApp');
    expect(url).not.toHaveBeenCalled();
  });
});

describe('anular un paz y salvo', () => {
  const doc = (extra: Partial<PazYSalvo> = {}): PazYSalvo =>
    ({
      id: 'p1',
      etiqueta: 'PS-000045',
      fecha_corte: '2026-09-30',
      emitido_en: '2026-09-30T15:00:00.000Z',
      url_firmada: 'https://b.test/ps.pdf?token=T',
      hash_sha256: 'abc',
      codigo_verificacion: 'PS45',
      url_verificacion: 'https://b.test/v/PS45',
      anulado: false,
      alcance: 'CANONES',
      grupos: null,
      anulacion: null,
      ...extra,
    }) as PazYSalvo;
  const PEDIDA = {
    estado: 'PEDIDA',
    motivo: 'DATO_EQUIVOCADO',
    mensaje: 'Puse mal la fecha de las llaves.',
    pedida_en: '2026-10-01T15:00:00.000Z',
    cerrada_en: null,
  } as const;

  it('quien arrienda lo pide con motivo; mientras tanto solo lo puede retirar', async () => {
    const PEDIR = 'POST /contratos/c1/paz-y-salvo/p1/pedir-anulacion';
    servidor.cuando('GET /contratos/c1/paz-y-salvo', [doc()]).cuando(PEDIR, doc());
    let raiz = await abrir(suyo('paz-y-salvo'));
    await tocar(raiz, 'pedir-anular-p1');
    expect(navegacion.push).toHaveBeenLastCalledWith(suyo('anular-paz', { documentoId: 'p1' }));
    raiz = await abrir(suyo('anular-paz', { documentoId: 'p1' }));
    await tocar(raiz, 'motivo-OTRO');
    await tocar(raiz, 'pedir-anulacion');
    expect(textos(raiz)).toContain('Escribe la razón.');
    await escribirEn(raiz, 'Escribe la razón', 'Era de otro mes');
    await dosToques(raiz, 'pedir-anulacion');
    expect(cuerpos(PEDIR)).toEqual([{ motivo: 'OTRO', mensaje: 'Era de otro mes' }]);

    servidor
      .cuando('GET /contratos/c1/paz-y-salvo', [doc({ anulacion: PEDIDA })])
      .cuando('POST /contratos/c1/paz-y-salvo/p1/retirar-anulacion', doc());
    raiz = await abrir(suyo('paz-y-salvo'));
    expect(textos(raiz)).toContain('Falta que Julián responda');
    expect(textos(raiz)).toContain('Mientras tanto sigue vigente');
    await tocar(raiz, 'anulacion-p1-retirar');
    expect(servidor.hechas('POST /contratos/c1/paz-y-salvo/p1/retirar-anulacion')).toHaveLength(1);
  });

  it('quien vive ahí responde: los dos botones son iguales y aceptar pide la casilla', async () => {
    const RESPONDER = 'POST /inquilino/contratos/c1/paz-y-salvo/p1/responder-anulacion';
    servidor
      .cuando('GET /inquilino/contratos/c1/paz-y-salvo', [doc({ anulacion: PEDIDA })])
      .cuando(RESPONDER, doc());
    let raiz = await abrir(mio('paz-y-salvo'));
    await tocar(raiz, 'anulacion-p1-responder');
    raiz = await abrir(mio('anular-paz', { documentoId: 'p1' }));
    const texto = textos(raiz);
    expect(texto).toContain('Rodrigo quiere anular tu paz y salvo');
    expect(texto).toContain('«Puse mal la fecha de las llaves.»');
    expect(texto).toContain('Es tu prueba de que no debes');
    const no = nodo(raiz, 'no-acepto', 'onPress');
    const si = nodo(raiz, 'acepto-anular', 'onPress');
    expect([no.props.variante, si.props.variante]).toEqual(['secundario', 'secundario']);
    expect(no.props.deshabilitado).toBe(false);
    expect(si.props.deshabilitado).toBe(true);
    await dosToques(raiz, 'no-acepto');
    expect(cuerpos(RESPONDER)).toEqual([{ respuesta: 'NO_ACEPTO' }]);
  });

  it('si la acaban de pedir, no se dice que no hay nada con lo que estaba guardado', async () => {
    let soltar: (v: unknown) => void = () => undefined;
    const LISTA = 'GET /inquilino/contratos/c1/paz-y-salvo';
    servidor.cuando(LISTA, [doc()]);
    const raiz = await abrir(mio('anular-paz', { documentoId: 'p1' }));
    expect(textos(raiz)).toContain('Ya no hay nada por responder');
    // Se vuelve a pedir al volver a mirarla: mientras llega, no se afirma nada.
    servidor.cuando(LISTA, () => new Promise((r) => (soltar = r)));
    await tocar(raiz, 'mirar-otra-vez');
    expect(textos(raiz)).not.toContain('Ya no hay nada por responder');
    await act(async () => soltar([doc({ anulacion: PEDIDA })]));
    await espera();
    expect(textos(raiz)).toContain('Rodrigo quiere anular tu paz y salvo');
  });

  it('desde un error que un paz y salvo impide se llega a pedirlo', () => {
    for (const codigo of ['SALDO_CUBIERTO_POR_PAZ_Y_SALVO', 'FACTURA_CUBIERTA_POR_PAZ_Y_SALVO']) {
      expect(destinoDeError(fallo(codigo), 'arrendador', 'c1')).toEqual({
        titulo: 'Pedir que se anule el paz y salvo',
        ruta: suyo('paz-y-salvo'),
      });
    }
    expect(destinoDeError(fallo('FACTURA_CUBIERTA_POR_PAZ_Y_SALVO'), 'arrendador', '')).toBeNull();
  });
});
