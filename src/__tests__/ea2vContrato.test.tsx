// EA2-V, el contrato: lo que falló contra el servidor de verdad.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import Cambiar from '../../app/(arrendador)/contrato/[id]/cambiar';
import Corregir from '../../app/(arrendador)/contrato/[id]/corregir';
import Contrato from '../../app/(arrendador)/contrato/[id]/index';
import MiContrato from '../../app/(inquilino)/mi-contrato/[id]/index';
import Terminacion from '../../app/(arrendador)/contrato/[id]/terminacion';
import Irme from '../../app/(inquilino)/mi-contrato/[id]/irme';
import { ErrorApi, ErrorSinConexion } from '../api/cliente';
import { vaHasta } from '../contratos/presentacion';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { cambiar, escribirEn, pulsar } from '../pruebas/pantallas';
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

const { abrir, textos, cerrar, tocar, nodo, espera } = caminos({
  '/contrato/[id]': ['arrendador', Contrato],
  '/contrato/[id]/cambiar': ['arrendador', Cambiar],
  '/contrato/[id]/corregir': ['arrendador', Corregir],
  '/contrato/[id]/terminacion': ['arrendador', Terminacion],
  '/mi-contrato/[id]': ['inquilino', MiContrato],
  '/mi-contrato/[id]/irme': ['inquilino', Irme],
});

const terminacion = {
  estado: 'CONFIRMADA' as const,
  solicitada_por: 'INQUILINO' as const,
  solicitada_en: '2026-10-01T15:00:00.000Z',
  motivo: 'Me voy a otra ciudad',
  fecha_efectiva: '2026-11-15T00:00:00.000Z',
  confirmada_por: 'ARRENDADOR' as const,
  confirmada_en: '2026-10-02T15:00:00.000Z',
};

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
  for (const ruta of ['GET /contratos/c1', 'GET /inquilino/contratos/c1']) {
    servidor.cuando(ruta, {
      ...(RUTAS_DE_EJEMPLO[ruta] as object),
      fecha_fin: '2027-07-31T00:00:00.000Z',
      terminacion_anticipada: terminacion,
      fotos_entrega: [],
      documentos: [],
      aviso_no_renovacion: {
        estado: 'NINGUNO',
        dado_por: null,
        dado_en: null,
        motivo: null,
        puede_dar: true,
        puede_cancelar: false,
      },
    });
  }
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

it('solo una terminación aceptada cambia hasta cuándo va', () => {
  const c = { fecha_fin: '2027-07-31', terminacion_anticipada: { ...terminacion, estado: 'SOLICITADA' as const } };
  expect(vaHasta(c)).toBe('2027-07-31');
  expect(vaHasta({ ...c, terminacion_anticipada: terminacion })).toBe(terminacion.fecha_efectiva);
  expect(vaHasta({ fecha_fin: '2027-07-31' })).toBe('2027-07-31');
});

it.each(['/contrato/[id]', '/mi-contrato/[id]'])('%s dice el día que acordaron, no el del contrato', async (pathname) => {
  const dice = textos(await abrir({ pathname, params: { id: 'c1' } }));
  expect(dice).toContain('Hasta noviembre de 2026');
  expect(dice).not.toContain('Hasta julio de 2027');
});

it('el plazo termina ese día, y no se dice que se renueva solo', async () => {
  expect(textos(await abrir({ pathname: '/contrato/[id]/cambiar', params: { id: 'c1' } }))).toContain('15 de noviembre de 2026');
  const irme = textos(await abrir({ pathname: '/mi-contrato/[id]/irme', params: { id: 'c1' } }));
  expect(irme).toContain('Tu contrato va hasta el 15 de noviembre de 2026');
  expect(irme).not.toContain('se renueva solo');
});

describe('la solicitud de terminar cambió mientras la miraban', () => {
  const solicitada = { ...terminacion, estado: 'SOLICITADA' as const, confirmada_por: null, confirmada_en: null, puede_confirmar: true };
  async function aceptar(despues: object, codigo: string) {
    let suya: object = solicitada;
    const ruta = 'GET /contratos/c1';
    const base = RUTAS_DE_EJEMPLO[ruta] as object;
    servidor.cuando(ruta, () => ({ ...base, fotos_entrega: [], documentos: [], terminacion_anticipada: suya }));
    servidor.cuando('POST /contratos/c1/confirmar-terminacion-anticipada', () => {
      suya = despues;
      throw new ErrorApi({ status: 409, codigo, mensaje: 'x' });
    });
    const raiz = await abrir({ pathname: '/contrato/[id]/terminacion', params: { id: 'c1' } });
    const casilla = raiz.root.findAll((n) => n.props.testID === 'casilla-entiendo' && (n.props.onPress ?? n.props.onValueChange))[0];
    await act(async () => (casilla.props.onPress ?? casilla.props.onValueChange)(true));
    await tocar(raiz, 'boton-decision');
    return raiz;
  }
  it('la retiró: lo dice y no queda nada por aceptar', async () => {
    const raiz = await aceptar({ ...solicitada, estado: 'NINGUNA', solicitada_por: null, motivo: null, fecha_efectiva: null }, 'TERMINACION_NO_SOLICITADA');
    expect(textos(raiz)).toContain('retiró la solicitud | El contrato sigue igual');
    expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();
  });
  it('ya la había aceptado desde otro celular: dice qué día termina', async () => {
    const raiz = await aceptar(terminacion, 'TERMINACION_YA_CONFIRMADA');
    expect(textos(raiz)).toContain('Ya estaba aceptada | El contrato termina el 15 de noviembre de 2026');
    expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();
  });
});

describe('corregir con mala señal', () => {
  const ruta = 'GET /contratos/c1';
  async function corregir() {
    servidor.cuando(ruta, {
      ...(RUTAS_DE_EJEMPLO[ruta] as object),
      vinculado: false,
      estado: 'ACTIVO',
      terminacion_anticipada: { ...terminacion, estado: 'NINGUNA' },
    });
    const raiz = await abrir({ pathname: '/contrato/[id]/corregir', params: { id: 'c1' } });
    await cambiar(raiz, 'Cada mes');
    await escribirEn(raiz, 'Cada mes', '2600000');
    return raiz;
  }
  const guardar = async (raiz: ReactTestRenderer) => {
    await pulsar(raiz, 'Guardar');
    await espera();
  };
  it('el primero quedó sin que llegara la respuesta: el segundo no dice que falló el PDF', async () => {
    servidor.cuando('PATCH /contratos/c1', new ErrorSinConexion());
    const raiz = await corregir();
    await guardar(raiz);
    expect(textos(raiz)).toContain('No sabemos si se aplicó');
    servidor.cuando('PATCH /contratos/c1', { documento: null });
    await guardar(raiz);
    expect(textos(raiz)).toContain('Quedó corregido.');
    expect(textos(raiz)).not.toContain('el PDF no se pudo generar');
  });
  it('sin nada perdido, un PDF que falta sí se dice', async () => {
    servidor.cuando('PATCH /contratos/c1', { documento: null });
    const raiz = await corregir();
    await guardar(raiz);
    expect(textos(raiz)).toContain('La corrección se aplicó, pero el PDF no se pudo generar.');
  });
});
