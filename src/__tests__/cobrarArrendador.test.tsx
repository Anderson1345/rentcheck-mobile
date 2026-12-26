// Cobrarle a una persona (v6): lo que debe con sus meses, el mensaje que le llega y las acciones «Enviar por
// WhatsApp», «Mejor llamar» y «Ver sus pagos», y seguir con la próxima. Las reglas de contacto (Ley 2300, un recordatorio al día) y el mensaje son los de src/cobro. El
// reloj está fijo: viernes 2 de octubre de 2026, 12:00 en Bogotá (dentro de horario).
import * as SecureStore from 'expo-secure-store';
import { useState } from 'react';
import { AppState, type AppStateStatus, Linking, RefreshControl } from 'react-native';
import { act } from 'react-test-renderer';

import Cobrar from '../../app/(arrendador)/cobrar';
import { ErrorSinConexion } from '../api/cliente';
import { DETALLE_NO_CARGO } from '../componentes/v6/MensajeConexion';
import type { PanelArrendador } from '../api/panel';
import { TEXTO_FUERA_DE_HORARIO } from '../cobro/horario';
import { reiniciarRegistroEnMemoria } from '../cobro/registro';
import { TEXTO_NOTA_RECORDATORIO } from '../componentes/v6/Recordatorio';
import { mensajeRecordatorio, urlWhatsApp } from '../cobro/whatsapp';
import { panelEjemplo } from '../pruebas/datosPanel';
import { botonDe, hayBoton, renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { fijarReloj, restaurarReloj } from '../pruebas/reloj';

jest.setTimeout(60_000);

const mockGet = jest.fn();
const mockPush = jest.fn();
let mockParams: { contratoId?: string } = {};

jest.mock('expo-router', () => ({
  Redirect: ({ href }: { href: string }) => {
    const { View } = jest.requireActual('react-native');
    return <View testID="redireccion" accessibilityLabel={href} />;
  },
  useLocalSearchParams: () => mockParams,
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
jest.mock('../api/cliente', () => ({
  ...jest.requireActual('../api/cliente'),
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
  telefono: ['300 123 4567', '3109998888', '3201112222'][n - 1] ?? null,
  periodos_detalle: [
    { periodo: '2026-08-01', estado: 'VENCIDO', saldo_centavos: 100 },
    { periodo: '2026-09-01', estado: 'PARCIAL', saldo_centavos: 100 },
  ],
  periodo_mas_antiguo: '2026-08-01',
  ...extra,
});
const PANEL = panelEjemplo({
  mes: '2026-10',
  calculado_para: '2026-10-02',
  mora: { contratos: 3, periodos: 6, total_centavos: 600_000_000 },
  morosos: [moroso(1), moroso(2), moroso(3, { inquilino: null, periodos: 1 })],
});

function programar(panel: PanelArrendador | Error = PANEL) {
  mockGet.mockImplementation(async (ruta: string) => {
    if (ruta === '/arrendadores/panel') {
      if (panel instanceof Error) throw panel;
      return panel;
    }
    throw new Error(`ruta inesperada ${ruta}`);
  });
}
const esperar = () =>
  act(async () => {
    await new Promise<void>((r) => setTimeout(r, 25));
  });
async function montar(panel: PanelArrendador | Error = PANEL) {
  programar(panel);
  const montado = await renderizarPantalla(<Cobrar />);
  await esperar();
  await esperar();
  return montado;
}

/** Quién está en pantalla. */
const persona = (raiz: Raiz) =>
  raiz.root.find(
    (n) => typeof n.type === 'string' && /^cobrar-/.test(String(n.props.testID)),
  ).props.testID as string;
const mensajeEnPantalla = (raiz: Raiz) =>
  raiz.root
    .find((n) => typeof n.type === 'string' && n.props.testID === 'mensaje-cobro')
    .findAll((h) => typeof h.type === 'string' && typeof h.props.children === 'string')
    .map((h) => h.props.children as string)
    .join('');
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
  mockParams = { contratoId: 'm1' };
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

describe('a quién se le cobra', () => {
  it('quién, cuánto, dónde, hace cuánto y los meses que debe', async () => {
    const { raiz } = await montar();
    const t = textosDe(raiz);
    expect(t).toEqual(
      expect.arrayContaining([
        'Andrés debe $1.000.000',
        'Apto 101, Los Almendros\nLleva 27 días de atraso',
        'agosto',
        'septiembre',
      ]),
    );
    expect(t).not.toContain('julio');
    expect(t).not.toContain('octubre');
    expect(
      raiz.root.findAll((n) => typeof n.type === 'string' && n.props.testID === 'ventana-debe'),
    ).toHaveLength(2);
  });

  it('sin nombre guardado se dice la unidad', async () => {
    mockParams = { contratoId: 'm3' };
    const { raiz } = await montar();
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['Apto 301 debe $3.000.000', 'Los Almendros\nLleva 27 días de atraso']),
    );
  });

  it('sin contrato (enlaces viejos) lleva a Pagos', async () => {
    mockParams = {};
    const { raiz } = await montar();
    expect(
      raiz.root.find((n) => typeof n.type === 'string' && n.props.testID === 'redireccion').props
        .accessibilityLabel,
    ).toBe('/pagos-arrendador');
    expect(mockGet).not.toHaveBeenCalled();
  });

  it('si el enlace cambia de contrato con la pantalla abierta, cambia de persona y de mensaje', async () => {
    programar(PANEL);
    let repintar!: () => void;
    function Ruta() {
      const [, setVuelta] = useState(0);
      repintar = () => setVuelta((v) => v + 1);
      return <Cobrar />;
    }
    const { raiz } = await renderizarPantalla(<Ruta />);
    await esperar();
    expect(persona(raiz)).toBe('cobrar-m1');
    const mensajeDeLaPrimera = mensajeEnPantalla(raiz);

    mockParams = { contratoId: 'm2' };
    await act(async () => repintar());
    await esperar();
    expect(persona(raiz)).toBe('cobrar-m2');
    expect(mensajeEnPantalla(raiz)).not.toBe(mensajeDeLaPrimera);
    // WhatsApp se abre con el contrato nuevo, no con el anterior.
    await tocar(raiz, 'Enviar por WhatsApp');
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(abrir.mock.calls[0][0]).toContain('wa.me/573109998888');
    expect(llavero.__datos.has('rentcheck_recordatorio_m1')).toBe(false);
  });

  it('«Ver sus pagos» abre sus meses', async () => {
    const { raiz } = await montar();
    await tocar(raiz, 'Ver los pagos de Andrés');
    expect(mockPush).toHaveBeenLastCalledWith({
      pathname: '/contrato/[id]/estado-cuenta',
      params: { id: 'm1' },
    });
  });

  it('si ya no debe, lo dice y ofrece su contrato', async () => {
    const { raiz } = await montar(panelEjemplo());
    expect(textosDe(raiz)).toContain('No tiene saldo vencido');
    await act(async () => botonDe(raiz, 'Ver su contrato').props.onPress());
    expect(mockPush).toHaveBeenLastCalledWith({ pathname: '/contrato/[id]', params: { id: 'm1' } });
  });

  it('con más de 50 atrasados, no estar en la lista no prueba que no deba', async () => {
    mockParams = { contratoId: 'm54' };
    const morosos = Array.from({ length: 50 }, (_, k) => moroso(k + 1));
    const { raiz } = await montar({
      ...PANEL,
      morosos,
      mora: { contratos: 54, periodos: 100, total_centavos: 1 },
    });
    const t = textosDe(raiz);
    expect(t).toContain('Aquí solo están los 50 contratos que más deben');
    expect(t).not.toContain('No tiene saldo vencido');
  });

  it('error: mensaje y «Probar otra vez»', async () => {
    const { raiz } = await montar(new ErrorSinConexion());
    expect(textosDe(raiz)).toContain(DETALLE_NO_CARGO);
    expect(hayBoton(raiz, 'Probar otra vez')).toBe(true);
    programar(PANEL);
    await act(async () => botonDe(raiz, 'Probar otra vez').props.onPress());
    await esperar();
    expect(textosDe(raiz)).toContain('Andrés debe $1.000.000');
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
    // Lo que se ve es exactamente lo que se manda.
    expect(mensajeEnPantalla(raiz)).toBe(MENSAJE);
    await tocar(raiz, 'Enviar por WhatsApp');
    expect(abrir).toHaveBeenCalledWith(urlWhatsApp('573001234567', MENSAJE));
    expect(llavero.__datos.get('rentcheck_recordatorio_m1')).toBe('2026-10-02');
  });

  it('al volver: «Abierto en WhatsApp» y se puede seguir con la siguiente, hasta terminar', async () => {
    const { raiz } = await montar();
    await tocar(raiz, 'Enviar por WhatsApp');
    expect(textosDe(raiz)).not.toContain('Abierto en WhatsApp');
    await volverALaApp();
    expect(textosDe(raiz)).toContain('Abierto en WhatsApp');
    expect(hayBoton(raiz, 'Enviar por WhatsApp')).toBe(false);
    expect(textosDe(raiz).join(' ').toLowerCase()).not.toContain('enviad');
    await tocar(raiz, 'Seguir con Luisa');
    expect(persona(raiz)).toBe('cobrar-m2');
    expect(textosDe(raiz)).not.toContain('Abierto en WhatsApp');
    await tocar(raiz, 'Enviar por WhatsApp');
    await volverALaApp();
    await tocar(raiz, 'Seguir con Apto 301');
    expect(persona(raiz)).toBe('cobrar-m3');
    await tocar(raiz, 'Enviar por WhatsApp');
    await volverALaApp();
    expect(textosDe(raiz).some((t) => t.startsWith('Seguir con'))).toBe(false);
  });

  it('si WhatsApp no abre, lo dice y al volver no marca nada', async () => {
    abrir.mockRejectedValueOnce(new Error('no hay app'));
    const { raiz } = await montar();
    await tocar(raiz, 'Enviar por WhatsApp');
    await volverALaApp();
    expect(textosDe(raiz)).toContain('No pudimos abrir WhatsApp.');
    expect(textosDe(raiz)).not.toContain('Abierto en WhatsApp');
    expect(llavero.__datos.size).toBe(0);
  });

  it('una vez al día por contrato', async () => {
    llavero.__datos.set('rentcheck_recordatorio_m1', '2026-10-02');
    const { raiz } = await montar();
    expect(accion(raiz, 'Enviar por WhatsApp').props.accessibilityState.disabled).toBe(true);
    expect(textosDe(raiz)).toContain('Hoy ya abriste WhatsApp para este contrato.');
    await tocar(raiz, 'Enviar por WhatsApp');
    expect(abrir).not.toHaveBeenCalled();
    // Llamar sigue disponible: el registro diario es solo del recordatorio por WhatsApp.
    expect(accion(raiz, 'Mejor llamar').props.accessibilityState.disabled).toBe(false);
  });

  it('«Llamar» abre el marcador con el teléfono del panel', async () => {
    const { raiz } = await montar();
    await tocar(raiz, 'Mejor llamar');
    expect(abrir).toHaveBeenCalledWith('tel:3001234567');
  });

  it('fuera del horario de la Ley 2300 no se escribe ni se llama, y lo dice una vez', async () => {
    restaurarReloj();
    fijarReloj('2026-10-04T17:00:00Z'); // domingo 12:00 en Bogotá
    const { raiz } = await montar();
    for (const etiqueta of ['Enviar por WhatsApp', 'Mejor llamar']) {
      expect(accion(raiz, etiqueta).props.accessibilityState.disabled).toBe(true);
      await tocar(raiz, etiqueta);
    }
    expect(abrir).not.toHaveBeenCalled();
    expect(textosDe(raiz).filter((t) => t === TEXTO_FUERA_DE_HORARIO)).toHaveLength(1);
  });

  it('al cargar pide el panel, y los acuerdos y avisos de esa sola persona; al refrescar, el panel', async () => {
    const { raiz } = await montar();
    expect(mockGet.mock.calls.map(([ruta]) => ruta)).toEqual([
      '/arrendadores/panel',
      '/contratos/m1/acuerdos',
      '/contratos/m1/avisos-cobro',
    ]);
    await act(async () => {
      await raiz.root.findByType(RefreshControl).props.onRefresh();
    });
    expect(mockGet.mock.calls.map(([ruta]) => ruta)).toEqual([
      '/arrendadores/panel',
      '/contratos/m1/acuerdos',
      '/contratos/m1/avisos-cobro',
      '/arrendadores/panel',
    ]);
    expect(textosDe(raiz)).toContain('agosto');
    expect(accion(raiz, 'Enviar por WhatsApp').props.accessibilityState.disabled).toBe(false);
  });

  it('la nota de cortesía sale una sola vez', async () => {
    const { raiz } = await montar();
    expect(textosDe(raiz).filter((t) => t === TEXTO_NOTA_RECORDATORIO)).toHaveLength(1);
  });

  it('sin teléfono no hay a quién escribir ni llamar', async () => {
    const { raiz } = await montar({ ...PANEL, morosos: PANEL.morosos.map((m) => ({ ...m, telefono: null })) });
    expect(accion(raiz, 'Enviar por WhatsApp').props.accessibilityState.disabled).toBe(true);
    expect(accion(raiz, 'Mejor llamar').props.accessibilityState.disabled).toBe(true);
    expect(textosDe(raiz)).toContain('Sin teléfono válido');
  });
});

describe('hasta qué hora se puede escribir', () => {
  it.each([
    ['2026-10-02T17:00:00Z', 'Puedes escribirle hasta las 7 p. m.'], // viernes
    ['2026-10-03T17:00:00Z', 'Puedes escribirle hasta las 3 p. m.'], // sábado
  ])('%s: %s', async (instante, texto) => {
    restaurarReloj();
    fijarReloj(instante);
    const { raiz } = await montar();
    expect(textosDe(raiz)).toContain(texto);
  });
});
