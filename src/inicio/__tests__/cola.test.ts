// La cola «Hoy te toca» del Inicio: qué filas salen, en qué orden y con qué texto. Las cantidades y el
// monto son los del Panel del servidor.
import { morosoEjemplo, panelEjemplo } from '../../pruebas/datosPanel';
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
      ['Revisar 2 pagos', null, null],
      ['Cobrar 3 arriendos', 'Te deben $4.923.950', null],
      ['Ver 6 arreglos', null, 'Hay 1 urgente'],
      ['1 terminación por confirmar', null, null],
      ['Subir 1 arriendo', 'Ya pasaron 12 meses', null],
      ['2 contratos terminan pronto', 'En los próximos 30 días', null],
    ]);
  });

  it('los destinos son los de siempre; con varios contratos atrasados, Cobrar abre Pagos', () => {
    expect(colaDeTareas(COMPLETO).map((t) => t.destino)).toEqual([
      { pathname: '/pagos-arrendador' },
      { pathname: '/pagos-arrendador' },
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
      ['Revisar 1 pago', null, null],
      ['Cobrar 1 arriendo', 'Te deben $1.000', null],
      ['Ver 1 arreglo', null, null],
    ]);
  });

  it('con un solo contrato atrasado, Cobrar abre su mensaje', () => {
    const [cobrar] = colaDeTareas(
      panelEjemplo({
        mora: { contratos: 1, periodos: 1, total_centavos: 100_000 },
        morosos: [morosoEjemplo({ contrato_id: 'c7' })],
      }),
    );
    expect(cobrar.destino).toEqual({ pathname: '/cobrar', params: { contratoId: 'c7' } });
  });

  it('solo las cantidades mayores que 0; sin nada, lista vacía', () => {
    expect(colaDeTareas(panelEjemplo())).toEqual([]);
  });
});

describe('lo que alguien dijo y espera respuesta', () => {
  const lugar = { contrato_id: 'c1', unidad: 'Apto 1', inmueble: 'Calle 1' };
  const recibo = { ...lugar, factura_id: 'r1', servicio: 'AGUA' as const, mes: '2031-01', parte_id: 'p1' };
  const con = (cantidad: number) =>
    colaDeTareas({
      ...COMPLETO,
      pendientes: {
        ...COMPLETO.pendientes,
        desacuerdos_abiertos: {
          cantidad,
          elementos: [
            {
              ...lugar,
              desacuerdo_id: 'd1',
              pago_id: 'g1',
              tipo: 'NO_LO_ENTREGUE',
              abierto_en: '2031-01-01T00:00:00.000Z',
            },
          ],
        },
        reclamos_de_partes: {
          cantidad,
          elementos: [
            { ...recibo, reclamo_id: 'x1', motivo: 'OTRO', creado_en: '2031-01-01T00:00:00.000Z' },
          ],
        },
        partes_por_confirmar: {
          cantidad,
          elementos: [
            { ...recibo, dicho_centavos: 100, dicha_en: '2031-01-01T00:00:00.000Z' },
          ],
        },
        servicios_por_confirmar: {
          cantidad,
          elementos: [
            {
              ...lugar,
              factura_id: 'r2',
              servicio: 'LUZ',
              mes: '2031-01',
              valor_centavos: 100,
              pagada_en: '2031-01-01',
            },
          ],
        },
      },
    });

  it('va después de los pagos por revisar y antes de cobrar; con uno, directo a esa cosa', () => {
    const cola = con(1);
    expect(cola.slice(0, 6).map((t) => t.clave)).toEqual([
      'comprobantes',
      'desacuerdos',
      'reclamos',
      'partes',
      'servicios',
      'cobrar',
    ]);
    expect(cola.slice(1, 5).map((t) => [t.titulo, t.destino])).toEqual([
      ['Aclarar 1 desacuerdo', { pathname: '/pago/[id]', params: { id: 'g1' } }],
      [
        'Responder 1 reclamo',
        { pathname: '/recibo-compartido/[id]/reclamo', params: { id: 'r1', reclamoId: 'x1' } },
      ],
      [
        'Confirmar 1 parte de un recibo',
        { pathname: '/recibo-compartido/[id]/parte', params: { id: 'r1', contratoId: 'c1' } },
      ],
      [
        'Confirmar 1 servicio',
        {
          pathname: '/contrato/[id]/servicio',
          params: { id: 'c1', servicio: 'LUZ', mes: '2031-01' },
        },
      ],
    ]);
  });

  it('con varios abre Pagos, donde están todos; en cero o con un servidor viejo no sale', () => {
    expect(con(2).slice(1, 5).map((t) => t.destino)).toEqual(
      Array(4).fill({ pathname: '/pagos-arrendador' }),
    );
    expect(con(0)).toEqual(colaDeTareas(COMPLETO));
  });

  it('un contrato que ya sale en «Decidir» no se repite en «terminan pronto»', () => {
    const porVencer = (ids: string[]) =>
      colaDeTareas(COMPLETO, new Set(ids)).find((t) => t.clave === 'porVencer')?.titulo;
    expect(porVencer(['v1'])).toBe('1 contrato termina pronto');
    expect(porVencer(['v1', 'v2'])).toBeUndefined();
    expect(porVencer(['otro'])).toBe('2 contratos terminan pronto');
  });
});
