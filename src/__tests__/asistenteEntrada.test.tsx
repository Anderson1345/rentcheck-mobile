// Entrada al asistente (ASIS-A1; EA1-C: vive en «¿Qué quieres hacer?»): solo existe si capacidades.ia.activa es
// exactamente true. Con false, sin el campo, con la consulta fallida o cargando no aparece, y lo demás sí está. Lo escrito
// llega al campo del asistente sin enviarse y sin pasar por la ruta.
import { act, type ReactTestRenderer } from 'react-test-renderer';

import QueHacerArrendador from '../../app/(arrendador)/que-hacer';
import QueHacerInquilino from '../../app/(inquilino)/mi-que-hacer';
import { ErrorSinConexion } from '../api/cliente';
import { duenoDe, leerAsistente } from '../asistente/memoria';
import { ContratoSeleccionadoProvider } from '../inquilino/ContratoSeleccionado';
import { crearToken } from '../pruebas/crearToken';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import type { DatosSesion } from '../sesion/tipos';

jest.setTimeout(60_000);

const mockCapacidades = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useFocusEffect: jest.fn(),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: async () => {
      throw new (jest.requireActual('../api/cliente').ErrorSinConexion)();
    },
  },
}));
jest.mock('../api/auth', () => ({
  ...jest.requireActual('../api/auth'),
  obtenerCapacidades: () => mockCapacidades(),
}));

const sesionArrendador: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};
const sesionInquilino: DatosSesion = {
  token: crearToken({ inquilinoId: 'i1', exp: 4_102_444_800 }),
  rol: 'inquilino',
  usuario: { id: 'i1', nombre: 'Camilo Pardo', correo: 'camilo@ejemplo.com' },
};
const montarArrendador = () => renderizarPantalla(<QueHacerArrendador />, sesionArrendador);
const montarInquilino = () =>
  renderizarPantalla(
    <ContratoSeleccionadoProvider>
      <QueHacerInquilino />
    </ContratoSeleccionadoProvider>,
    sesionInquilino,
  );
const CORREO = { verificacion_correo: false, recuperacion_contrasena: false };
const escribir = (raiz: ReactTestRenderer, texto: string) =>
  act(async () =>
    raiz.root.findAll((n) => typeof n.props.onChangeText === 'function')[0].props.onChangeText(texto),
  );
const preguntar = (raiz: ReactTestRenderer) =>
  raiz.root.findAll((n) => n.props.testID === 'preguntar' && typeof n.props.onPress === 'function');

beforeEach(() => {
  mockCapacidades.mockReset();
  mockPush.mockReset();
});

const ENTRADA = 'Hablar con el asistente';

describe.each([
  ['quien arrienda', montarArrendador, 'arrendador', 'a1', 'Recibir pagos', '/asistente-arrendador'],
  ['quien vive ahí', montarInquilino, 'inquilino', 'i1', 'Avisar un daño', '/asistente'],
] as const)('%s', (_quien, montar, rol, usuario, lodemas, ruta) => {
  it('con ia.activa=true muestra la entrada y abre su pantalla', async () => {
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: true } });
    const { raiz } = await montar();
    await act(async () => botonDe(raiz, ENTRADA).props.onPress());
    expect(mockPush).toHaveBeenCalledWith(ruta);
  });

  it('lo escrito llega al campo del asistente, sin enviarse y sin ir en la ruta', async () => {
    mockCapacidades.mockResolvedValue({ ...CORREO, ia: { activa: true } });
    const { raiz } = await montar();
    await escribir(raiz, 'cuánto me falta por cobrar');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Preguntarle al asistente', '«cuánto me falta por cobrar»']),
    );
    await act(async () => preguntar(raiz)[0].props.onPress());
    expect(mockPush.mock.calls).toEqual([[ruta]]);
    const memoria = leerAsistente(duenoDe(rol, usuario));
    expect(memoria.campo).toBe('cuánto me falta por cobrar');
    expect(memoria.mensajes).toEqual([]);
  });

  it.each([
    ['ia.activa=false', async () => ({ ...CORREO, ia: { activa: false } })],
    ['el servidor no manda `ia` (versión anterior)', async () => CORREO],
    ['la consulta falla', async () => Promise.reject(new ErrorSinConexion())],
    ['mientras carga', () => new Promise(() => undefined)],
    ['"true" no es true', async () => ({ ...CORREO, ia: { activa: 'true' } })],
    ['1 no es true', async () => ({ ...CORREO, ia: { activa: 1 } })],
  ])('NO aparece: %s', async (_caso, capacidades) => {
    mockCapacidades.mockImplementation(capacidades);
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain(lodemas);
    expect(hayBoton(raiz, ENTRADA)).toBe(false);
    await escribir(raiz, 'algo que no existe');
    expect(preguntar(raiz)).toHaveLength(0);
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['No encontramos eso', lodemas]));
  });
});
