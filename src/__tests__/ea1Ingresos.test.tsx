// EA1 A7: Ingresos con los últimos 12 meses del servidor y las preferencias de avisos al celular.
import { act, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer';

import AvisosArrendador from '../../app/(arrendador)/avisos-celular';
import Ingresos from '../../app/(arrendador)/ingresos';
import AvisosInquilino from '../../app/(inquilino)/mis-avisos';
import { ErrorApi, ErrorTimeout } from '../api/cliente';
import { MENSAJE_AUN_NO_DISPONIBLE } from '../api/errores';
import type { PanelArrendador } from '../api/panel';
import { porQueNoLlegan, textoDeGrupo } from '../cuenta/avisos';
import { crearToken } from '../pruebas/crearToken';
import { panelEjemplo } from '../pruebas/datosPanel';
import { navegacion } from '../pruebas/navegacion';
import { renderizarPantalla, textosDe } from '../pruebas/pantallas';
import { servidor } from '../pruebas/servidor';
import type { DatosSesion } from '../sesion/tipos';

const mockExpoGo = jest.fn(() => false);
jest.mock('expo', () => ({
  ...jest.requireActual('expo'),
  isRunningInExpoGo: () => mockExpoGo(),
}));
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

const sesion: DatosSesion = {
  token: crearToken({ id: 'a1', exp: 4_102_444_800 }),
  rol: 'arrendador',
  usuario: { id: 'a1', nombre: 'Marta Ríos', correo: 'marta@ejemplo.com' },
};

const fallo = (status: number, codigo: string | null, mensaje: string, detalles?: unknown) =>
  new ErrorApi({ status, codigo, mensaje, detalles });



const M = 100_000_000;
const MESES = Array.from({ length: 12 }, (_, i) => (i < 11 ? `2026-${String(i + 2).padStart(2, '0')}` : '2027-01'));
/** Enero de 2027: el año trae un solo mes y la ventana, los 12. */
const enero = (extra: Partial<PanelArrendador> = {}): PanelArrendador =>
  panelEjemplo({
    mes: '2027-01',
    calculado_para: '2027-01-10',
    tendencia: MESES.slice(-6).map((mes) => ({ mes, ingresos_centavos: 3 * M })),
    anio: {
      anio: 2027,
      meses: [{ mes: '2027-01', actual_centavos: 3 * M, anterior_centavos: 2 * M }],
      total_actual_centavos: 3 * M,
      total_anterior_centavos: 2 * M,
      variacion_porcentual: 50,
    },
    por_inmueble: ['i1', 'i2'].map((id, n) => ({
      inmueble_id: id,
      direccion: `Inmueble ${n + 1}`,
      ingresos_anio_centavos: (n + 1) * M,
      unidades: 1,
      ocupadas: 1,
      meses: [{ mes: '2027-01', ingresos_centavos: (n + 1) * M }],
    })),
    ultimos_12_meses: MESES.map((mes) => ({
      mes,
      actual_centavos: 3 * M,
      anterior_centavos: 2 * M,
      por_inmueble: [
        { inmueble_id: 'i1', ingresos_centavos: M },
        { inmueble_id: 'i2', ingresos_centavos: 2 * M },
      ],
    })),
    ...extra,
  });

beforeEach(() => {
  jest.clearAllMocks();
  mockExpoGo.mockReturnValue(false);
  servidor.reiniciar();
  navegacion.reiniciar({});
  servidor.cuando('GET /inmuebles', []);
});

const montar = (pantalla: React.ReactElement) => renderizarPantalla(pantalla, sesion);
const espera = () => act(async () => void (await new Promise((r) => setTimeout(r, 20))));
const nodo = (raiz: ReactTestRenderer, testID: string) =>
  raiz.root.findAll((n) => n.props.testID === testID && typeof n.props.onPress === 'function')[0];
const tocar = async (n: ReactTestInstance) => {
  await act(async () => n.props.onPress());
  await espera();
};
const barras = (raiz: ReactTestRenderer) =>
  raiz.root.findAll(
    (n) => n.props.testID === 'barra-mes' && typeof n.props.onPress === 'function',
    { deep: false },
  );
const cifra = (raiz: ReactTestRenderer) =>
  raiz.root
    .findAll((n) => typeof n.type === 'string' && n.props.accessibilityRole === 'header')
    .map((n) => n.props.accessibilityLabel as string | undefined)
    .find((e) => e !== undefined);

describe('Ingresos con los últimos 12 meses', () => {
  it('en enero abre en 12 meses; un mes del año pasado sí se compara y dice de dónde salió', async () => {
    servidor.cuando('GET /arrendadores/panel', enero());
    const { raiz } = await montar(<Ingresos />);
    await espera();
    expect(barras(raiz)).toHaveLength(12);
    expect(cifra(raiz)).toBe('En los últimos 12 meses $36.000.000');
    expect(textosDe(raiz)).toEqual(expect.arrayContaining(['feb 2026 – ene 2027', 'Por inmueble']));
    await tocar(barras(raiz)[10]);
    expect(cifra(raiz)).toBe('Diciembre de 2026 $3.000.000');
    expect(textosDe(raiz)).toEqual(
      expect.arrayContaining(['$1.000.000 más', 'De dónde salió en diciembre']),
    );
  });

  it('un inmueble se filtra aunque el rango cruce de año, sin saltar a «Este año»', async () => {
    servidor.cuando('GET /arrendadores/panel', enero());
    const { raiz } = await montar(<Ingresos />);
    await espera();
    const fila = raiz.root.findAll(
      (n) => n.props.accessibilityLabel === 'Inmueble 2, $24.000.000' && !!n.props.onPress,
    )[0];
    await tocar(fila);
    expect(cifra(raiz)).toBe('Inmueble 2. En los últimos 12 meses $24.000.000');
    await tocar(nodo(raiz, 'rango-3'));
    expect(cifra(raiz)).toBe('Inmueble 2. En los últimos 3 meses $6.000.000');
    await tocar(nodo(raiz, 'rango-anio'));
    expect(cifra(raiz)).toBe('Inmueble 2. En 2027 has recibido $2.000.000');
  });

  it('doce meses en cero no son una gráfica', async () => {
    const vacio = enero();
    servidor.cuando('GET /arrendadores/panel', {
      ...vacio,
      ultimos_12_meses: MESES.map((mes) => ({
        mes,
        actual_centavos: 0,
        anterior_centavos: 0,
        por_inmueble: [],
      })),
    });
    const { raiz } = await montar(<Ingresos />);
    await espera();
    expect(barras(raiz)).toHaveLength(0);
    expect(textosDe(raiz)).toContain('Aún no hay ingresos para mostrar');
  });

  it('un servidor viejo: sin «12 meses» y como siempre', async () => {
    servidor.cuando('GET /arrendadores/panel', enero({ ultimos_12_meses: undefined }));
    const { raiz } = await montar(<Ingresos />);
    await espera();
    expect(nodo(raiz, 'rango-12')).toBeUndefined();
    expect(barras(raiz)).toHaveLength(6);
  });
});

describe('avisos al celular', () => {
  const RUTA = '/avisos/preferencias';
  const prefs = (disponible: boolean, ...activos: [string, boolean][]) => ({
    disponible,
    preferencias: activos.map(([grupo, activo]) => ({ grupo, activo })),
  });
  const encendido = (raiz: ReactTestRenderer, grupo: string) =>
    nodo(raiz, `aviso-${grupo}`).props.accessibilityState.checked;

  it('muestra los de su rol, cambia uno al tocarlo y dice que todavía no llegan', async () => {
    let resolver: (v: unknown) => void = () => undefined;
    servidor
      .cuando(`GET ${RUTA}`, prefs(false, ['PAGOS', true], ['URGENTE', true], ['VENCIMIENTOS', false]))
      .cuando(`PATCH ${RUTA}`, () => new Promise((r) => (resolver = r)));
    const { raiz } = await montar(<AvisosArrendador />);
    await espera();
    expect(textosDe(raiz).join(' ')).toContain('RentCheck todavía no manda avisos al celular.');
    expect(encendido(raiz, 'VENCIMIENTOS')).toBe(false);
    await tocar(nodo(raiz, 'aviso-PAGOS'));
    expect(encendido(raiz, 'PAGOS')).toBe(false);
    // Otro toque mientras responde no manda nada.
    await tocar(nodo(raiz, 'aviso-PAGOS'));
    expect(servidor.hechas(`PATCH ${RUTA}`).map((l) => l.cuerpo)).toEqual([
      { preferencias: [{ grupo: 'PAGOS', activo: false }] },
    ]);
    await act(async () =>
      resolver(prefs(false, ['PAGOS', false], ['URGENTE', true], ['VENCIMIENTOS', false])),
    );
    await espera();
    expect(encendido(raiz, 'PAGOS')).toBe(false);
  });

  it('si falla vuelve a como está en el servidor y lo dice', async () => {
    servidor
      .cuando(`GET ${RUTA}`, prefs(true, ['PAGOS', true], ['GRUPO_NUEVO', true]))
      .cuando(`PATCH ${RUTA}`, new ErrorTimeout());
    const { raiz } = await montar(<AvisosInquilino />);
    await espera();
    expect(textosDe(raiz)).toContain('Otros avisos');
    await tocar(nodo(raiz, 'aviso-PAGOS'));
    expect(encendido(raiz, 'PAGOS')).toBe(true);
    expect(servidor.hechas(`GET ${RUTA}`).length).toBeGreaterThan(1);
    expect(raiz.root.findAll((n) => n.props.accessibilityRole === 'alert').length).toBeGreaterThan(0);
  });

  it('en Expo Go lo dice; servidor viejo también', async () => {
    mockExpoGo.mockReturnValue(true);
    servidor.cuando(`GET ${RUTA}`, prefs(true, ['PAGOS', true]));
    const { raiz } = await montar(<AvisosInquilino />);
    await espera();
    expect(textosDe(raiz).join(' ')).toContain('Expo Go no los recibe');
    await act(async () => raiz.unmount());
    servidor.cuando(`GET ${RUTA}`, fallo(404, null, `Cannot GET ${RUTA}`));
    const viejo = await montar(<AvisosArrendador />);
    await espera();
    expect(textosDe(viejo.raiz)).toContain(MENSAJE_AUN_NO_DISPONIBLE);
  });

  it('mientras la app no registre el celular, nunca se promete que llegan', () => {
    expect(porQueNoLlegan(true, false)).not.toBeNull();
    expect(textoDeGrupo('arrendador', 'PAGOS').titulo).toBe('Pagos');
  });
});
