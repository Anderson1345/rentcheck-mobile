// Textos y estado local de Cobrar v5: el tope de la lista, los meses vencidos y «Sigue» al volver.
import type { PeriodoCuenta } from '../../api/contratos';
import {
  abrioWhatsApp,
  marcaDeFila,
  mesesVencidos,
  RECORRIDO_INICIAL,
  siguientePorCobrar,
  textoAtraso,
  textoContratosVencidos,
  textoTope,
  volvio,
} from '../cobrar';

describe('textos', () => {
  it('cuenta contratos, no personas', () => {
    expect(textoContratosVencidos(1)).toBe('1 contrato con saldo vencido');
    expect(textoContratosVencidos(12)).toBe('12 contratos con saldo vencido');
  });

  it('avisa del tope solo si hay más contratos que filas', () => {
    expect(textoTope(12, 10)).toBe('Se muestran los 10 que más deben');
    expect(textoTope(10, 10)).toBeNull();
    expect(textoTope(3, 3)).toBeNull();
  });

  it('meses y días de mora', () => {
    expect(textoAtraso(1, 1)).toBe('1 mes · 1 día de mora');
    expect(textoAtraso(2, 49)).toBe('2 meses · 49 días de mora');
  });
});

const periodo = (mes: string, estado: PeriodoCuenta['estado']): PeriodoCuenta => ({
  periodo: `${mes}-01T00:00:00.000Z`,
  fechaLimite: `${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100,
  estado,
  montoAprobadoCentavos: 0,
});

describe('mesesVencidos', () => {
  it('solo VENCIDO y PARCIAL, del más antiguo al más nuevo; el año solo si no es el actual', () => {
    expect(
      mesesVencidos(
        [
          periodo('2026-10', 'EN_REVISION'),
          periodo('2026-09', 'PARCIAL'),
          periodo('2025-12', 'VENCIDO'),
          periodo('2026-08', 'PAGADO'),
          periodo('2026-11', 'PENDIENTE'),
        ],
        2026,
      ).map((m) => [m.etiqueta, m.ventana]),
    ).toEqual([
      ['Diciembre 2025', 'mora'],
      ['Septiembre', 'parcial'],
    ]);
  });
});

describe('«Abierto en WhatsApp» y «Sigue»', () => {
  const ids = ['a', 'b', 'c'];
  const marcas = (r: typeof RECORRIDO_INICIAL) => ids.map((id) => marcaDeFila(r, ids, id));

  it('antes de volver no marca nada', () => {
    expect(marcas(abrioWhatsApp(RECORRIDO_INICIAL, 'a'))).toEqual([null, null, null]);
  });

  it('al volver: esa fila queda abierta y la siguiente es «Sigue»', () => {
    const r = volvio(abrioWhatsApp(RECORRIDO_INICIAL, 'a'));
    expect(marcas(r)).toEqual(['abierto', 'sigue', null]);
  });

  it('volver sin haber escrito no cambia nada', () => {
    expect(volvio(RECORRIDO_INICIAL)).toBe(RECORRIDO_INICIAL);
  });

  it('salta las ya abiertas y, al final, sigue la primera que falte', () => {
    let r = volvio(abrioWhatsApp(RECORRIDO_INICIAL, 'b'));
    expect(marcas(r)).toEqual([null, 'abierto', 'sigue']);
    r = volvio(abrioWhatsApp(r, 'c'));
    expect(marcas(r)).toEqual(['sigue', 'abierto', 'abierto']);
    r = volvio(abrioWhatsApp(r, 'a'));
    expect(marcas(r)).toEqual(['abierto', 'abierto', 'abierto']);
  });
});

describe('siguientePorCobrar', () => {
  const abierto = (...ids: string[]) =>
    ids.reduce((r, id) => volvio(abrioWhatsApp(r, id)), RECORRIDO_INICIAL);

  it('el de abajo; al final de la lista vuelve a empezar por arriba', () => {
    expect(siguientePorCobrar(RECORRIDO_INICIAL, ['a', 'b', 'c'], 'a')).toBe('b');
    expect(siguientePorCobrar(RECORRIDO_INICIAL, ['a', 'b', 'c'], 'c')).toBe('a');
  });

  it('se salta los que ya se abrieron, y sin nadie más no hay siguiente', () => {
    expect(siguientePorCobrar(abierto('a', 'b'), ['a', 'b', 'c'], 'a')).toBe('c');
    expect(siguientePorCobrar(abierto('a', 'b', 'c'), ['a', 'b', 'c'], 'c')).toBeNull();
    expect(siguientePorCobrar(RECORRIDO_INICIAL, ['a'], 'a')).toBeNull();
  });
});
