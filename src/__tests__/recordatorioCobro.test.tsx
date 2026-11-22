// Recordatorio de cobro por WhatsApp (P1-A2) en "Quién te debe" del Panel del arrendador: el botón por
// inquilino en mora abre wa.me con el mensaje; solo en el horario de la Ley 2300 de 2023 (lun–vie
// 7 a. m.–7 p. m., sáb 8 a. m.–3 p. m., sin domingos ni festivos), una vez al día por contrato y con un
// teléfono válido. Linking, la API y el llavero son dobles; el reloj se fija en cada prueba (por defecto
// viernes 2 de octubre de 2026, 12:00 en Bogotá: dentro de horario).
import * as SecureStore from 'expo-secure-store';
import { Linking } from 'react-native';
import { act } from 'react-test-renderer';

import type { ContratoDetalle } from '../api/contratos';
import type { PanelArrendador } from '../api/panel';
import { QuienTeDebe } from '../componentes/panel/QuienTeDebe';
import { reiniciarRegistroEnMemoria } from '../cobro/registro';
import { TEXTO_FUERA_DE_HORARIO } from '../cobro/horario';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('expo-secure-store', () => {
  const datos = new Map<string, string>();
  return {
    __datos: datos,
    getItemAsync: jest.fn(async (clave: string) => datos.get(clave) ?? null),
    setItemAsync: jest.fn(async (clave: string, valor: string) => {
      datos.set(clave, valor);
    }),
  };
});
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a) },
}));

const llavero = SecureStore as unknown as { __datos: Map<string, string> };

type Moroso = PanelArrendador['morosos'][number];
type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const MORA = { contratos: 1, periodos: 1, total_centavos: 150_000_000 };
const moroso = (extra: Partial<Moroso> = {}): Moroso => ({
  contrato_id: 'm1',
  unidad: { id: 'u5', nombre: 'Apto 501' },
  inmueble: { id: 'i1', direccion: 'Los Almendros' },
  inquilino: { nombre: 'Andrés Villa' },
  periodos: 1,
  monto_centavos: 150_000_000,
  dias_mora: 27, // desde el 5 de septiembre de 2026 hasta el 2 de octubre
  periodo_mas_antiguo: '2026-09-01',
  ...extra,
});
const detalle = (telefono: string, id = 'm1'): ContratoDetalle =>
  ({
    id,
    estado: 'ACTIVO',
    inquilino: { id: 'q1', nombre: 'Andrés Villa', cedula: '1020304050', telefono },
    unidad: { id: 'u5', nombre: 'Apto 501', tipo: 'APARTAMENTO' },
  }) as unknown as ContratoDetalle;

const MENSAJE_UN_PERIODO =
  'Hola Andrés, te escribo por el arriendo de Apto 501, Los Almendros. Según mis registros, el período de septiembre de 2026 ($ 1.500.000) venció el 5 de septiembre de 2026. ¿Me confirmas cuándo podrás pagarlo? Si ya lo pagaste, envíame el comprobante desde la app. ¡Gracias!';
const URL_UN_PERIODO = `https://wa.me/573001234567?text=${encodeURIComponent(MENSAJE_UN_PERIODO)}`;
const NOTA = 'Recordatorio de cortesía; no sustituye asesoría legal.';
const YA_ENVIADO = 'Hoy ya le enviaste un recordatorio a este inquilino';
const SIN_TELEFONO = 'Sin teléfono válido';

const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 15));
  });

const montar = async (
  morosos: Moroso[] = [moroso()],
  detalles: Record<string, ContratoDetalle | Error> = { m1: detalle('300 123 4567') },
) => {
  mockGet.mockImplementation(async (ruta: string) => {
    const id = ruta.replace('/contratos/', '');
    const respuesta = detalles[id];
    if (!respuesta) throw new Error(`GET inesperado ${ruta}`);
    if (respuesta instanceof Error) throw respuesta;
    return respuesta;
  });
  const montado = await renderizarPantalla(<QuienTeDebe mora={MORA} morosos={morosos} />);
  await esperar();
  return montado;
};

const botonesRecordar = (raiz: Raiz) =>
  raiz.root.findAll(
    (n) =>
      n.props.accessibilityRole === 'button' &&
      n.findAll((h) => h.props.children === 'Recordar por WhatsApp').length > 0 &&
      typeof n.props.onPress === 'function' &&
      n.props.accessibilityState !== undefined,
  );
const deshabilitado = (raiz: Raiz) =>
  botonDe(raiz, 'Recordar por WhatsApp').props.accessibilityState.disabled === true;
const tocar = async (raiz: Raiz) => {
  await act(async () => {
    botonDe(raiz, 'Recordar por WhatsApp').props.onPress();
  });
  await esperar();
};

let abrir: jest.SpyInstance;

beforeEach(() => {
  jest.restoreAllMocks();
  mockGet.mockReset();
  mockPush.mockReset();
  llavero.__datos.clear();
  reiniciarRegistroEnMemoria();
  fijarReloj();
  // Linking.openURL ya es un doble de jest-expo: se vacía para no arrastrar llamadas de otras pruebas.
  abrir = jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(undefined);
});
afterEach(restaurarReloj);

describe('botón "Recordar por WhatsApp" en Quién te debe', () => {
  it('dentro de horario y sin envío previo: habilitado y abre exactamente la URL esperada', async () => {
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(false);
    await tocar(raiz);
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir).toHaveBeenCalledWith(URL_UN_PERIODO);
  });

  it('guarda el día del recordatorio y el segundo toque del mismo día queda deshabilitado', async () => {
    const { raiz } = await montar();
    await tocar(raiz);
    expect(llavero.__datos.get('rentcheck_recordatorio_m1')).toBe('2026-10-02');
    expect(deshabilitado(raiz)).toBe(true);
    expect(textosDe(raiz)).toContain(YA_ENVIADO);
    // Aunque algo llamara al manejador, no se abre otra vez.
    await tocar(raiz);
    expect(abrir).toHaveBeenCalledTimes(1);
  });

  it('un recordatorio de ayer no impide el de hoy', async () => {
    llavero.__datos.set('rentcheck_recordatorio_m1', '2026-10-01');
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(false);
    expect(textosDe(raiz)).not.toContain(YA_ENVIADO);
  });

  it('uno de hoy ya registrado (otra sesión) lo deshabilita desde el inicio', async () => {
    llavero.__datos.set('rentcheck_recordatorio_m1', '2026-10-02');
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(true);
    expect(textosDe(raiz)).toContain(YA_ENVIADO);
    await tocar(raiz);
    expect(abrir).not.toHaveBeenCalled();
  });

  it('con varios períodos vencidos, el mensaje trae cantidad y total pendiente', async () => {
    const { raiz } = await montar([
      moroso({
        periodos: 3,
        monto_centavos: 420_000_000,
        periodo_mas_antiguo: '2026-07-01',
        dias_mora: 89,
      }),
    ]);
    await tocar(raiz);
    const url = abrir.mock.calls[0][0] as string;
    const texto = decodeURIComponent(url.split('?text=')[1]);
    expect(texto).toContain('tienes 3 períodos vencidos por un total de $ 4.200.000');
    expect(texto).toContain(
      'el más antiguo es el de julio de 2026, que venció el 5 de julio de 2026',
    );
  });

  it('un inquilino sin nombre en el contrato no rompe el saludo', async () => {
    const { raiz } = await montar([moroso({ inquilino: null })], {
      m1: {
        ...detalle('3001234567'),
        inquilino: { id: 'q1', nombre: '', cedula: '', telefono: '3001234567' },
      },
    });
    await tocar(raiz);
    const texto = decodeURIComponent((abrir.mock.calls[0][0] as string).split('?text=')[1]);
    expect(texto.startsWith('Hola, te escribo por el arriendo de Apto 501, Los Almendros.')).toBe(
      true,
    );
  });

  it('si WhatsApp no se puede abrir, lo dice y no cuenta como recordatorio enviado', async () => {
    abrir.mockRejectedValueOnce(new Error('no hay app'));
    const { raiz } = await montar();
    await tocar(raiz);
    expect(textosDe(raiz)).toContain('No pudimos abrir WhatsApp.');
    expect(llavero.__datos.get('rentcheck_recordatorio_m1')).toBeUndefined();
    expect(deshabilitado(raiz)).toBe(false);
  });
});

describe('sin teléfono válido', () => {
  it.each([[''], ['   '], ['12345'], ['abc']])(
    'teléfono %p: deshabilitado con el motivo',
    async (tel) => {
      const { raiz } = await montar([moroso()], { m1: detalle(tel) });
      expect(deshabilitado(raiz)).toBe(true);
      expect(textosDe(raiz)).toContain(SIN_TELEFONO);
      await tocar(raiz);
      expect(abrir).not.toHaveBeenCalled();
    },
  );

  it('si el contrato no carga, no hay botón (no se inventa un teléfono)', async () => {
    const { raiz } = await montar([moroso()], { m1: new Error('sin conexión') });
    expect(hayBoton(raiz, 'Recordar por WhatsApp')).toBe(false);
    expect(textosDe(raiz)).not.toContain(SIN_TELEFONO);
  });
});

describe('Ley 2300 de 2023: horario de contacto', () => {
  it('domingo: deshabilitado, con el texto de la ley, y no abre WhatsApp', async () => {
    restaurarReloj();
    fijarReloj('2026-10-04T17:00:00Z'); // domingo 12:00 en Bogotá
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(true);
    expect(textosDe(raiz)).toContain(TEXTO_FUERA_DE_HORARIO);
    await tocar(raiz);
    expect(abrir).not.toHaveBeenCalled();
  });

  it('festivo (lunes 12 de octubre de 2026): deshabilitado', async () => {
    restaurarReloj();
    fijarReloj('2026-10-12T17:00:00Z');
    const { raiz } = await montar();
    expect(deshabilitado(raiz)).toBe(true);
    expect(textosDe(raiz)).toContain(TEXTO_FUERA_DE_HORARIO);
  });

  it('viernes 19:00: deshabilitado; viernes 18:59: habilitado', async () => {
    restaurarReloj();
    fijarReloj('2026-10-10T00:00:00Z'); // 19:00 en Bogotá
    expect(deshabilitado((await montar()).raiz)).toBe(true);
    restaurarReloj();
    fijarReloj('2026-10-09T23:59:00Z'); // 18:59 en Bogotá
    expect(deshabilitado((await montar()).raiz)).toBe(false);
  });

  it('el motivo de horario sale una sola vez aunque haya varios inquilinos en mora', async () => {
    restaurarReloj();
    fijarReloj('2026-10-04T17:00:00Z');
    const { raiz } = await montar(
      [moroso(), moroso({ contrato_id: 'm2', inquilino: { nombre: 'Luisa Mora' } })],
      { m1: detalle('3001234567'), m2: detalle('3109998888', 'm2') },
    );
    expect(textosDe(raiz).filter((t) => t === TEXTO_FUERA_DE_HORARIO)).toHaveLength(1);
    expect(botonesRecordar(raiz).length).toBeGreaterThanOrEqual(2);
  });
});

describe('nota de cortesía', () => {
  it('sale una sola vez por pantalla, aunque haya varios botones', async () => {
    const { raiz } = await montar(
      [moroso(), moroso({ contrato_id: 'm2', inquilino: { nombre: 'Luisa Mora' } })],
      { m1: detalle('3001234567'), m2: detalle('3109998888', 'm2') },
    );
    expect(textosDe(raiz).filter((t) => t === NOTA)).toHaveLength(1);
  });

  it('sin ningún botón visible no hay nota', async () => {
    const { raiz } = await montar([moroso()], { m1: new Error('x') });
    expect(textosDe(raiz)).not.toContain(NOTA);
  });
});
