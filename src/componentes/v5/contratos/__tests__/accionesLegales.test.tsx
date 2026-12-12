// Acciones legales v5 (mesa de decisión): la casilla habilita el botón, el doble toque envía una sola vez, la
// terminación es una solicitud mientras la otra parte no confirme y cada resultado sale de la respuesta.
import type { ReactElement } from 'react';
import { act } from 'react-test-renderer';

import Aviso from '../../../../../app/(arrendador)/contrato/[id]/aviso';
import Incremento from '../../../../../app/(arrendador)/contrato/[id]/incremento';
import Prorroga from '../../../../../app/(arrendador)/contrato/[id]/prorroga';
import Terminacion from '../../../../../app/(arrendador)/contrato/[id]/terminacion';
import type { ContratoDetalle, ResumenTerminacionContrato } from '../../../../api/contratos';
import { textoConfirmarTerminacion } from '../../../../contratos/acciones';
import { botonDe, escribirEn, renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../../../../pruebas/reloj';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), back: mockBack, canGoBack: () => true }),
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
jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  return { __esModule: true, default: () => <View /> };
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
const BASE: ContratoDetalle = {
  id: 'c1',
  estado: 'ACTIVO',
  fecha_inicio: '2026-01-01T00:00:00.000Z',
  fecha_fin: '2026-12-31T00:00:00.000Z',
  canon_centavos: 100_000_000,
  tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
  vinculado: true,
  inquilino: { id: 'q1', nombre: 'Camilo Pardo' },
  unidad: { id: 'u1', nombre: 'Apto 302', tipo: 'APARTAMENTO' },
  codigo_acceso: null,
  aviso_no_renovacion: {
    estado: 'NINGUNO',
    dado_por: null,
    dado_en: null,
    motivo: null,
    puede_dar: true,
    puede_cancelar: false,
  },
  terminacion_anticipada: TERMINACION,
};
const SOLICITADA_POR_INQUILINO: ContratoDetalle = {
  ...BASE,
  terminacion_anticipada: {
    ...TERMINACION,
    estado: 'SOLICITADA',
    solicitada_por: 'INQUILINO',
    motivo: 'Me mudo de ciudad',
    fecha_efectiva: '2027-01-31T00:00:00.000Z',
    puede_confirmar: true,
  },
};

let detalle = BASE;

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 20));
  });
const montar = async (pantalla: ReactElement) => {
  const r = await renderizarPantalla(pantalla);
  await esperar();
  return r;
};
const casilla = (raiz: Raiz) =>
  raiz.root.find((n) => n.props.testID === 'casilla-entiendo' && !!n.props.onPress);
const marcar = async (raiz: Raiz) => {
  await act(async () => casilla(raiz).props.onPress());
  await esperar();
};
const apagado = (raiz: Raiz, titulo: string) =>
  botonDe(raiz, titulo).props.accessibilityState.disabled as boolean;
const tocarDosVeces = async (raiz: Raiz, titulo: string) => {
  await act(async () => {
    const boton = botonDe(raiz, titulo);
    boton.props.onPress();
    boton.props.onPress();
  });
  await esperar();
};
const haySello = (raiz: Raiz) => raiz.root.findAll((n) => n.props.testID === 'sello').length > 0;
const todo = (raiz: Raiz) => textosDe(raiz).join(' | ');

beforeEach(() => {
  fijarReloj('2026-12-10T17:00:00Z');
  for (const m of [mockGet, mockPost, mockBack]) m.mockReset();
  detalle = BASE;
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/contratos/c1') return detalle;
    if (ruta.startsWith('/contratos/c1/incremento/vista-previa')) {
      return {
        canon_actual_centavos: 100_000_000,
        canon_nuevo_centavos: 104_000_000,
        porcentaje: 4,
        fecha_efectiva: '2027-01-01T00:00:00.000Z',
      };
    }
    if (ruta.startsWith('/contratos/c1/prorroga/vista-previa')) {
      return {
        fecha_fin_actual: '2026-12-31T00:00:00.000Z',
        fecha_fin_nueva: '2027-12-31T00:00:00.000Z',
        meses: 12,
      };
    }
    return [];
  });
});
afterEach(restaurarReloj);

describe.each([
  ['Terminación', () => <Terminacion />, 'Solicitar terminación'],
  ['Aviso de no renovación', () => <Aviso />, 'Dar aviso'],
  ['Incremento', () => <Incremento />, 'Aplicar incremento'],
  ['Prórroga', () => <Prorroga />, 'Prorrogar'],
])('%s: pie fijo con casilla', (_nombre, pantalla, boton) => {
  it('el contrato va arriba y el botón está apagado hasta marcar la casilla', async () => {
    const { raiz } = await montar(pantalla());
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Apto 302', 'Camilo Pardo', '$ 1.000.000', 'ene 2026 → dic 2026']),
    );
    expect(textosDe(raiz)).toContain('Entiendo lo que esto significa');
    expect(casilla(raiz).props.accessibilityState).toEqual({ checked: false });
    expect(apagado(raiz, boton)).toBe(true);
    await marcar(raiz);
    expect(casilla(raiz).props.accessibilityState).toEqual({ checked: true });
    expect(apagado(raiz, boton)).toBe(false);
  });
});

describe('Terminación anticipada', () => {
  it('solicitar no dice «terminado» ni «registrada»: la otra parte debe confirmar', async () => {
    mockPost.mockResolvedValue({});
    const { raiz } = await montar(<Terminacion />);
    await escribirEn(raiz, 'Motivo', 'Venta del apartamento');
    await marcar(raiz);
    await tocarDosVeces(raiz, 'Solicitar terminación');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(textosDe(raiz)).toContain('Solicitud enviada');
    expect(textosDe(raiz)).toContain(
      'Camilo Pardo debe confirmarla. Hasta entonces el contrato sigue igual.',
    );
    expect(todo(raiz)).not.toMatch(/terminado|registrad/i);
    expect(haySello(raiz)).toBe(false);
    await act(async () => botonDe(raiz, 'Volver al contrato').props.onPress());
    expect(mockBack).toHaveBeenCalled();
  });

  it('confirmar la que pidió el inquilino: consecuencia, casilla, sello y fecha efectiva del servidor', async () => {
    detalle = SOLICITADA_POR_INQUILINO;
    mockPost.mockResolvedValue({
      terminacion_anticipada: { estado: 'CONFIRMADA', fecha_efectiva: '2027-01-31T00:00:00.000Z' },
    });
    const { raiz } = await montar(<Terminacion />);
    expect(todo(raiz)).toContain(textoConfirmarTerminacion('2027-01-31T00:00:00.000Z'));
    expect(todo(raiz)).toContain('Me mudo de ciudad');
    expect(apagado(raiz, 'Confirmar terminación')).toBe(true);
    await marcar(raiz);
    await tocarDosVeces(raiz, 'Confirmar terminación');
    expect(mockPost.mock.calls).toEqual([['/contratos/c1/confirmar-terminacion-anticipada']]);
    expect(haySello(raiz)).toBe(true);
    expect(textosDe(raiz)).toContain('Terminación confirmada · efectiva el 31 de enero de 2027');
  });

  it('sin permiso para confirmar, la pantalla no ofrece nada', async () => {
    detalle = {
      ...SOLICITADA_POR_INQUILINO,
      terminacion_anticipada: {
        ...SOLICITADA_POR_INQUILINO.terminacion_anticipada!,
        puede_confirmar: false,
      },
    };
    const { raiz } = await montar(<Terminacion />);
    expect(textosDe(raiz)).toContain('Esta acción no está disponible');
    expect(raiz.root.findAll((n) => n.props.testID === 'casilla-entiendo')).toHaveLength(0);
  });
});

describe('Resultados con sello, solo con lo que responde el servidor', () => {
  it('aviso: REGISTRADO y la fecha de la respuesta', async () => {
    mockPost.mockResolvedValue({
      aviso_no_renovacion: { estado: 'DADO', dado_en: '2026-12-11T02:00:00.000Z' },
    });
    const { raiz } = await montar(<Aviso />);
    await marcar(raiz);
    await tocarDosVeces(raiz, 'Dar aviso');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(haySello(raiz)).toBe(true);
    expect(todo(raiz)).toContain('10 de diciembre de 2026');
    expect(textosDe(raiz)).toContain('Volver al contrato');
  });

  it('incremento: REGISTRADO con el canon de la respuesta; cambiar el porcentaje desmarca la casilla', async () => {
    mockPost.mockResolvedValue({
      incremento_ipc: {
        canon_anterior_centavos: 100_000_000,
        canon_nuevo_centavos: 104_500_000,
        porcentaje_ipc_aplicado: '4.5',
      },
    });
    const { raiz } = await montar(<Incremento />);
    await marcar(raiz);
    await act(async () =>
      raiz.root
        .find((n) => n.props.accessibilityLabel === 'Otro porcentaje' && !!n.props.onPress)
        .props.onPress(),
    );
    expect(casilla(raiz).props.accessibilityState).toEqual({ checked: false });
    await act(async () =>
      raiz.root
        .find((n) => n.props.accessibilityLabel === 'IPC del año anterior' && !!n.props.onPress)
        .props.onPress(),
    );
    await esperar();
    await marcar(raiz);
    await tocarDosVeces(raiz, 'Aplicar incremento');
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(haySello(raiz)).toBe(true);
    expect(todo(raiz)).toContain('$ 1.000.000 → $ 1.045.000');
  });

  it('prórroga: REGISTRADO con la fecha de fin de la respuesta; mientras envía, «Enviando…»', async () => {
    let responder!: (v: unknown) => void;
    mockPost.mockReturnValue(new Promise((r) => (responder = r)));
    const { raiz } = await montar(<Prorroga />);
    await marcar(raiz);
    await act(async () => botonDe(raiz, 'Prorrogar').props.onPress());
    expect(botonDe(raiz, 'Enviando…').props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    });
    await act(async () => responder({ prorroga: { fecha_fin_nueva: '2028-01-31T00:00:00.000Z' } }));
    await esperar();
    expect(haySello(raiz)).toBe(true);
    expect(todo(raiz)).toContain('31 de enero de 2028');
  });
});
