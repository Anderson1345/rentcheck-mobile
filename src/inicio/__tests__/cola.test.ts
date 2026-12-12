// La cola «Por hacer» del Inicio v5: qué filas salen, en qué orden y con qué texto. Las cantidades y el
// monto son los del Panel del servidor.
import { panelEjemplo } from '../../pruebas/datosPanel';
import { colaDeTareas } from '../cola';

const contrato = (contrato_id: string) => ({
  contrato_id,
  unidad: 'Apto 1',
  inmueble: 'Calle 1',
  fecha_fin: '2031-04-01',
});

const COMPLETO = panelEjemplo({
  mora: { contratos: 3, periodos: 4, total_centavos: 492_395_000 },
  pendientes: {
    comprobantes_por_validar: 2,
    mantenimientos_pendientes: 1,
    solicitudes_abiertas: { total: 6, urgentes: 1 },
    contratos_por_vencer: { cantidad: 2, contratos: [contrato('v1'), contrato('v2')] },
    incrementos_disponibles: {
      cantidad: 1,
      contratos: [
        { contrato_id: 'i9', unidad: 'Apto 2', inmueble: 'Calle 2', disponible_desde: '2031-01-01', ipc_faltante: false },
      ],
    },
    terminaciones_por_confirmar: { cantidad: 1, contratos: [contrato('t1')] },
  },
});

describe('colaDeTareas', () => {
  it('en orden: comprobantes, cobrar, arreglos, terminaciones, incrementos y por vencer', () => {
    expect(colaDeTareas(COMPLETO).map((t) => t.clave)).toEqual([
      'comprobantes',
      'cobrar',
      'solicitudes',
      'terminaciones',
      'incrementos',
      'porVencer',
    ]);
  });

  it('cada fila con su texto', () => {
    expect(colaDeTareas(COMPLETO).map((t) => [t.titulo, t.detalle, t.urgentes])).toEqual([
      ['Revisar 2 comprobantes', null, null],
      ['Cobrar', '3 contratos con saldo vencido · $ 4.923.950', null],
      ['6 arreglos abiertos', null, '1 urgente'],
      ['1 terminación por confirmar', null, null],
      ['1 incremento disponible', null, null],
      ['2 contratos vencen en 30 días', null, null],
    ]);
  });

  it('los destinos son los de siempre; Cobrar abre /cobrar', () => {
    expect(colaDeTareas(COMPLETO).map((t) => t.destino)).toEqual([
      { pathname: '/pagos-arrendador' },
      '/cobrar',
      { pathname: '/mantenimiento' },
      { pathname: '/contrato/[id]/terminacion', params: { id: 't1' } },
      { pathname: '/contrato/[id]/incremento', params: { id: 'i9' } },
      { pathname: '/contratos-arrendador' },
    ]);
  });

  it('singulares', () => {
    const cola = colaDeTareas(
      panelEjemplo({
        mora: { contratos: 1, periodos: 1, total_centavos: 100_000 },
        pendientes: {
          ...panelEjemplo().pendientes,
          comprobantes_por_validar: 1,
          solicitudes_abiertas: { total: 1, urgentes: 0 },
        },
      }),
    );
    expect(cola.map((t) => [t.titulo, t.detalle, t.urgentes])).toEqual([
      ['Revisar 1 comprobante', null, null],
      ['Cobrar', '1 contrato con saldo vencido · $ 1.000', null],
      ['1 arreglo abierto', null, null],
    ]);
  });

  it('solo las cantidades mayores que 0; sin nada, lista vacía', () => {
    expect(colaDeTareas(panelEjemplo())).toEqual([]);
  });
});
