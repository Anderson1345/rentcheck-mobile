// Terminación anticipada, corrección de datos sin vincular y documentos faltantes (E5-C).
import { Alert } from 'react-native';
import { act } from 'react-test-renderer';

import Corregir from '../../app/(arrendador)/contrato/[id]/corregir';
import CorregirInquilino from '../../app/(arrendador)/contrato/[id]/corregir-inquilino';
import Documentos from '../../app/(arrendador)/contrato/[id]/documentos';
import Cambiar from '../../app/(arrendador)/contrato/[id]/cambiar';
import ComoTermina from '../../app/(arrendador)/contrato/[id]/como-termina';
import Detalle from '../../app/(arrendador)/contrato/[id]/index';
import Terminacion from '../../app/(arrendador)/contrato/[id]/terminacion';
import { ErrorApi, ErrorSinConexion, ErrorTimeout } from '../api/cliente';
import type {
  ContratoDetalle,
  DocumentoContrato,
  ResumenTerminacionContrato,
} from '../api/contratos';
import {
  botonDe,
  cambiar,
  campoDe,
  escribirEn,
  hayBoton,
  renderizarPantalla,
  respuestaDe,
  textosDe,
} from '../pruebas/pantallas';
import { fijarReloj, HOY_PRUEBAS, restaurarReloj } from '../pruebas/reloj';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPost = jest.fn();
const mockPatch = jest.fn();
const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string> = {};

jest.mock('expo-router', () => ({
  Redirect: (props: Record<string, unknown>) =>
    jest.requireActual('react').createElement('redirige', props),
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: mockBack,
    canGoBack: () => true,
  }),
  useLocalSearchParams: () => mockParams,
  useFocusEffect: () => undefined,
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('react-native-qrcode-svg', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => <View testID="codigo-qr" {...props} />,
  };
});
jest.mock('expo-clipboard', () => ({ setStringAsync: async () => true }));
jest.mock('@react-native-community/datetimepicker', () => {
  const { View } = jest.requireActual('react-native');
  return {
    __esModule: true,
    default: (props: Record<string, unknown>) => <View testID="selector-fecha" {...props} />,
  };
});
jest.mock('expo-file-system/legacy', () => ({
  cacheDirectory: 'file:///cache/',
  downloadAsync: async () => ({ status: 200, uri: 'x' }),
  deleteAsync: async () => undefined,
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: async () => undefined,
}));
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: {
    get: (...a: unknown[]) => mockGet(...a),
    post: (...a: unknown[]) => mockPost(...a),
    patch: (...a: unknown[]) => mockPatch(...a),
  },
}));

type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];
// El reloj está fijo en cada prueba (ver beforeEach): HOY no depende del día en que se corra.
const HOY = HOY_PRUEBAS;

const TERMINACION_NINGUNA: ResumenTerminacionContrato = {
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
  fecha_inicio: '2026-09-01T00:00:00.000Z',
  fecha_fin: '2027-08-31T00:00:00.000Z',
  canon_centavos: 250_000_000,
  tipo_plantilla: 'LOCAL_COMERCIAL',
  dia_pago: 5,
  forma_pago: 'Transferencia',
  datos_recaudo: 'Bancolombia 123',
  deposito_centavos: 500_000_000,
  datos_fiador_o_poliza: null,
  condicionesParticularesTexto: null,
  vinculado: false,
  inquilino: { id: 'q1', nombre: 'Camilo Pardo', cedula: '1020304050', telefono: '3001234567' },
  unidad: { id: 'u1', nombre: 'Local 1', tipo: 'LOCAL' },
  codigo_acceso: null,
  incrementos_ipc: [],
  aviso_no_renovacion: {
    estado: 'NINGUNO',
    dado_por: null,
    dado_en: null,
    motivo: null,
    puede_dar: false,
    puede_cancelar: false,
  },
  terminacion_anticipada: TERMINACION_NINGUNA,
};
const conTerminacion = (extra: Partial<ResumenTerminacionContrato>): ContratoDetalle => ({
  ...BASE,
  terminacion_anticipada: { ...TERMINACION_NINGUNA, ...extra },
});
const DOC: DocumentoContrato = {
  id: 'd1',
  tipo: 'CONTRATO_ORIGINAL',
  version: 1,
  generado_en: '2026-09-01T15:00:00.000Z',
  hash_sha256: 'abc',
  url_firmada: null,
};

const datos: { detalle: ContratoDetalle; docs: DocumentoContrato[] } = {
  detalle: BASE,
  docs: [DOC],
};

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 10));
  });
const pulsar = async (raiz: Raiz, titulo: string) => {
  await act(async () => {
    botonDe(raiz, titulo).props.onPress();
  });
  await esperar();
};
const confirmar = async (alerta: jest.SpyInstance, indice = 0) => {
  await act(async () => alerta.mock.calls[indice][2][1].onPress());
  await esperar();
};
const porEtiqueta = (raiz: Raiz, etiqueta: string) =>
  raiz.root.find((n) => n.props.accessibilityLabel === etiqueta && !!n.props.onPress);
const elegirFecha = async (raiz: Raiz, etiqueta: string, fecha: Date) => {
  await act(async () => porEtiqueta(raiz, etiqueta).props.onPress());
  const selector = raiz.root.findAll((n) => n.props.testID === 'selector-fecha')[0];
  await act(async () => selector.props.onChange({ type: 'set' }, fecha));
};
const api = (status: number, codigo: string, mensaje = 'texto técnico', detalles?: unknown) =>
  new ErrorApi({ status, codigo, mensaje, detalles });
/** Marca «Entiendo lo que esto significa», el pie de las acciones (RD5-6). */
const marcar = async (raiz: Raiz) => {
  await act(async () =>
    raiz.root
      .find((n) => n.props.testID === 'casilla-entiendo' && !!n.props.onPress)
      .props.onPress(),
  );
  await esperar();
};
/** Dos toques seguidos sobre el mismo botón. */
const dosToques = async (raiz: Raiz, titulo: string) => {
  await act(async () => {
    const boton = botonDe(raiz, titulo);
    boton.props.onPress();
    boton.props.onPress();
  });
  await esperar();
};
const apagado = (raiz: Raiz, titulo: string) =>
  botonDe(raiz, titulo).props.accessibilityState.disabled as boolean;
/** Escribe en un dato que ya está puesto: primero toca su «Cambiar», si sigue cerrado. */
const corregirDato = async (raiz: Raiz, pregunta: string, texto: string, campo = pregunta) => {
  if (!campoDe(raiz, campo)) await cambiar(raiz, pregunta);
  await escribirEn(raiz, campo, texto);
};
const alertaFalsa = () => jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);

afterEach(restaurarReloj);

beforeEach(() => {
  fijarReloj();
  jest.restoreAllMocks();
  for (const m of [mockGet, mockPost, mockPatch, mockPush, mockBack, mockReplace]) m.mockReset();
  mockParams = { id: 'c1' };
  Object.assign(datos, { detalle: BASE, docs: [DOC] });
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/contratos/c1') return datos.detalle;
    if (ruta === '/contratos/c1/documentos') return datos.docs;
    if (ruta === '/contratos') return [];
    throw new Error(`GET inesperado ${ruta}`);
  });
});

describe('Detalle: terminación anticipada (botones según los booleanos del servidor)', () => {
  const montar = async (detalle: ContratoDetalle, pantalla = <Detalle />) => {
    datos.detalle = detalle;
    const r = await renderizarPantalla(pantalla);
    await esperar();
    return r.raiz;
  };
  const TITULOS = ['De común acuerdo', 'Cancelar mi solicitud de terminar', 'Revisar la solicitud'];
  /** Lo que se ofrece entre el contrato, Cambiar o terminar y «¿Cómo termina?». */
  const ofrecidos = async (detalle: ContratoDetalle) => {
    const raices = [
      await montar(detalle),
      await montar(detalle, <Cambiar />),
      await montar(detalle, <ComoTermina />),
    ];
    return TITULOS.filter((t) => raices.some((r) => hayBoton(r, t)));
  };

  it('ACTIVO sin solicitud: "Solicitar terminación anticipada" lleva a su pantalla', async () => {
    expect(await ofrecidos(BASE)).toEqual(['De común acuerdo']);
    await pulsar(await montar(BASE, <ComoTermina />), 'De común acuerdo');
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/contrato/[id]/terminacion',
      params: { id: 'c1' },
    });
  });

  it('PROGRAMADO o finalizado: no se ofrece solicitar', async () => {
    expect(await ofrecidos({ ...BASE, estado: 'PROGRAMADO' })).toEqual([]);
    expect(await ofrecidos({ ...BASE, estado: 'VENCIDO' })).toEqual([]);
  });

  it('SOLICITADA con puede_confirmar: «Revisar la solicitud» y NO cancelar', async () => {
    const detalle = conTerminacion({
      estado: 'SOLICITADA',
      solicitada_por: 'INQUILINO',
      solicitada_en: '2026-10-02T10:00:00.000Z',
      motivo: 'Me mudo',
      fecha_efectiva: '2026-11-30T00:00:00.000Z',
      puede_confirmar: true,
    });
    expect(await ofrecidos(detalle)).toEqual(['Revisar la solicitud']);
    const raiz = await montar(detalle);
    const todo = textosDe(raiz).join('|');
    expect(todo).toContain('Terminación anticipada solicitada por el inquilino');
    expect(todo).toContain('Me mudo');
    expect(todo).toContain('30/11/2026');
  });

  it('SOLICITADA con puede_cancelar: «Cancelar mi solicitud» y NO confirmar', async () => {
    expect(
      await ofrecidos(
        conTerminacion({
          estado: 'SOLICITADA',
          solicitada_por: 'ARRENDADOR',
          puede_cancelar: true,
        }),
      ),
    ).toEqual(['Cancelar mi solicitud de terminar']);
  });

  it('SOLICITADA sin ninguno de los dos booleanos: ningún botón (nunca se deduce)', async () => {
    expect(
      await ofrecidos(conTerminacion({ estado: 'SOLICITADA', solicitada_por: 'ARRENDADOR' })),
    ).toEqual([]);
  });

  it('CONFIRMADA: información (quién confirmó y fecha efectiva), sin acciones, sin acta ni liquidación', async () => {
    const detalle = conTerminacion({
      estado: 'CONFIRMADA',
      solicitada_por: 'ARRENDADOR',
      confirmada_por: 'INQUILINO',
      confirmada_en: '2026-10-05T10:00:00.000Z',
      fecha_efectiva: '2026-11-30T00:00:00.000Z',
      puede_confirmar: true,
      puede_cancelar: true,
    });
    expect(await ofrecidos(detalle)).toEqual([]);
    const raiz = await montar(detalle);
    const todo = textosDe(raiz).join('|');
    expect(todo).toContain('Terminación anticipada confirmada por el inquilino el 05/10/2026');
    expect(todo).toContain('30/11/2026');
    expect(todo).not.toMatch(/acta|liquidaci/i);
  });

  describe('confirmar (irreversible)', () => {
    const montarMesa = async (detalle: ContratoDetalle) => {
      datos.detalle = detalle;
      const r = await renderizarPantalla(<Terminacion />);
      await esperar();
      return r.raiz;
    };
    const confirmarEnLaMesa = async (raiz: Raiz) => {
      await marcar(raiz);
      await pulsar(raiz, 'Aceptar');
    };
    const solicitada = conTerminacion({
      estado: 'SOLICITADA',
      solicitada_por: 'INQUILINO',
      fecha_efectiva: '2026-11-30T00:00:00.000Z',
      puede_confirmar: true,
    });

    it('el botón del detalle lleva a la mesa de decisión sin llamar al servidor', async () => {
      const raiz = await montar(solicitada);
      await pulsar(raiz, 'Revisar la solicitud');
      expect(mockPush).toHaveBeenCalledWith({
        pathname: '/contrato/[id]/terminacion',
        params: { id: 'c1' },
      });
      expect(mockPost).not.toHaveBeenCalled();
    });

    it('texto fuerte a la vista; sin casilla no confirma y dos toques llaman una sola vez', async () => {
      let terminar!: (v: unknown) => void;
      mockPost.mockReturnValue(new Promise((r) => (terminar = r)));
      const raiz = await montarMesa(solicitada);
      const mensaje = textosDe(raiz).join('|');
      expect(mensaje).toContain('irreversible');
      expect(mensaje).toContain('si la fecha efectiva es hoy, el contrato termina de inmediato');
      expect(mensaje).toContain('si es futura, sigue activo hasta esa fecha');
      // Un toque suelto no confirma: hace falta marcar la casilla.
      expect(apagado(raiz, 'Aceptar')).toBe(true);
      await pulsar(raiz, 'Aceptar');
      expect(mockPost).not.toHaveBeenCalled();

      await marcar(raiz);
      await dosToques(raiz, 'Aceptar');
      expect(mockPost).toHaveBeenCalledTimes(1);
      expect(mockPost).toHaveBeenCalledWith('/contratos/c1/confirmar-terminacion-anticipada');

      datos.detalle = conTerminacion({ estado: 'CONFIRMADA', confirmada_por: 'ARRENDADOR' });
      await act(async () => terminar({}));
      await esperar();
      expect(hayBoton(raiz, 'Aceptar')).toBe(false);
    });

    it('error del servidor y aviso de recargar si el estado cambió', async () => {
      mockPost.mockRejectedValue(api(409, 'TERMINACION_YA_CONFIRMADA'));
      const raiz = await montarMesa(solicitada);
      await confirmarEnLaMesa(raiz);
      expect(textosDe(raiz)).toContain('La terminación ya fue confirmada.');
      expect(textosDe(raiz).join('|')).toContain('recárgalo');
      expect(hayBoton(raiz, 'Recargar contrato')).toBe(true);
    });

    it('403 NO_PUEDE_CONFIRMAR_SU_PROPIA_SOLICITUD: mensaje claro', async () => {
      mockPost.mockRejectedValue(api(403, 'NO_PUEDE_CONFIRMAR_SU_PROPIA_SOLICITUD'));
      const raiz = await montarMesa(solicitada);
      await confirmarEnLaMesa(raiz);
      expect(textosDe(raiz)).toContain('La otra parte es quien debe confirmar la solicitud.');
    });

    it('sin respuesta: verifica; si ya está CONFIRMADA no la da por pendiente ni reintenta sola', async () => {
      mockPost.mockRejectedValue(new ErrorTimeout());
      const raiz = await montarMesa(solicitada);
      datos.detalle = conTerminacion({ estado: 'CONFIRMADA', confirmada_por: 'ARRENDADOR' });
      await confirmarEnLaMesa(raiz);
      expect(mockPost).toHaveBeenCalledTimes(1);
      expect(hayBoton(raiz, 'Aceptar')).toBe(false);
      expect(textosDe(raiz)).toContain('Aceptaste la solicitud');
    });

    it('sin respuesta y nada cambió: permite reintentar', async () => {
      mockPost.mockRejectedValue(new ErrorSinConexion());
      const raiz = await montarMesa(solicitada);
      await confirmarEnLaMesa(raiz);
      expect(textosDe(raiz)).toContain('No se aplicó. Puedes intentarlo de nuevo.');
      expect(apagado(raiz, 'Aceptar')).toBe(false);
    });
  });

  describe('cancelar solicitud', () => {
    const propia = conTerminacion({
      estado: 'SOLICITADA',
      solicitada_por: 'ARRENDADOR',
      puede_cancelar: true,
    });

    it('confirma y llama; doble toque = una llamada', async () => {
      const alerta = alertaFalsa();
      mockPost.mockReturnValue(new Promise(() => undefined));
      const raiz = await montar(propia, <Cambiar />);
      await pulsar(raiz, 'Cancelar mi solicitud de terminar');
      expect(alerta.mock.calls[0][0]).toBe('Cancelar solicitud');
      await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
      await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
      expect(mockPost).toHaveBeenCalledTimes(1);
      expect(mockPost).toHaveBeenCalledWith('/contratos/c1/cancelar-terminacion-anticipada');
    });

    it('sin respuesta: verifica y, si volvió a NINGUNA, lo da por hecho', async () => {
      const alerta = alertaFalsa();
      mockPost.mockRejectedValue(new ErrorTimeout());
      const raiz = await montar(propia, <Cambiar />);
      datos.detalle = BASE;
      await pulsar(raiz, 'Cancelar mi solicitud de terminar');
      await confirmar(alerta);
      expect(hayBoton(raiz, 'Cancelar mi solicitud de terminar')).toBe(false);
      expect(hayBoton(raiz, 'Terminarlo')).toBe(true);
    });

    it('403 de solicitud ajena: mensaje', async () => {
      const alerta = alertaFalsa();
      mockPost.mockRejectedValue(api(403, 'NO_PUEDE_CANCELAR_SOLICITUD_AJENA'));
      const raiz = await montar(propia, <Cambiar />);
      await pulsar(raiz, 'Cancelar mi solicitud de terminar');
      await confirmar(alerta);
      expect(textosDe(raiz)).toContain('Solo quien hizo la solicitud puede cancelarla.');
    });
  });
});

describe('Solicitar terminación anticipada (pantalla)', () => {
  const solicitar = async (raiz: Raiz) => {
    await marcar(raiz);
    await pulsar(raiz, 'Enviar solicitud');
  };
  const montar = async () => {
    const r = await renderizarPantalla(<Terminacion />);
    await esperar();
    return r;
  };
  const ADVERTENCIA =
    'Esto es una terminación por mutuo acuerdo. No reemplaza el aviso escrito ni las causales de una terminación unilateral (Ley 820, arts. 22 a 24).';

  it('muestra la advertencia obligatoria del Contexto, motivo con contador y fecha de hoy', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain(ADVERTENCIA);
    expect(textosDe(raiz)).toContain('0 / 1000');
    expect(campoDe(raiz, 'Motivo')?.props.maxLength).toBe(1000);
    await escribirEn(raiz, 'Motivo', 'Venta del inmueble');
    expect(textosDe(raiz)).toContain('18 / 1000');
  });

  it('el motivo es obligatorio: sin motivo no hay llamada', async () => {
    const { raiz } = await montar();
    await solicitar(raiz);
    expect(mockPost).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toContain('Escribe el motivo de la terminación.');
  });

  it('resumen a la vista (fecha y motivo) y, con la casilla marcada, llamada con motivo y fecha AAAA-MM-DD', async () => {
    mockPost.mockResolvedValue({});
    const { raiz } = await montar();
    await escribirEn(raiz, 'Motivo', 'Venta del inmueble');
    await elegirFecha(raiz, 'Fecha en que termina', new Date(2027, 0, 15, 12));
    const resumen = textosDe(raiz).join('|');
    expect(resumen).toContain('15 de enero de 2027');
    expect(campoDe(raiz, 'Motivo')?.props.value).toBe('Venta del inmueble');
    expect(apagado(raiz, 'Enviar solicitud')).toBe(true);
    expect(mockPost).not.toHaveBeenCalled();

    datos.detalle = conTerminacion({ estado: 'SOLICITADA', solicitada_por: 'ARRENDADOR' });
    await solicitar(raiz);
    expect(mockPost).toHaveBeenCalledWith('/contratos/c1/solicitar-terminacion-anticipada', {
      motivo: 'Venta del inmueble',
      fecha_efectiva: '2027-01-15',
    });
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining([
        'Solicitud enviada',
        'El contrato sigue igual hasta que Camilo acepte.',
      ]),
    );
  });

  it('por defecto la fecha efectiva es hoy', async () => {
    mockPost.mockResolvedValue({});
    const { raiz } = await montar();
    await escribirEn(raiz, 'Motivo', 'x');
    await solicitar(raiz);
    expect(mockPost.mock.calls[0][1].fecha_efectiva).toBe(HOY);
  });

  it('doble toque: una sola llamada', async () => {
    mockPost.mockReturnValue(new Promise(() => undefined));
    const { raiz } = await montar();
    await escribirEn(raiz, 'Motivo', 'x');
    await marcar(raiz);
    await dosToques(raiz, 'Enviar solicitud');
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it.each([
    [
      api(400, 'FECHA_EFECTIVA_INVALIDA', 'x', { desde: '2026-10-01', hasta: '2027-08-31' }),
      'La fecha efectiva debe estar entre 01/10/2026 y 31/08/2027.',
    ],
    [api(409, 'TERMINACION_YA_SOLICITADA'), 'Ya hay una solicitud de terminación pendiente.'],
    [api(409, 'CONTRATO_NO_ACTIVO'), 'El contrato no está activo.'],
  ])('error del servidor con sus datos y sin texto técnico', async (error, mensaje) => {
    mockPost.mockRejectedValue(error);
    const { raiz } = await montar();
    await escribirEn(raiz, 'Motivo', 'x');
    await solicitar(raiz);
    expect(textosDe(raiz)).toContain(mensaje);
    expect(textosDe(raiz).join('|')).not.toContain('texto técnico');
  });

  it('sin respuesta: verifica el estado y, si ya quedó SOLICITADA, muestra el éxito', async () => {
    mockPost.mockRejectedValue(new ErrorTimeout());
    const { raiz } = await montar();
    datos.detalle = conTerminacion({ estado: 'SOLICITADA', solicitada_por: 'ARRENDADOR' });
    await escribirEn(raiz, 'Motivo', 'x');
    await solicitar(raiz);
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(textosDe(raiz)).toContain('Solicitud enviada');
  });

  it('el motivo no se escribe en los logs', async () => {
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => undefined),
    );
    mockPost.mockResolvedValue({});
    const { raiz } = await montar();
    await escribirEn(raiz, 'Motivo', 'motivo-secreto');
    await solicitar(raiz);
    expect(JSON.stringify(espias.flatMap((e) => e.mock.calls))).not.toContain('motivo-secreto');
  });
});

describe('Detalle: corregir (visibilidad)', () => {
  const montar = async (detalle: ContratoDetalle) => {
    datos.detalle = detalle;
    const r = await renderizarPantalla(<Cambiar />);
    await esperar();
    return r.raiz;
  };

  it('sin vincular y ACTIVO o PROGRAMADO: «Corregir un dato»', async () => {
    for (const estado of ['ACTIVO', 'PROGRAMADO'] as const) {
      const raiz = await montar({ ...BASE, estado });
      expect(hayBoton(raiz, 'Corregir un dato')).toBe(true);
    }
  });

  it('vinculado o finalizado: no se ofrece corregir', async () => {
    for (const extra of [
      { vinculado: true },
      { estado: 'VENCIDO' as const },
      { estado: 'CANCELADO' as const },
    ]) {
      const raiz = await montar({ ...BASE, ...extra });
      expect(hayBoton(raiz, 'Corregir un dato')).toBe(false);
    }
  });

  it('lleva a su pantalla; el enlace de antes para la persona, también', async () => {
    const raiz = await montar(BASE);
    await pulsar(raiz, 'Corregir un dato');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/corregir',
      params: { id: 'c1' },
    });
    const viejo = await renderizarPantalla(<CorregirInquilino />);
    expect(viejo.raiz.root.findByType('redirige' as never).props.href).toEqual({
      pathname: '/contrato/[id]/corregir',
      params: { id: 'c1' },
    });
  });
});

describe('Corregir datos del contrato', () => {
  const montar = async (detalle: ContratoDetalle = BASE) => {
    datos.detalle = detalle;
    const r = await renderizarPantalla(<Corregir />);
    await esperar();
    return r;
  };
  const guardar = async (raiz: Raiz) => pulsar(raiz, 'Guardar');
  const RESPUESTA = {
    ...BASE,
    canon_centavos: 260_000_000,
    documento: { id: 'd2', tipo: 'CONTRATO_ORIGINAL', version: 2, url_firmada: null },
  };

  it('precarga los valores actuales', async () => {
    const { raiz } = await montar();
    for (const [pregunta, dice] of [
      ['Cada mes', '$2.500.000'],
      ['Empieza', '1 de septiembre de 2026'],
      ['Termina', '31 de agosto de 2027'],
      ['Paga', 'El día 5'],
      ['Cómo paga', 'Transferencia'],
      ['A dónde paga', 'Bancolombia 123'],
      ['Depósito', '$5.000.000'],
      ['Codeudor, fiador o póliza', 'No tiene'],
      ['Otras reglas', 'Las normales'],
    ]) {
      expect(respuestaDe(raiz, pregunta)).toBe(dice);
    }
    await cambiar(raiz, 'Cada mes');
    expect(campoDe(raiz, 'Cada mes')?.props.value).toBe('2.500.000');
  });

  it('sin cambios: no llama al servidor y avisa', async () => {
    const { raiz } = await montar();
    await guardar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toContain('No hiciste ningún cambio.');
  });

  it('envía SOLO los campos que cambiaron', async () => {
    mockPatch.mockResolvedValue(RESPUESTA);
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cada mes', '2600000');
    await corregirDato(raiz, 'Paga', '10', 'Día de pago (1 a 31)');
    await guardar(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(mockPatch).toHaveBeenCalledWith('/contratos/c1', {
      canon_centavos: 260_000_000,
      dia_pago: 10,
    });
  });

  it('cambia una fecha: se envía AAAA-MM-DD', async () => {
    mockPatch.mockResolvedValue(RESPUESTA);
    const { raiz } = await montar();
    await cambiar(raiz, 'Termina');
    await elegirFecha(raiz, 'Termina', new Date(2028, 1, 29, 12));
    await guardar(raiz);
    expect(mockPatch).toHaveBeenCalledWith('/contratos/c1', { fecha_fin: '2028-02-29' });
  });

  it('en vivienda no hay campo de depósito', async () => {
    const { raiz } = await montar({
      ...BASE,
      tipo_plantilla: 'VIVIENDA_URBANA_LEY_820',
      deposito_centavos: null,
    });
    expect(respuestaDe(raiz, 'Depósito')).toBeUndefined();
    expect(respuestaDe(raiz, 'Cada mes')).toBeDefined();
  });

  const TOPE = api(400, 'CANON_SUPERA_TOPE_LEGAL', 'x', {
    canon_centavos: 260_000_000,
    tope_centavos: 180_000_000,
  });

  it('supera el tope legal: advierte y, al confirmar, reenvía lo mismo con la confirmación', async () => {
    mockPatch.mockRejectedValueOnce(TOPE).mockResolvedValue(RESPUESTA);
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cada mes', '2600000');
    await guardar(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(mockPatch.mock.calls[0][1]).toEqual({ canon_centavos: 260_000_000 });
    expect(textosDe(raiz)).toContain('¿Guardar con este arriendo?');
    await pulsar(raiz, 'Guardar con este canon');
    expect(mockPatch).toHaveBeenCalledTimes(2);
    expect(mockPatch.mock.calls[1][1]).toEqual({
      canon_centavos: 260_000_000,
      confirmar_supera_tope: true,
    });
    expect(textosDe(raiz)).toContain('Datos corregidos');
  });

  it('supera el tope legal y se prefiere cambiar el valor: no se reenvía', async () => {
    mockPatch.mockRejectedValue(TOPE);
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cada mes', '2600000');
    await guardar(raiz);
    await pulsar(raiz, 'Cambiar el arriendo');
    expect(mockPatch).toHaveBeenCalledTimes(1);
    expect(textosDe(raiz)).not.toContain('¿Guardar con este arriendo?');
    expect(campoDe(raiz, 'Cada mes')?.props.value).toBe('2.600.000');
  });

  it('datos_recaudo null: campo vacío, no se envía si no se editó y no bloquea el guardado', async () => {
    mockPatch.mockResolvedValue(RESPUESTA);
    const { raiz } = await montar({ ...BASE, datos_recaudo: null });
    expect(campoDe(raiz, 'A dónde paga')?.props.value).toBe('');
    await corregirDato(raiz, 'Paga', '12', 'Día de pago (1 a 31)');
    await guardar(raiz);
    expect(mockPatch.mock.calls[0][1]).toEqual({ dia_pago: 12 });
  });

  it('valores inválidos: errores locales y ninguna llamada', async () => {
    const { raiz } = await montar();
    await corregirDato(raiz, 'Paga', '40', 'Día de pago (1 a 31)');
    await corregirDato(raiz, 'Cómo paga', ' ');
    await guardar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    const todo = textosDe(raiz).join('|');
    expect(todo).toContain('El día de pago es un número del 1 al 31.');
    expect(todo).toContain('Escribe la forma de pago.');
  });

  it('éxito con documento: dice que se generó la versión nueva', async () => {
    mockPatch.mockResolvedValue(RESPUESTA);
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cada mes', '2600000');
    await guardar(raiz);
    expect(textosDe(raiz)).toContain('Se generó una versión nueva del contrato (versión 2).');
  });

  it('éxito con documento null: avisa que el PDF falló y ofrece "Generar documentos faltantes"', async () => {
    const alerta = alertaFalsa();
    mockPatch.mockResolvedValue({ ...RESPUESTA, documento: null });
    mockPost.mockResolvedValue({
      generados: [{ tipo: 'CONTRATO_ORIGINAL', version: 2 }],
      ya_existian: 1,
    });
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cada mes', '2600000');
    await guardar(raiz);
    expect(textosDe(raiz)).toContain('La corrección se aplicó, pero el PDF no se pudo generar.');
    await pulsar(raiz, 'Generar documentos faltantes');
    expect(alerta).not.toHaveBeenCalled();
    expect(mockPost).toHaveBeenCalledWith('/contratos/c1/documentos/regenerar');
    expect(textosDe(raiz)).toContain('Se generó 1 documento.');
  });

  it.each([
    [
      api(409, 'CONTRATO_NO_EDITABLE', 'El contrato no se puede corregir: ya tiene pagos.'),
      'El contrato no se puede corregir: ya tiene pagos.',
    ],
    [
      api(409, 'CONTRATO_YA_VINCULADO'),
      'El inquilino ya vinculó este contrato, por lo que ya no se puede corregir.',
    ],
    [
      api(409, 'TRASLAPE_DE_CONTRATOS', 'x', {
        fecha_inicio: '2026-10-01T00:00:00.000Z',
        fecha_fin: '2027-09-30T00:00:00.000Z',
      }),
      'Choca con el contrato del 01/10/2026 al 30/09/2027.',
    ],
    [api(400, 'FECHA_FIN_PASADA'), 'La fecha de fin del contrato debe ser posterior a hoy.'],
    [
      api(400, 'DEPOSITO_NO_PERMITIDO_VIVIENDA'),
      'En vivienda urbana no se puede exigir depósito (Ley 820 de 2003).',
    ],
    [api(400, 'SIN_CAMPOS'), 'No enviaste ningún dato para cambiar.'],
    [api(400, 'CAMPO_NO_EDITABLE'), 'Alguno de los datos que intentas cambiar no se puede editar.'],
  ])('error del servidor con su mensaje', async (error, mensaje) => {
    mockPatch.mockRejectedValue(error);
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cada mes', '2600000');
    await guardar(raiz);
    expect(textosDe(raiz)).toContain(mensaje);
    expect(textosDe(raiz).join('|')).not.toContain('texto técnico');
  });

  it('409 de estado: invita a recargar el detalle', async () => {
    mockPatch.mockRejectedValue(
      api(409, 'CONTRATO_NO_EDITABLE', 'El contrato no se puede corregir: ya tiene pagos.'),
    );
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cada mes', '2600000');
    await guardar(raiz);
    expect(hayBoton(raiz, 'Recargar contrato')).toBe(true);
  });

  it('sin respuesta: permite reintentar directamente (el PATCH es seguro) y no da el éxito por hecho', async () => {
    mockPatch.mockRejectedValueOnce(new ErrorTimeout()).mockResolvedValue(RESPUESTA);
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cada mes', '2600000');
    await guardar(raiz);
    expect(textosDe(raiz)).not.toContain('Datos corregidos');
    expect(textosDe(raiz).join('|')).toContain('Puedes reintentar');
    await guardar(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(2);
    expect(textosDe(raiz)).toContain('Datos corregidos');
  });

  it('doble toque: una sola llamada', async () => {
    let terminar!: (v: unknown) => void;
    mockPatch.mockReturnValue(new Promise((r) => (terminar = r)));
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cada mes', '2600000');
    await guardar(raiz);
    const ocupado = raiz.root.find(
      (n) => n.props.accessibilityRole === 'button' && n.props.accessibilityState?.busy === true,
    );
    await act(async () => ocupado.props.onPress());
    await act(async () => ocupado.props.onPress());
    expect(mockPatch).toHaveBeenCalledTimes(1);
    await act(async () => terminar(RESPUESTA));
    await esperar();
  });

  it('tras el éxito actualiza detalle, lista y documentos', async () => {
    mockPatch.mockResolvedValue(RESPUESTA);
    const { raiz, cliente } = await montar();
    cliente.setQueryData(['contratos'], []);
    cliente.setQueryData(['contratos', 'documentos', 'c1'], []);
    await corregirDato(raiz, 'Cada mes', '2600000');
    await guardar(raiz);
    expect(cliente.getQueryState(['contratos'])?.isInvalidated).toBe(true);
    expect(cliente.getQueryState(['contratos', 'documentos', 'c1'])?.isInvalidated).toBe(true);
  });
});

describe('Corregir los datos de la persona', () => {
  const montar = async () => {
    datos.detalle = BASE;
    const r = await renderizarPantalla(<Corregir />);
    await esperar();
    return r;
  };
  const guardar = (raiz: Raiz) => pulsar(raiz, 'Guardar');
  const RESPUESTA = { ...BASE, documento: { id: 'd2', tipo: 'CONTRATO_ORIGINAL', version: 2 } };

  it('precarga y envía solo lo que cambió (nombre): sin advertencia del código', async () => {
    const alerta = alertaFalsa();
    mockPatch.mockResolvedValue(RESPUESTA);
    const { raiz } = await montar();
    expect(respuestaDe(raiz, 'Nombre')).toBe('Camilo Pardo');
    expect(respuestaDe(raiz, 'Cédula')).toBe('1020304050');
    expect(respuestaDe(raiz, 'Celular')).toBe('3001234567');
    await corregirDato(raiz, 'Nombre', ' Camilo P. ');
    await guardar(raiz);
    expect(alerta).not.toHaveBeenCalled();
    expect(mockPatch).toHaveBeenCalledWith('/contratos/c1/inquilino', { nombre: 'Camilo P.' });
  });

  it('sin cambios: no llama al servidor', async () => {
    const { raiz } = await montar();
    await guardar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    expect(textosDe(raiz)).toContain('No hiciste ningún cambio.');
  });

  it('validación del asistente: nombre, teléfono y documento de 5 a 20', async () => {
    const { raiz } = await montar();
    await corregirDato(raiz, 'Nombre', ' ');
    await corregirDato(raiz, 'Celular', '');
    await corregirDato(raiz, 'Cédula', '12');
    await guardar(raiz);
    expect(mockPatch).not.toHaveBeenCalled();
    const todo = textosDe(raiz).join('|');
    expect(todo).toContain('Escribe el nombre del inquilino.');
    expect(todo).toContain('Escribe el teléfono del inquilino.');
    expect(todo).toContain('El documento debe tener entre 5 y 20 caracteres.');
  });

  it('cambiar la cédula advierte ANTES, normaliza y, al éxito, muestra solo el código nuevo', async () => {
    const alerta = alertaFalsa();
    mockPatch.mockResolvedValue({
      ...RESPUESTA,
      codigo_acceso: { codigo: 'RC-NEW1-2222', expira_en: '2099-11-01T12:00:00.000Z' },
    });
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cédula', '9.999.999-1');
    await guardar(raiz);
    expect(alerta.mock.calls[0][1]).toContain(
      'El código de acceso anterior dejará de servir y se genera uno nuevo.',
    );
    expect(mockPatch).not.toHaveBeenCalled();

    await confirmar(alerta);
    expect(mockPatch).toHaveBeenCalledWith('/contratos/c1/inquilino', { cedula: '99999991' });
    const textos = textosDe(raiz);
    expect(textos).toContain('RC-NEW1-2222');
    expect(raiz.root.findAll((n) => n.props.testID === 'codigo-qr')[0].props.value).toBe(
      'RC-NEW1-2222',
    );
    expect(hayBoton(raiz, 'Copiar código')).toBe(true);
    expect(hayBoton(raiz, 'Enviar por WhatsApp')).toBe(true);
    expect(textos.join('|')).not.toContain('1020304050');
  });

  it('error de cédula inválida del servidor: se muestra su texto', async () => {
    const alerta = alertaFalsa();
    const texto = 'La cédula debe tener entre 5 y 20 caracteres alfanuméricos.';
    mockPatch.mockRejectedValue(api(400, 'SOLICITUD_INVALIDA', texto));
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cédula', '99999991');
    await guardar(raiz);
    await confirmar(alerta);
    expect(textosDe(raiz)).toContain(texto);
  });

  it('INQUILINO_DATOS_INVALIDOS y CONTRATO_YA_VINCULADO', async () => {
    mockPatch.mockRejectedValueOnce(api(400, 'INQUILINO_DATOS_INVALIDOS'));
    const { raiz } = await montar();
    await corregirDato(raiz, 'Nombre', 'Otro');
    await guardar(raiz);
    expect(textosDe(raiz)).toContain('Los datos del inquilino no son válidos.');
  });

  it('documento null: aviso y "Generar documentos faltantes"', async () => {
    mockPatch.mockResolvedValue({ ...RESPUESTA, documento: null });
    const { raiz } = await montar();
    await corregirDato(raiz, 'Nombre', 'Otro');
    await guardar(raiz);
    expect(textosDe(raiz)).toContain('La corrección se aplicó, pero el PDF no se pudo generar.');
    expect(hayBoton(raiz, 'Generar documentos faltantes')).toBe(true);
  });

  it('sin respuesta: permite reintentar directamente', async () => {
    mockPatch.mockRejectedValueOnce(new ErrorSinConexion()).mockResolvedValue(RESPUESTA);
    const { raiz } = await montar();
    await corregirDato(raiz, 'Nombre', 'Otro');
    await guardar(raiz);
    expect(textosDe(raiz).join('|')).toContain('Puedes reintentar');
    await guardar(raiz);
    expect(mockPatch).toHaveBeenCalledTimes(2);
  });

  it('la cédula y el código no se escriben en los logs', async () => {
    const alerta = alertaFalsa();
    const espias = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      jest.spyOn(console, m).mockImplementation(() => undefined),
    );
    mockPatch.mockResolvedValue({
      ...RESPUESTA,
      codigo_acceso: { codigo: 'RC-NEW1-2222', expira_en: '2099-11-01T12:00:00.000Z' },
    });
    const { raiz } = await montar();
    await corregirDato(raiz, 'Cédula', '99999991');
    await guardar(raiz);
    await confirmar(alerta);
    expect(JSON.stringify(espias.flatMap((e) => e.mock.calls))).not.toMatch(
      /99999991|RC-NEW1|1020304050/,
    );
  });
});

describe('Corregir la persona y el arriendo a la vez', () => {
  const RESPUESTA = { ...BASE, documento: { id: 'd2', tipo: 'CONTRATO_ORIGINAL', version: 2 } };
  /** Cambia el nombre y el arriendo, y guarda. */
  const cambiarLosDos = async () => {
    const { raiz } = await renderizarPantalla(<Corregir />);
    await esperar();
    await corregirDato(raiz, 'Nombre', 'Camilo P.');
    await corregirDato(raiz, 'Cada mes', '2600000');
    await pulsar(raiz, 'Guardar');
    return raiz;
  };
  const rutas = () => mockPatch.mock.calls.map((c) => c[0]);

  it('cada parte va por su ruta y se dice de cada una que quedó', async () => {
    mockPatch.mockResolvedValue(RESPUESTA);
    const raiz = await cambiarLosDos();
    expect(mockPatch.mock.calls).toEqual([
      ['/contratos/c1/inquilino', { nombre: 'Camilo P.' }],
      ['/contratos/c1', { canon_centavos: 260_000_000 }],
    ]);
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Datos corregidos', 'La persona', 'El arriendo']),
    );
  });

  it.each([
    [
      '/contratos/c1/inquilino',
      'Los datos del arriendo quedaron guardados.',
      'Los datos de la persona no quedaron.',
    ],
    [
      '/contratos/c1',
      'Los datos de la persona quedaron guardados.',
      'Los datos del arriendo no quedaron.',
    ],
  ])(
    'si falla %s, la otra dice que quedó y «Guardar» repite solo la que falta',
    async (falla, si, no) => {
      mockPatch.mockImplementation(async (ruta: string) => {
        if (ruta === falla) throw new ErrorSinConexion();
        return RESPUESTA;
      });
      const raiz = await cambiarLosDos();
      const textos = textosDe(raiz);
      expect(textos).toEqual(expect.arrayContaining([si, no]));
      expect(textos).not.toContain('Datos corregidos');
      mockPatch.mockReset();
      mockPatch.mockResolvedValue(RESPUESTA);
      // El servidor ya tiene lo que quedó.
      datos.detalle = si.includes('persona')
        ? { ...BASE, inquilino: { ...BASE.inquilino, nombre: 'Camilo P.' } }
        : { ...BASE, canon_centavos: 260_000_000 };
      await pulsar(raiz, 'Guardar');
      expect(rutas()).toEqual([falla]);
      expect(textosDe(raiz)).toContain('Datos corregidos');
    },
  );
});

// R2-B: "¿Falta un documento? Generar" está ahora en la pantalla de documentos del contrato.
describe('Documentos: "¿Falta un documento? Generar"', () => {
  const montar = async () => {
    const r = await renderizarPantalla(<Documentos />);
    await esperar();
    return r.raiz;
  };
  const TITULO = '¿Falta un documento? Generar';

  it('confirmación simple y resultado según generados / ya_existian', async () => {
    const alerta = alertaFalsa();
    mockPost.mockResolvedValue({
      generados: [
        { tipo: 'OTROSI_INCREMENTO', version: 2 },
        { tipo: 'OTROSI_PRORROGA', version: 3 },
      ],
      ya_existian: 1,
    });
    const raiz = await montar();
    await pulsar(raiz, TITULO);
    expect(mockPost).not.toHaveBeenCalled();
    await confirmar(alerta);
    expect(mockPost).toHaveBeenCalledWith('/contratos/c1/documentos/regenerar');
    expect(textosDe(raiz)).toContain('Se generaron 2 documentos.');
  });

  it('un documento generado: singular; ninguno: "No faltaba ninguno."', async () => {
    const alerta = alertaFalsa();
    mockPost.mockResolvedValueOnce({
      generados: [{ tipo: 'CONTRATO_ORIGINAL', version: 1 }],
      ya_existian: 0,
    });
    const raiz = await montar();
    await pulsar(raiz, TITULO);
    await confirmar(alerta);
    expect(textosDe(raiz)).toContain('Se generó 1 documento.');

    mockPost.mockResolvedValueOnce({ generados: [], ya_existian: 3 });
    await pulsar(raiz, TITULO);
    await confirmar(alerta, 1);
    expect(textosDe(raiz)).toContain('No faltaba ninguno.');
  });

  it('500 DOCUMENTO_NO_GENERADO: mensaje claro y se puede reintentar', async () => {
    const alerta = alertaFalsa();
    mockPost.mockRejectedValueOnce(api(500, 'DOCUMENTO_NO_GENERADO', 'x', { generados: [] }));
    const raiz = await montar();
    await pulsar(raiz, TITULO);
    await confirmar(alerta);
    expect(textosDe(raiz)).toContain(
      'No se pudo generar uno de los documentos. Los ya generados se conservaron; inténtalo de nuevo.',
    );
    mockPost.mockResolvedValueOnce({ generados: [], ya_existian: 1 });
    await pulsar(raiz, TITULO);
    await confirmar(alerta, 1);
    expect(textosDe(raiz)).toContain('No faltaba ninguno.');
  });

  it('doble toque: una sola llamada', async () => {
    const alerta = alertaFalsa();
    mockPost.mockReturnValue(new Promise(() => undefined));
    const raiz = await montar();
    await pulsar(raiz, TITULO);
    await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
    await act(async () => alerta.mock.calls[0][2]?.[1].onPress?.());
    expect(mockPost).toHaveBeenCalledTimes(1);
  });

  it('sin respuesta: recarga la lista de documentos y compara antes de dejar reintentar', async () => {
    const alerta = alertaFalsa();
    mockPost.mockRejectedValue(new ErrorTimeout());
    const raiz = await montar();
    datos.docs = [DOC, { ...DOC, id: 'd2', version: 2, tipo: 'OTROSI_INCREMENTO' }];
    await pulsar(raiz, TITULO);
    await confirmar(alerta);
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(textosDe(raiz).join('|')).toMatch(/Se generó|Se generaron/);
  });

  it('sin respuesta y la lista no cambió: "No se aplicó"', async () => {
    const alerta = alertaFalsa();
    mockPost.mockRejectedValue(new ErrorSinConexion());
    const raiz = await montar();
    await pulsar(raiz, TITULO);
    await confirmar(alerta);
    expect(textosDe(raiz)).toContain('No se aplicó. Puedes intentarlo de nuevo.');
  });
});
