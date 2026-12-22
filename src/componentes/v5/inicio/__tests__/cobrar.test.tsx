// Cobrar (v5): los contratos con saldo vencido, con sus meses, y las acciones «Escribir», «Llamar» y «Ver
// pagos». Las reglas de contacto (Ley 2300, un recordatorio al día) y el mensaje son los de src/cobro. El
// reloj está fijo: viernes 2 de octubre de 2026, 12:00 en Bogotá (dentro de horario).
import * as SecureStore from 'expo-secure-store';
import { AppState, type AppStateStatus, Linking, StyleSheet } from 'react-native';
import { act } from 'react-test-renderer';

import Cobrar from '../../../../../app/(arrendador)/cobrar';
import { ErrorSinConexion } from '../../../../api/cliente';
import { MENSAJE_SIN_CONEXION } from '../../../../api/errores';
import type { PanelArrendador } from '../../../../api/panel';
import { TEXTO_FUERA_DE_HORARIO } from '../../../../cobro/horario';
import { reiniciarRegistroEnMemoria } from '../../../../cobro/registro';
import { TEXTO_NOTA_RECORDATORIO } from '../../../cobro/BotonRecordatorio';
import { mensajeRecordatorio, urlWhatsApp } from '../../../../cobro/whatsapp';
import { panelEjemplo } from '../../../../pruebas/datosPanel';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../../../../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../../../../pruebas/reloj';
import { v5 } from '../../../../tema';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, replace: jest.fn(), back: jest.fn(), canGoBack: () => true }),
  useFocusEffect: () => undefined,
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
jest.mock('../../../../api/cliente', () => ({
  ...jest.requireActual('../../../../api/cliente'),
  api: { get: (...a: unknown[]) => mockGet(...a) },
}));

const llavero = SecureStore as unknown as { __datos: Map<string, string> };

type Moroso = PanelArrendador['morosos'][number];
type Raiz = Awaited<ReturnType<typeof renderizarPantalla>>['raiz'];

const moroso = (n: number, extra: Partial<Moroso> = {}): Moroso => ({
  contrato_id: `m${n}`,
  unidad: { id: `u${n}`, nombre: `Apto ${n}01` },
  inmueble: { id: 'i1', direccion: 'Los Almendros' },
  inquilino: { nombre: ['Andrés Villa', 'Luisa Mora', 'Pedro Paz'][n - 1] ?? `Persona ${n}` },
  periodos: 2,
  monto_centavos: n * 100_000_000,
  dias_mora: 27,
  telefono: null,
  periodos_detalle: [],
  periodo_mas_antiguo: '2026-08-01',
  ...extra,
});
const PANEL = panelEjemplo({
  mes: '2026-10',
  calculado_para: '2026-10-02',
  mora: { contratos: 3, periodos: 6, total_centavos: 600_000_000 },
  morosos: [moroso(1), moroso(2), moroso(3, { inquilino: null, periodos: 1 })],
});

const TELEFONOS: Record<string, string> = { m1: '300 123 4567', m2: '3109998888', m3: '3201112222' };
const periodo = (mes: string, estado: string) => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100,
  estado,
  montoAprobadoCentavos: 0,
});
const CUENTA = {
  estadoPago: 'EN_MORA',
  periodos: [
    periodo('2026-07', 'PAGADO'),
    periodo('2026-08', 'VENCIDO'),
    periodo('2026-09', 'PARCIAL'),
    periodo('2026-10', 'EN_REVISION'),
  ],
};

function programar(panel: PanelArrendador | Error = PANEL, telefonos = TELEFONOS) {
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/arrendadores/panel') {
      if (panel instanceof Error) throw panel;
      return panel;
    }
    const cuenta = /^\/contratos\/([^/]+)\/estado-cuenta$/.exec(ruta);
    if (cuenta) return CUENTA;
    const detalle = /^\/contratos\/([^/]+)$/.exec(ruta);
    if (detalle) return { id: detalle[1], inquilino: { nombre: '', telefono: telefonos[detalle[1]] } };
    throw new Error(`ruta inesperada ${ruta}`);
  });
}
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 25));
  });
async function montar(panel: PanelArrendador | Error = PANEL, telefonos = TELEFONOS) {
  programar(panel, telefonos);
  const montado = await renderizarPantalla(<Cobrar />);
  await esperar();
  await esperar();
  return montado;
}

const fila = (raiz: Raiz, id: string) =>
  raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === `fila-cobrar-${id}`);
const textosDeFila = (raiz: Raiz, id: string) =>
  fila(raiz, id)
    .findAll((h) => typeof h.type === 'string' && typeof h.props.children === 'string')
    .map((h) => h.props.children as string);
const accion = (raiz: Raiz, etiqueta: string) =>
  raiz.root.find(
    (n) =>
      n.props.accessibilityRole === 'button' &&
      n.props.accessibilityLabel === etiqueta &&
      typeof n.props.onPress === 'function',
  );
const tocar = async (raiz: Raiz, etiqueta: string) => {
  await act(async () => {
    accion(raiz, etiqueta).props.onPress();
  });
  await esperar();
};

let abrir: jest.SpyInstance;
let oyentes: ((estado: AppStateStatus) => void)[];
const volverALaApp = async () => {
  await act(async () => {
    oyentes.forEach((o) => o('background'));
    oyentes.forEach((o) => o('active'));
  });
  await esperar();
};

beforeEach(() => {
  jest.restoreAllMocks();
  mockGet.mockReset();
  mockPush.mockReset();
  llavero.__datos.clear();
  reiniciarRegistroEnMemoria();
  fijarReloj();
  oyentes = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_tipo, oyente) => {
    oyentes.push(oyente as (estado: AppStateStatus) => void);
    return { remove: () => undefined } as ReturnType<typeof AppState.addEventListener>;
  });
  abrir = jest.spyOn(Linking, 'openURL').mockReset().mockResolvedValue(undefined);
});
afterEach(restaurarReloj);

describe('encabezado y filas', () => {
  it('total y contratos del servidor, sin aviso de tope si se ven todos', async () => {
    const { raiz } = await montar();
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining(['Por cobrar', '$ 6.000.000', '3 contratos con saldo vencido']),
    );
    expect(t.some((x) => x.startsWith('Se muestran'))).toBe(false);
  });

  it('avisa del tope cuando hay más de 10 contratos en mora', async () => {
    const morosos = Array.from({ length: 10 }, (_, k) => moroso(k + 1));
    const { raiz } = await montar(
      { ...PANEL, morosos, mora: { contratos: 14, periodos: 20, total_centavos: 1 } },
      Object.fromEntries(morosos.map((m) => [m.contrato_id, '3001234567'])),
    );
    expect(textosDe(raiz)).toContain('Se muestran los 10 que más deben');
  });

  it('cada fila: quién (o la unidad), dónde, cuánto, meses, días y las ventanas vencidas', async () => {
    const { raiz } = await montar();
    expect(textosDeFila(raiz, 'm1')).toEqual(
      expect.arrayContaining([
        'Andrés Villa',
        'Apto 101 · Los Almendros',
        '$ 1.000.000',
        '2 meses · 27 días de mora',
        'Agosto',
        'Septiembre',
      ]),
    );
    expect(textosDeFila(raiz, 'm1')).not.toContain('Julio');
    expect(textosDeFila(raiz, 'm1')).not.toContain('Octubre');
    expect(textosDeFila(raiz, 'm3')).toEqual(
      expect.arrayContaining(['Apto 301', '1 mes · 27 días de mora']),
    );
  });

  it('en el orden del servidor, y «Ver pagos» abre el cuaderno', async () => {
    const { raiz } = await montar();
    const ids = raiz.root
      .findAll((n) => typeof n.type === 'string' && String(n.props.testID).startsWith('fila-cobrar-'))
      .map((n) => n.props.testID);
    expect(ids).toEqual(['fila-cobrar-m1', 'fila-cobrar-m2', 'fila-cobrar-m3']);
    await tocar(raiz, 'Ver los pagos de Andrés Villa');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/estado-cuenta',
      params: { id: 'm1' },
    });
  });

  it('sin morosos lo dice', async () => {
    const { raiz } = await montar(panelEjemplo());
    expect(textosDe(raiz)).toContain('Nadie tiene saldo vencido');
  });

  it('error: mensaje y «Reintentar»', async () => {
    const { raiz } = await montar(new ErrorSinConexion());
    expect(textosDe(raiz)).toContain(MENSAJE_SIN_CONEXION);
    expect(hayBoton(raiz, 'Reintentar')).toBe(true);
    programar(PANEL);
    await act(async () => botonDe(raiz, 'Reintentar').props.onPress());
    await esperar();
    expect(textosDe(raiz)).toContain('3 contratos con saldo vencido');
  });
});

describe('Escribir y Llamar (reglas de src/cobro)', () => {
  const MENSAJE = mensajeRecordatorio({
    nombreInquilino: 'Andrés Villa',
    lugar: 'Apto 101, Los Almendros',
    cantidad: 2,
    totalPendienteCentavos: 100_000_000,
    periodoMasAntiguo: '2026-08-01',
    fechaLimiteMasAntiguo: '2026-09-05',
  });

  it('abre WhatsApp con el mensaje de src/cobro y deja registrado el día', async () => {
    const { raiz } = await montar();
    await tocar(raiz, 'Escribir a Andrés Villa');
    expect(abrir).toHaveBeenCalledWith(urlWhatsApp('573001234567', MENSAJE));
    expect(llavero.__datos.get('rentcheck_recordatorio_m1')).toBe('2026-10-02');
  });

  it('al volver: «Abierto en WhatsApp» en esa fila y «Sigue» resaltado en la siguiente', async () => {
    const { raiz } = await montar();
    await tocar(raiz, 'Escribir a Andrés Villa');
    expect(textosDe(raiz)).not.toContain('Abierto en WhatsApp');
    expect(textosDe(raiz)).not.toContain('Sigue');
    await volverALaApp();
    expect(textosDeFila(raiz, 'm1')).toContain('Abierto en WhatsApp');
    expect(textosDeFila(raiz, 'm2')).toContain('Sigue');
    expect(StyleSheet.flatten(fila(raiz, 'm2').props.style).backgroundColor).toBe(v5.colores.resaltado);
    expect(StyleSheet.flatten(fila(raiz, 'm3').props.style).backgroundColor).not.toBe(
      v5.colores.resaltado,
    );
    expect(textosDe(raiz).join(' ').toLowerCase()).not.toContain('enviad');
  });

  it('si WhatsApp no abre, lo dice y al volver no marca nada', async () => {
    abrir.mockRejectedValueOnce(new Error('no hay app'));
    const { raiz } = await montar();
    await tocar(raiz, 'Escribir a Andrés Villa');
    await volverALaApp();
    expect(textosDe(raiz)).toContain('No pudimos abrir WhatsApp.');
    expect(textosDe(raiz)).not.toContain('Abierto en WhatsApp');
    expect(llavero.__datos.size).toBe(0);
  });

  it('una vez al día por contrato', async () => {
    llavero.__datos.set('rentcheck_recordatorio_m1', '2026-10-02');
    const { raiz } = await montar();
    expect(accion(raiz, 'Escribir a Andrés Villa').props.accessibilityState.disabled).toBe(true);
    expect(textosDeFila(raiz, 'm1')).toContain('Hoy ya abriste WhatsApp para este contrato.');
    await tocar(raiz, 'Escribir a Andrés Villa');
    expect(abrir).not.toHaveBeenCalled();
    // Llamar sigue disponible: el registro diario es solo del recordatorio por WhatsApp.
    expect(accion(raiz, 'Llamar a Andrés Villa').props.accessibilityState.disabled).toBe(false);
  });

  it('«Llamar» abre el marcador con el teléfono del contrato', async () => {
    const { raiz } = await montar();
    await tocar(raiz, 'Llamar a Andrés Villa');
    expect(abrir).toHaveBeenCalledWith('tel:3001234567');
  });

  it('fuera del horario de la Ley 2300 no se escribe ni se llama, y lo dice una vez', async () => {
    restaurarReloj();
    fijarReloj('2026-10-04T17:00:00Z'); // domingo 12:00 en Bogotá
    const { raiz } = await montar();
    for (const etiqueta of ['Escribir a Andrés Villa', 'Llamar a Andrés Villa']) {
      expect(accion(raiz, etiqueta).props.accessibilityState.disabled).toBe(true);
      await tocar(raiz, etiqueta);
    }
    expect(abrir).not.toHaveBeenCalled();
    expect(textosDe(raiz).filter((t) => t === TEXTO_FUERA_DE_HORARIO)).toHaveLength(1);
  });

  it('si el contrato no carga, no se ofrece escribir ni llamar ni sale la nota (no se inventa un teléfono)', async () => {
    programar();
    const previo = mockGet.getMockImplementation()!;
    mockGet.mockImplementation(async (ruta: string) => {
      if (/^\/contratos\/[^/]+$/.test(ruta)) throw new ErrorSinConexion();
      return previo(ruta);
    });
    const { raiz } = await renderizarPantalla(<Cobrar />);
    await esperar();
    await esperar();
    expect(textosDeFila(raiz, 'm1')).toContain('Andrés Villa');
    expect(hayBoton(raiz, 'Escribir')).toBe(false);
    expect(hayBoton(raiz, 'Llamar')).toBe(false);
    expect(textosDe(raiz)).not.toContain('Sin teléfono válido');
    expect(textosDe(raiz)).not.toContain(TEXTO_NOTA_RECORDATORIO);
  });

  it('la nota de cortesía sale una sola vez con varios contratos', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz).filter((t) => t === TEXTO_NOTA_RECORDATORIO)).toHaveLength(1);
  });

  it('sin teléfono no hay a quién escribir ni llamar', async () => {
    const { raiz } = await montar(PANEL, { m1: '', m2: '', m3: '' });
    expect(accion(raiz, 'Escribir a Andrés Villa').props.accessibilityState.disabled).toBe(true);
    expect(accion(raiz, 'Llamar a Andrés Villa').props.accessibilityState.disabled).toBe(true);
    expect(textosDeFila(raiz, 'm1')).toContain('Sin teléfono válido');
  });
});
