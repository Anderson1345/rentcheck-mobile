// EA2-V, el contrato: lo que falló contra el servidor de verdad.
import Cambiar from '../../app/(arrendador)/contrato/[id]/cambiar';
import Contrato from '../../app/(arrendador)/contrato/[id]/index';
import MiContrato from '../../app/(inquilino)/mi-contrato/[id]/index';
import Irme from '../../app/(inquilino)/mi-contrato/[id]/irme';
import { vaHasta } from '../contratos/presentacion';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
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

const { abrir, textos, cerrar } = caminos({
  '/contrato/[id]': ['arrendador', Contrato],
  '/contrato/[id]/cambiar': ['arrendador', Cambiar],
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
