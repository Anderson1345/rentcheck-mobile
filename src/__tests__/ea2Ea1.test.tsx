// EA2 B1: lo que la app pidió en EA1 y el servidor ya da.
import { act } from 'react-test-renderer';
import { Share } from 'react-native';

import HistoriaDelLugar from '../../app/(arrendador)/inmueble/[id]/unidad/[unidadId]/historia';
import Decidir from '../../app/(arrendador)/contrato/[id]/decidir';
import HistoriaArrendador from '../../app/(arrendador)/contrato/[id]/historia';
import Ingresos from '../../app/(arrendador)/ingresos';
import PazCompleto from '../../app/(arrendador)/contrato/[id]/paz-completo';
import ReciboArrendador from '../../app/(arrendador)/pago/[id]/recibo';
import MiPanel from '../../app/(inquilino)/(pestanas)/mi-panel';
import PagosAnotados from '../../app/(inquilino)/mi-contrato/[id]/pagos-anotados';
import ReciboInquilino from '../../app/(inquilino)/mi-contrato/[id]/recibo';
import { destinoDeAlerta } from '../alertas/destino';
import type { ContratoPorDecidir } from '../api/decidir';
import type { PanelArrendador } from '../api/panel';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { contratoListaEjemplo } from '../pruebas/datosContratos';
import { fallo } from '../pruebas/datosEa2';
import { inmuebleEjemplo, unidadEjemplo } from '../pruebas/datosInmuebles';
import { pagoEjemplo } from '../pruebas/datosPagos';
import { contratoDeServicios } from '../pruebas/datosServicios';
import { navegacion } from '../pruebas/navegacion';
import { pulsar } from '../pruebas/pantallas';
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
jest.mock('../componentes/v6/vibrar', () => ({ vibrarExito: jest.fn(), vibrarAdvertencia: jest.fn() }));
jest.mock('../componentes/v6/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
const mockCompartir = jest.fn();
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: (...a: unknown[]) => mockCompartir(...a),
}));
jest.setTimeout(30_000);

const { abrir, tocar, textos, cerrar, nodo } = caminos({
  '/historia-lugar': ['arrendador', HistoriaDelLugar],
  '/contrato/[id]/historia': ['arrendador', HistoriaArrendador],
  '/contrato/[id]/decidir': ['arrendador', Decidir],
  '/contrato/[id]/paz-completo': ['arrendador', PazCompleto],
  '/ingresos': ['arrendador', Ingresos],
  '/pago/[id]/recibo': ['arrendador', ReciboArrendador],
  '/mi-panel': ['inquilino', MiPanel],
  '/mi-contrato/[id]/recibo': ['inquilino', ReciboInquilino],
  '/mi-contrato/[id]/pagos-anotados': ['inquilino', PagosAnotados],
});

beforeEach(() => {
  fijarReloj();
  mockCompartir.mockReset();
  servidor.reiniciar();
  navegacion.reiniciar({});
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
  servidor
    .cuando('GET /contratos/c1', contratoDeServicios.arrendador)
    .cuando('GET /inquilino/contratos/c1', contratoDeServicios.inquilino);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

describe('varios pagos anotados', () => {
  const anotado = (id: string, mes: string) =>
    pagoEjemplo(id, {
      estado: 'APROBADO',
      situacion: 'CONFIRMADO',
      quien_anoto: 'ARRENDADOR',
      periodo: `2026-${mes}-01T00:00:00.000Z`,
    });
  const PAGOS = [anotado('p1', '08'), anotado('p2', '09'), anotado('p3', '10')];
  const VARIOS = 'POST /inquilino/contratos/c1/pagos/responder-varios';
  const pendientes = (ids: string[]) => ({
    ...(RUTAS_DE_EJEMPLO['GET /inquilino/contratos'] as object[])[0],
    pendientes: {
      pagos_anotados_sin_responder: {
        cantidad: ids.length,
        elementos: ids.map((pago_id) => ({
          pago_id,
          concepto: 'CANON',
          mes: '2026-08',
          monto_centavos: 100_000_000,
          medio: 'EFECTIVO',
          fecha_reportada: '2026-08-03T00:00:00.000Z',
        })),
      },
      desacuerdos_abiertos: { cantidad: 0, elementos: [] },
      partes_por_dar: { cantidad: 0, elementos: [] },
    },
  });
  beforeEach(() => servidor.cuando('GET /pagos/mios?contratoId=c1', PAGOS));

  it('en Inicio son una sola cosa y llevan a su lista', async () => {
    servidor.cuando('GET /inquilino/contratos', [pendientes(['p1', 'p2', 'p3'])]);
    const raiz = await abrir('/mi-panel');
    expect(textos(raiz)).toContain('anotó 3 pagos tuyos');
    await pulsar(raiz, 'Mirarlos');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/mi-contrato/[id]/pagos-anotados',
      params: { id: 'c1' },
    });
  });

  it('se quita uno, se confirman los demás con un solo envío y se dice el que no se pudo', async () => {
    servidor.cuando(VARIOS, [
      { pago_id: 'p1', confirmado: true, codigo: null },
      { pago_id: 'p3', confirmado: false, codigo: 'PAGO_YA_RESPONDIDO' },
    ]);
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/pagos-anotados', params: { id: 'c1' } });
    expect(textos(raiz)).toContain('Están bien todos');
    await tocar(raiz, 'pago-p2');
    expect(textos(raiz)).toContain('Están bien esos 2');
    await act(async () => {
      const boton = nodo(raiz, 'estan-bien', 'onPress');
      boton.props.onPress();
      boton.props.onPress();
    });
    expect(servidor.hechas(VARIOS).map((l) => l.cuerpo)).toEqual([
      { pago_ids: ['p1', 'p3'], respuesta: 'CONFIRMO' },
    ]);
    expect(textos(raiz)).toContain('1 pago quedó confirmado');
    expect(textos(raiz)).toContain('Octubre, $1.000.000: Este pago ya se respondió.');
  });

  it('«No fue así» va de a uno, a ese pago; sin ninguno marcado no se envía', async () => {
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/pagos-anotados', params: { id: 'c1' } });
    await tocar(raiz, 'no-fue-asi-p2');
    expect(navegacion.push).toHaveBeenCalledWith({
      pathname: '/enviado/[id]',
      params: { id: 'p2', contratoId: 'c1' },
    });
    for (const id of ['p1', 'p2', 'p3']) await tocar(raiz, `pago-${id}`);
    expect(raiz.root.findAll((n) => n.props.testID === 'estan-bien' && n.props.disabled === true)).not.toHaveLength(0);
  });
});

describe('el recibo de un pago anulado se descarga por su ruta', () => {
  const anulado = pagoEjemplo('p1', { estado: 'ANULADO', situacion: 'ANULADO', anulado_en: '2026-10-02T15:00:00.000Z' });
  it('quien arrienda', async () => {
    servidor.cuando('GET /pagos/p1', anulado).cuando('GET /pagos/p1/recibo/anulado/pdf', 'pdf');
    const raiz = await abrir({ pathname: '/pago/[id]/recibo', params: { id: 'p1' } });
    await tocar(raiz, 'descargar-pdf');
    expect(servidor.hechas('GET /pagos/p1/recibo/anulado/pdf')).toHaveLength(1);
    expect(mockCompartir).toHaveBeenCalledTimes(1);
  });
  it('quien vive ahí', async () => {
    const ruta = '/inquilino/contratos/c1/pagos/p1/recibo';
    servidor
      .cuando('GET /pagos/mios?contratoId=c1', [anulado])
      .cuando(`GET ${ruta}`, fallo('PAGO_NO_APROBADO'))
      .cuando(`GET ${ruta}/anulado/pdf`, 'pdf');
    const raiz = await abrir({ pathname: '/mi-contrato/[id]/recibo', params: { id: 'c1', pagoId: 'p1' } });
    expect(textos(raiz)).toContain('Este recibo ya no vale');
    await tocar(raiz, 'descargar-pdf');
    expect(servidor.hechas(`GET ${ruta}/anulado/pdf`)).toHaveLength(1);
  });
});

describe('un enlace repetido', () => {
  const PAGO = pagoEjemplo('p1', { estado: 'APROBADO', situacion: 'CONFIRMADO' });
  const enlace = (id: string, url: string | null) => ({
    id,
    proposito: 'VER_RECIBO',
    estado: 'VIGENTE',
    contrato: { id: 'c1', unidad_nombre: 'Apto 302', inquilino_nombre: 'Camilo Pardo' },
    pago: { id: 'p1', monto_centavos: 1, periodo: PAGO.periodo, concepto: 'CANON' },
    creado_en: '2026-10-02T15:00:00.000Z',
    vence_en: '2026-10-09T15:00:00.000Z',
    anulado_en: null,
    respondido_en: null,
    respuesta: null,
    url,
  });
  it('sin respuesta se reintenta con la misma clave; si llega sin dirección se anula y se crea otro', async () => {
    const compartir = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    const { ErrorTimeout } = jest.requireActual('../api/cliente');
    let intento = 0;
    servidor
      .cuando('GET /pagos/p1', PAGO)
      .cuando('GET /pagos/p1/recibo', {
        etiqueta: 'RC-000001',
        emitido_en: '2026-10-02T15:00:00.000Z',
        hash_sha256: 'a'.repeat(64),
        url_firmada: null,
        url_verificacion: 'https://ejemplo.test/v',
      })
      .cuando('POST /enlaces/e1/anular', enlace('e1', null))
      .cuando('POST /pagos/p1/enlaces', () => {
        intento += 1;
        if (intento === 1) return new ErrorTimeout();
        return intento === 2 ? enlace('e1', null) : enlace('e2', 'https://ejemplo.test/e/xyz');
      });
    const raiz = await abrir({ pathname: '/pago/[id]/recibo', params: { id: 'p1' } });
    await tocar(raiz, 'enviar-por-enlace');
    await tocar(raiz, 'enlace-VER_RECIBO');
    await tocar(raiz, 'enlace-VER_RECIBO');
    const claves = () => servidor.hechas('POST /pagos/p1/enlaces').map((l) => l.encabezados?.['Idempotency-Key']);
    expect(claves()[0]).toBeTruthy();
    expect(claves()[1]).toBe(claves()[0]);
    expect(textos(raiz)).toContain('Ya habías creado este enlace');
    expect(compartir).not.toHaveBeenCalled();
    await tocar(raiz, 'anular-y-crear');
    expect(servidor.hechas('POST /enlaces/e1/anular')).toHaveLength(1);
    expect(claves()[2]).not.toBe(claves()[0]);
    expect(compartir.mock.calls[0][0]).toMatchObject({ message: expect.stringContaining('https://ejemplo.test/e/xyz') });
  });

  it('«Anular y crear otro» sin respuesta se repite con la misma clave: no quedan dos', async () => {
    const { ErrorTimeout } = jest.requireActual('../api/cliente');
    jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction', activityType: undefined });
    let intento = 0;
    servidor
      .cuando('GET /pagos/p1', PAGO)
      .cuando('GET /pagos/p1/recibo', {
        etiqueta: 'RC-000001',
        emitido_en: '2026-10-02T15:00:00.000Z',
        hash_sha256: 'a'.repeat(64),
        url_firmada: null,
        url_verificacion: 'https://ejemplo.test/v',
      })
      .cuando('POST /enlaces/e1/anular', enlace('e1', null))
      .cuando('POST /pagos/p1/enlaces', () => {
        intento += 1;
        if (intento === 1) return enlace('e1', null);
        return intento === 2 ? new ErrorTimeout() : enlace('e2', null);
      });
    const raiz = await abrir({ pathname: '/pago/[id]/recibo', params: { id: 'p1' } });
    await tocar(raiz, 'enviar-por-enlace');
    await tocar(raiz, 'enlace-VER_RECIBO');
    await tocar(raiz, 'anular-y-crear');
    await tocar(raiz, 'anular-y-crear');
    const claves = servidor
      .hechas('POST /pagos/p1/enlaces')
      .map((l) => l.encabezados?.['Idempotency-Key']);
    expect(claves).toHaveLength(3);
    expect(claves[1]).not.toBe(claves[0]);
    expect(claves[2]).toBe(claves[1]);
  });
});

it('el aviso de una parte abre esa parte; sin el recibo, la lista', () => {
  const recurso = { tipo: 'CONTRATO' as const, id: 'c1', contrato_id: 'c1' };
  expect(destinoDeAlerta(recurso, 'inquilino', 'PARTE_ENVIADA', 'f1')).toEqual({
    pathname: '/mi-contrato/[id]/parte',
    params: { id: 'c1', facturaId: 'f1' },
  });
  expect(destinoDeAlerta(recurso, 'arrendador', 'PARTE_DICHA', 'f1')).toEqual({
    pathname: '/recibo-compartido/[id]/parte',
    params: { id: 'f1', contratoId: 'c1' },
  });
  expect(destinoDeAlerta(recurso, 'arrendador', 'PARTE_DICHA', null)).toEqual({ pathname: '/pagos-arrendador' });
});

describe('la historia del lugar', () => {
  const RUTA = 'GET /inmuebles/i1/unidades/u1/historia?limite=20';
  const entrada = (id: string, contrato_id: string | null, tipo: string, texto: string) => ({
    id,
    contrato_id,
    tipo,
    texto,
    grupo: 'CONTRATO',
    reconstruido: false,
    dia: '2026-09-01',
    ocurrido_en: '2026-09-01T15:00:00.000Z',
    actor: 'ARRENDADOR',
    medio: 'APP',
    pago_id: null,
    solicitud_id: null,
    antes: null,
    despues: null,
    agrupados: null,
  });
  beforeEach(() =>
    servidor
      .cuando('GET /inmuebles/i1', inmuebleEjemplo({ unidades: [unidadEjemplo({ id: 'u1', nombre: 'Apto 202' })] }))
      .cuando('GET /contratos', [
        contratoListaEjemplo({ id: 'c1', unidad_id: 'u1' }),
        contratoListaEjemplo({
          id: 'c0',
          unidad_id: 'u1',
          estado: 'VENCIDO',
          inquilino: { id: 'q0', nombre: 'Zoe Paz' },
        }),
      ]),
  );

  it('junta todos los arriendos, cada entrada lleva a su contrato y al final están los de antes', async () => {
    servidor.cuando(RUTA, {
      items: [
        entrada('h1', 'c0', 'CONTRATO_TERMINADO', 'Terminó el arriendo'),
        entrada('h2', null, 'CONTRATO_CREADO', 'Algo de la ficha'),
      ],
      siguiente_cursor: null,
    });
    const raiz = await abrir({ pathname: '/historia-lugar', params: { id: 'i1', unidadId: 'u1' } });
    expect(textos(raiz)).toContain('Con Zoe. Tú');
    await tocar(raiz, 'entrada-h1');
    expect(navegacion.push).toHaveBeenLastCalledWith({ pathname: '/contrato/[id]', params: { id: 'c0' } });
    expect(nodo(raiz, 'entrada-h2', 'onPress')).toBeUndefined();
    await tocar(raiz, 'contratos-anteriores');
    expect(textos(raiz)).toContain('Zoe Paz');
  });

  it('desde la historia de un arriendo se llega a los anteriores, solo si hubo', async () => {
    servidor.cuando('GET /contratos/c1/historia?limite=20', { items: [], siguiente_cursor: null });
    let raiz = await abrir({ pathname: '/contrato/[id]/historia', params: { id: 'c1' } });
    await tocar(raiz, 'arriendos-anteriores');
    expect(navegacion.push).toHaveBeenLastCalledWith({
      pathname: '/inmueble/[id]/unidad/[unidadId]/historia',
      params: { id: 'i1', unidadId: 'u1' },
    });
    servidor.cuando('GET /contratos', [contratoListaEjemplo({ id: 'c1', unidad_id: 'u1' })]);
    raiz = await abrir({ pathname: '/contrato/[id]/historia', params: { id: 'c1' } });
    expect(nodo(raiz, 'arriendos-anteriores', 'onPress')).toBeUndefined();
  });
});

it('los 12 meses se comparan con lo que dice el servidor; sin con qué, no se compara', async () => {
  const base = RUTAS_DE_EJEMPLO['GET /arrendadores/panel'] as PanelArrendador;
  const meses = Array.from({ length: 12 }, (_, i) => ({
    mes: new Date(Date.UTC(2025, 10 + i, 1)).toISOString().slice(0, 7),
    actual_centavos: 100_000_000,
    anterior_centavos: 0,
    por_inmueble: [],
  }));
  const conMeses = (comparacion: PanelArrendador['comparacion_12_meses']) => ({
    ...base,
    ultimos_12_meses: meses,
    comparacion_12_meses: comparacion,
  });
  servidor.cuando(
    'GET /arrendadores/panel',
    conMeses({ desde: '2025-11', hasta: '2026-09', meses: 11, actual_centavos: 1_100_000_000, anterior_centavos: 1_000_000_000 }),
  );
  let raiz = await abrir('/ingresos');
  await tocar(raiz, 'rango-12');
  expect(raiz.root.findAll((n) => n.props.testID === 'comparacion').length).toBeGreaterThan(0);
  expect(textos(raiz)).toContain('$1.000.000 más');
  servidor.cuando('GET /arrendadores/panel', conMeses(null));
  raiz = await abrir('/ingresos');
  await tocar(raiz, 'rango-12');
  expect(textos(raiz)).not.toMatch(/ más(?= que| \|)/);
});

it('por decidir: los últimos meses como ventanas, cada una con su palabra', async () => {
  const datos: ContratoPorDecidir = {
    contrato_id: 'c1',
    foto_url: null,
    unidad: 'Apto 202',
    inmueble: 'Calle 45',
    inquilino_nombre: 'Julián Herrera',
    tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
    fecha_fin: '2027-08-14',
    fecha_limite: null,
    limite_vencido: false,
    nota: 'Depende de lo pactado.',
    base_legal: [],
    pagos: { a_tiempo: 1, tarde: 0, debe: 0, por_confirmar: 0, en_acuerdo: 1, deuda_centavos: 0 },
    ultimos_12_meses: [
      { mes: '2026-08', como: 'A_TIEMPO' },
      { mes: '2026-09', como: 'EN_ACUERDO' },
      { mes: '2026-10', como: 'DEL_FUTURO' as never },
    ],
    aumento: null,
    sin_aumento_por: null,
    arreglos_abiertos: 0,
    desacuerdos_abiertos: 0,
  };
  servidor.cuando('GET /contratos/por-decidir', [datos]);
  const raiz = await abrir({ pathname: '/contrato/[id]/decidir', params: { id: 'c1' } });
  const etiquetas = raiz.root
    .findAll((n) => typeof n.type === 'string' && /de 2026: /.test(n.props.accessibilityLabel ?? ''))
    .map((n) => n.props.accessibilityLabel);
  expect(etiquetas).toEqual([
    'Agosto de 2026: pagó a tiempo',
    'Septiembre de 2026: se paga en un acuerdo',
    'Octubre de 2026: por verificar',
  ]);
  expect(raiz.root.findAll((n) => n.props.testID === 'ventana-debe')).toHaveLength(0);
});

it('el paz y salvo propone los juegos de llaves de la devolución', async () => {
  servidor.cuando('GET /contratos/c1/paz-y-salvo/vista-previa', {
    procede: true,
    motivo: null,
    mensaje: null,
    grupos: { con_respaldo: [], dice_arrendador: null, sin_comprobar: [] },
    juegos_de_llaves_propuestos: 3,
  });
  const raiz = await abrir({ pathname: '/contrato/[id]/paz-completo', params: { id: 'c1' } });
  expect(textos(raiz)).not.toContain('Juegos de llaves');
  await act(async () =>
    raiz.root.findAll((n) => n.props.testID === 'llaves-si' && n.props.onPress)[0].props.onPress(),
  );
  expect(textos(raiz)).toContain('Los que dice la devolución');
  expect(raiz.root.findAll((n) => n.props.accessibilityLabel === 'Juegos de llaves: 3 juegos').length).toBeGreaterThan(0);
});
