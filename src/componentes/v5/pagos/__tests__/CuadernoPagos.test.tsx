// CuadernoPagos (RD5-1): lista de períodos del más reciente al más antiguo; cada fila se expande en el
// sitio con el detalle que dibuja quien lo usa. No hace consultas propias: sirve para los dos roles.
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';

import type { EstadoPeriodoApi, PeriodoCuenta } from '../../../../api/contratos';
import { CuadernoPagos } from '../CuadernoPagos';

jest.mock('../../../v2/useReducirMovimiento', () => ({ useReducirMovimiento: () => true }));
jest.mock(
  'react-native-safe-area-context',
  () => jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const periodo = (mes: string, estado: EstadoPeriodoApi): PeriodoCuenta => ({
  periodo: `2026-${mes}-01T00:00:00.000Z`,
  fechaLimite: `2026-${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100_000_000,
  estado,
  montoAprobadoCentavos: estado === 'PAGADO' ? 100_000_000 : 0,
});

const textos = (r: ReactTestRenderer) =>
  r.root
    .findAllByType(Text)
    .map((n) =>
      (Array.isArray(n.props.children) ? n.props.children : [n.props.children])
        .filter((c: unknown) => typeof c === 'string' || typeof c === 'number')
        .join(''),
    );

const fila = (r: ReactTestRenderer, etiquetaParcial: string) =>
  r.root.find(
    (n) =>
      typeof n.props.accessibilityLabel === 'string' &&
      n.props.accessibilityLabel.startsWith(etiquetaParcial) &&
      typeof n.props.onPress === 'function',
  );

function montar(
  periodos: PeriodoCuenta[],
  detalle: (p: PeriodoCuenta) => React.ReactNode = (p) => <Text>{`detalle ${p.estado}`}</Text>,
) {
  let r!: ReactTestRenderer;
  act(() => {
    r = create(<CuadernoPagos periodos={periodos} detalle={detalle} />);
  });
  return r;
}

describe('CuadernoPagos', () => {
  const periodos = [
    periodo('09', 'PAGADO'),
    periodo('11', 'EN_REVISION'),
    periodo('10', 'VENCIDO'),
  ];

  it('título «Cuaderno de pagos» y los períodos del más reciente al más antiguo', () => {
    const r = montar(periodos);
    const t = textos(r);
    expect(t).toContain('Cuaderno de pagos');
    const meses = ['Noviembre de 2026', 'Octubre de 2026', 'Septiembre de 2026'];
    const posiciones = meses.map((m) => t.indexOf(m));
    expect(posiciones.every((i) => i >= 0)).toBe(true);
    expect([...posiciones].sort((a, b) => a - b)).toEqual(posiciones);
  });

  it('cada fila dice mes, estado en palabras y monto del período', () => {
    const t = textos(montar(periodos));
    expect(t).toEqual(
      expect.arrayContaining(['En revisión', 'Vencido', 'Pagado', '$ 1.000.000']),
    );
  });

  it('empieza colapsada: sin detalle, y el estado accesible dice expanded:false', () => {
    const r = montar(periodos);
    expect(textos(r).some((x) => x.startsWith('detalle'))).toBe(false);
    expect(fila(r, 'Noviembre de 2026').props.accessibilityState).toMatchObject({ expanded: false });
  });

  it('tocar una fila la expande (expanded:true) y vuelve a tocarla la colapsa', () => {
    const r = montar(periodos);
    act(() => fila(r, 'Noviembre de 2026').props.onPress());
    expect(textos(r)).toContain('detalle EN_REVISION');
    expect(fila(r, 'Noviembre de 2026').props.accessibilityState).toMatchObject({ expanded: true });
    act(() => fila(r, 'Noviembre de 2026').props.onPress());
    expect(textos(r)).not.toContain('detalle EN_REVISION');
    expect(fila(r, 'Noviembre de 2026').props.accessibilityState).toMatchObject({ expanded: false });
  });

  it('un solo mes abierto a la vez', () => {
    const r = montar(periodos);
    act(() => fila(r, 'Noviembre de 2026').props.onPress());
    act(() => fila(r, 'Octubre de 2026').props.onPress());
    expect(textos(r)).toContain('detalle VENCIDO');
    expect(textos(r)).not.toContain('detalle EN_REVISION');
  });

  it('si quien lo usa no da detalle para un período, esa fila no se expande', () => {
    const r = montar(periodos, (p) => (p.estado === 'PAGADO' ? <Text>recibo</Text> : null));
    const filas = r.root.findAll(
      (n) =>
        typeof n.type === 'string' &&
        typeof n.props.accessibilityLabel === 'string' &&
        n.props.accessibilityLabel.startsWith('Noviembre de 2026'),
    );
    expect(filas.every((n) => n.props.accessibilityState?.expanded === undefined)).toBe(true);
    expect(fila(r, 'Septiembre de 2026').props.accessibilityState).toMatchObject({ expanded: false });
  });

  it('no hace consultas propias: dibuja con solo recibir los períodos (sin proveedor de datos)', () => {
    // Si usara useQuery, esto lanzaría por falta de QueryClientProvider.
    expect(() => montar(periodos)).not.toThrow();
  });

  it('sin períodos: estado vacío que explica qué verá aquí', () => {
    const t = textos(montar([]));
    expect(t).toContain('Este contrato aún no tiene períodos');
    expect(t).toContain(
      'Cuando el contrato tenga períodos de pago, verás aquí cada mes con su monto, su fecha límite y su estado.',
    );
  });
});
