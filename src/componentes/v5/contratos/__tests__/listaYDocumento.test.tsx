// Contratos v5: el estado de pago en texto de la lista, y en el documento: sin depósito en vivienda,
// «Confirmar» y «Cancelar» solo con su permiso, y la hoja «Cambiar o terminar».
import type { ReactElement } from 'react';
import { StyleSheet } from 'react-native';
import { act } from 'react-test-renderer';

import Lista from '../../../../../app/(arrendador)/(pestanas)/contratos-arrendador';
import Detalle from '../../../../../app/(arrendador)/contrato/[id]/index';
import type {
  ContratoDetalle,
  ContratoResumen,
  ResumenTerminacionContrato,
} from '../../../../api/contratos';
import { contratoListaEjemplo } from '../../../../pruebas/datosContratos';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../../../../pruebas/reloj';
import { v5 } from '../../../../tema';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: mockReplace, back: jest.fn(), canGoBack: () => true }),
  useLocalSearchParams: () => ({ id: 'c1' }),
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('../../../Indicador', () => {
  const { View } = jest.requireActual('react-native');
  return { Indicador: () => <View /> };
});
jest.mock('../../../../api/cliente', () => ({
  ...jest.requireActual('../../../../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
  },
}));

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const TERMINACION: ResumenTerminacionContrato = {
  estado: 'NINGUNA',
  solicitada_por: null,
  solicitada_en: null,
  motivo: null,
  fecha_efectiva: null,
  confirmada_por: null,
  confirmada_en: null,
  puede_confirmar: false,
  puede_cancelar: false,
};
const DETALLE: ContratoDetalle = {
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2026-12-31T00:00:00.000Z',
  canon_centavos: 100_000_000,
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  dia_pago: 5,
  forma_pago: 'Transferencia',
  estado_pago: 'AL_DIA',
  vinculado: true,
  inquilino: { id: 'q1', nombre: 'Camilo Pardo' },
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  codigo_acceso: null,
  terminacion_anticipada: TERMINACION,
};
const conTerminacion = (extra: Partial<ResumenTerminacionContrato>): ContratoDetalle => ({
  ...DETALLE,
  terminacion_anticipada: {
    ...TERMINACION,
    estado: 'SOLICITADA',
    solicitada_por: 'INQUILINO',
    motivo: 'Me mudo',
    fecha_efectiva: '2027-01-31T00:00:00.000Z',
    ...extra,
  },
});

let lista: ContratoResumen[] = [];
let detalle = DETALLE;

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 20));
  });
const montar = async (pantalla: ReactElement) => {
  const r = await renderizarPantalla(pantalla);
  await esperar();
  return r;
};
const porTestID = (raiz: Raiz, id: string) =>
  raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === id);
const pulsar = async (raiz: Raiz, titulo: string) => {
  await act(async () => botonDe(raiz, titulo).props.onPress());
  await esperar();
};

beforeEach(() => {
  fijarReloj('2026-12-10T17:00:00Z');
  for (const m of [mockGet, mockPost, mockPush, mockReplace]) m.mockReset();
  detalle = DETALLE;
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/contratos') return lista;
    if (ruta === '/contratos/c1') return detalle;
    if (ruta === '/contratos/c1/estado-cuenta') return { estadoPago: 'al_dia', periodos: [] };
    if (ruta === '/inmuebles') {
      return [{ id: 'i1', direccion: 'Calle 45 #12-30', unidades: [{ id: 'u1' }] }];
    }
    return [];
  });
});
afterEach(restaurarReloj);

describe('Lista de contratos', () => {
  const fila = (id: string, extra: Partial<ContratoResumen>, nombre: string) =>
    contratoListaEjemplo({
      id,
      vinculado: true,
      fecha_inicio: '2026-01-01T00:00:00.000Z',
      fecha_fin: '2026-12-31T00:00:00.000Z',
      inquilino: { id: `q${id}`, nombre },
      ...extra,
    });

  it('estado de pago en texto, vigencia, canon, dirección y «aún no entra con su código»', async () => {
    lista = [
      fila('a', { estado_pago: 'AL_DIA' }, 'Ana Gil'),
      fila('b', { estado_pago: 'EN_MORA' }, 'Beto Ruiz'),
      fila('c', { estado_pago: 'PENDIENTE' }, 'Carla Díaz'),
      fila('d', { estado_pago: 'PENDIENTE', vinculado: false }, 'Dora Paz'),
    ];
    const { raiz } = await montar(<Lista />);
    const estados = porTestID(raiz, 'estado-fila');
    expect(estados.map((n) => n.props.children)).toEqual([
      'Al día',
      'Con saldo vencido',
      'Sin cobros todavía',
    ]);
    expect(estados.map((n) => StyleSheet.flatten(n.props.style).color)).toEqual([
      v5.colores.textoTer,
      v5.colores.ladrilloTexto,
      v5.colores.textoTer,
    ]);
    const textos = textosDe(raiz);
    expect(textos).not.toContain('Aún no entra con su código');
    expect(textos).toContain('4 contratos');
    expect(textos).toContain('ene 2026 → dic 2026');
    expect(textos).toContain('$ 2.500.000');
    expect(textos).toContain('Apto 302 · Calle 45 #12-30');
    expect(mockGet.mock.calls.map((c) => c[0])).not.toContain('/contratos/a/estado-cuenta');

    await act(async () =>
      raiz.root
        .find((n) => n.props.accessibilityLabel === 'Sin vincular, 1' && !!n.props.onPress)
        .props.onPress(),
    );
    expect(textosDe(raiz)).toContain('Aún no entra con su código');
  });
});

describe('Documento del contrato', () => {
  it('vivienda: nunca muestra depósito; local: solo si es mayor que 0', async () => {
    detalle = { ...DETALLE, deposito_centavos: 500_000_000 };
    let { raiz } = await montar(<Detalle />);
    expect(textosDe(raiz).join('|')).not.toContain('Depósito');

    detalle = { ...DETALLE, tipo_plantilla: 'LOCAL_COMERCIAL', deposito_centavos: 500_000_000 };
    ({ raiz } = await montar(<Detalle />));
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['Depósito', '$ 5.000.000']));

    detalle = { ...DETALLE, tipo_plantilla: 'LOCAL_COMERCIAL', deposito_centavos: 0 };
    ({ raiz } = await montar(<Detalle />));
    expect(textosDe(raiz).join('|')).not.toContain('Depósito');
  });

  it('terminación en curso: «Confirmar» y «Cancelar» solo con su permiso', async () => {
    const hay = (raiz: Raiz) => [
      porTestID(raiz, 'confirmar-terminacion').length > 0,
      porTestID(raiz, 'cancelar-terminacion').length > 0,
    ];
    detalle = conTerminacion({});
    let { raiz } = await montar(<Detalle />);
    expect(textosDe(raiz).join('|')).toContain('Terminación anticipada solicitada por el inquilino');
    expect(textosDe(raiz).join('|')).toContain('Me mudo');
    expect(hay(raiz)).toEqual([false, false]);

    detalle = conTerminacion({ puede_confirmar: true });
    ({ raiz } = await montar(<Detalle />));
    expect(hay(raiz)).toEqual([true, false]);
    await pulsar(raiz, 'Confirmar terminación');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/terminacion',
      params: { id: 'c1' },
    });
    expect(mockPost).not.toHaveBeenCalled();

    detalle = conTerminacion({ puede_cancelar: true });
    ({ raiz } = await montar(<Detalle />));
    expect(hay(raiz)).toEqual([false, true]);
  });

  it('«Cambiar o terminar» abre la hoja; cancelar un programado pide la casilla', async () => {
    detalle = { ...DETALLE, estado: 'PROGRAMADO' };
    mockPost.mockResolvedValue({});
    const { raiz } = await montar(<Detalle />);
    expect(hayBoton(raiz, 'Cancelar contrato')).toBe(false);
    await pulsar(raiz, 'Cambiar o terminar');
    await pulsar(raiz, 'Cancelar contrato');
    expect(textosDe(raiz).join('|')).toContain(
      'El contrato quedará Cancelado, no se borra nada, el código de acceso dejará de servir',
    );
    expect(botonDe(raiz, 'Cancelar este contrato').props.accessibilityState.disabled).toBe(true);
    await act(async () =>
      raiz.root
        .find((n) => n.props.testID === 'casilla-entiendo' && !!n.props.onPress)
        .props.onPress(),
    );
    await pulsar(raiz, 'Cancelar este contrato');
    expect(mockPost.mock.calls).toEqual([['/contratos/c1/cancelar-programado']]);
    expect(mockReplace).toHaveBeenCalledWith('/contratos-arrendador');
  });

  it('contrato cerrado: no hay «Cambiar o terminar»', async () => {
    detalle = { ...DETALLE, estado: 'CANCELADO' };
    const { raiz } = await montar(<Detalle />);
    expect(hayBoton(raiz, 'Cambiar o terminar')).toBe(false);
  });
});
