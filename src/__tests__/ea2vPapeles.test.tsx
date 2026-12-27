// EA2-V, papeles y pendientes: la terminación que pide quien arrienda también espera respuesta en el Inicio, y una carta que
// ya se había retirado desde otro celular.
import MiPanel from '../../app/(inquilino)/(pestanas)/mi-panel';
import Carta from '../../app/(inquilino)/mi-contrato/[id]/carta';
import { ErrorApi } from '../api/cliente';
import type { Soporte } from '../api/papeles';
import { pendientesDe } from '../inquilino/pendientes';
import { caminos } from '../pruebas/caminos';
import { RUTAS_DE_EJEMPLO } from '../pruebas/datosApp';
import { escribirEn } from '../pruebas/pantallas';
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

const { abrir, tocar, textos, cerrar, nodo } = caminos({
  '/mi-panel': ['inquilino', MiPanel],
  '/mi-contrato/[id]/carta': ['inquilino', Carta],
});

beforeEach(() => {
  fijarReloj();
  servidor.reiniciar();
  for (const [ruta, respuesta] of Object.entries(RUTAS_DE_EJEMPLO)) servidor.cuando(ruta, respuesta);
});
afterEach(async () => {
  await cerrar();
  restaurarReloj();
});

const terminacion = {
  estado: 'SOLICITADA' as const,
  solicitada_por: 'ARRENDADOR' as const,
  solicitada_en: '2026-10-01T15:00:00.000Z',
  motivo: 'Voy a vender',
  fecha_efectiva: '2026-11-15T00:00:00.000Z',
  confirmada_por: null,
  confirmada_en: null,
};

it('quien arrienda pidió terminar antes: el Inicio lo dice', async () => {
  servidor.cuando('GET /inquilino/contratos/c1', {
    ...(RUTAS_DE_EJEMPLO['GET /inquilino/contratos/c1'] as object),
    terminacion_anticipada: terminacion,
  });
  const raiz = await abrir('/mi-panel');
  expect(textos(raiz)).toContain('quiere terminar el contrato antes');
  expect(textos(raiz)).toContain('Sería el 15 de noviembre de 2026. Tú decides si aceptas');
});

it.each([
  ['la pidió quien vive ahí', { ...terminacion, solicitada_por: 'INQUILINO' as const }],
  ['ya la aceptó', { ...terminacion, estado: 'CONFIRMADA' as const }],
])('si %s, no espera respuesta', (_, suya) => {
  expect(pendientesDe({ id: 'c1', pendientes: undefined }, 'Marta', [], undefined, suya)).toEqual([]);
});
it('lleva a la solicitud', () => {
  expect(pendientesDe({ id: 'c1', pendientes: undefined }, 'Marta', [], undefined, terminacion)).toMatchObject([
    { titulo: 'Marta quiere terminar el contrato antes', ruta: { pathname: '/mi-contrato/[id]/terminacion', params: { id: 'c1' } } },
  ]);
});

it('una carta que ya se había retirado desde otro celular: la hoja se cierra y se ve cuándo y por qué', async () => {
  let carta: Soporte = {
    id: 'k1',
    tipo: 'COMUNICACION',
    titulo: 'Respuesta del gas',
    fecha_documento: '2026-09-14',
    subido_por: 'INQUILINO',
    creado_en: '2026-09-14T15:00:00.000Z',
    huella: 'abc',
    archivo_url: 'https://b.test/k1.jpg',
    archivo_tipo: 'IMAGEN',
    retirado_en: null,
    motivo_retiro: null,
  };
  servidor.cuando('GET /inquilino/contratos/c1/soportes', () => ({ soportes: [carta], maximo: 50 }));
  servidor.cuando('POST /inquilino/contratos/c1/soportes/k1/retirar', () => {
    carta = { ...carta, retirado_en: '2026-10-02T15:00:00.000Z', motivo_retiro: 'Me equivoqué' };
    throw new ErrorApi({ status: 409, codigo: 'SOPORTE_YA_RETIRADO', mensaje: 'x' });
  });
  const raiz = await abrir({ pathname: '/mi-contrato/[id]/carta', params: { id: 'c1', soporteId: 'k1' } });
  await tocar(raiz, 'retirar-carta');
  const casilla = nodo(raiz, 'casilla-entiendo', 'onPress') ?? nodo(raiz, 'casilla-entiendo', 'onValueChange');
  if (casilla.props.onPress) await tocar(raiz, 'casilla-entiendo');
  await escribirEn(raiz, 'El motivo', 'Era de otro mes');
  await tocar(raiz, 'boton-decision');
  expect(textos(raiz)).toContain('«Me equivoqué»');
  expect(nodo(raiz, 'boton-decision', 'onPress')).toBeUndefined();
});
