import { contratoListaEjemplo } from '../../pruebas/datosContratos';
import { inmuebleEjemplo, unidadEjemplo } from '../../pruebas/datosInmuebles';
import { panelEjemplo, unidadOcupacion } from '../../pruebas/datosPanel';
import {
  conteosDeFiltros,
  contratoDeUnidad,
  descripcionDeFachada,
  enMoraDe,
  etiquetaCortaDeUnidad,
  filtrarInmuebles,
  libresDe,
  lineaDeEstadoInmueble,
  morosoDeUnidad,
  resumenDeLista,
  subtituloDeInmueble,
  unidadesConEstado,
  ventanaDeEstado,
} from '../presentacion';

const A = inmuebleEjemplo({
  id: 'A',
  direccion: 'Calle A 1',
  unidades: [unidadEjemplo({ id: 'a1' }), unidadEjemplo({ id: 'a2' })],
});
const B = inmuebleEjemplo({ id: 'B', unidades: [unidadEjemplo({ id: 'b1' })] });
const C = inmuebleEjemplo({ id: 'C', unidades: [unidadEjemplo({ id: 'c1' })] });
const PANEL = panelEjemplo({
  ocupacion: {
    unidades: 4,
    ocupadas: 3,
    libres: 1,
    con_contrato_programado: 0,
    porcentaje: 75,
    unidades_detalle: [
      unidadOcupacion('a1', 'A', 'EN_MORA'),
      unidadOcupacion('a2', 'A', 'AL_DIA'),
      unidadOcupacion('b1', 'B', 'AL_DIA'),
      unidadOcupacion('c1', 'C', 'PROGRAMADA'),
    ],
  },
});

describe('ventanaDeEstado', () => {
  it('ámbar al día, brasa en mora, apagada libre, programada o sin dato', () => {
    expect(ventanaDeEstado('AL_DIA')).toBe('pagado');
    expect(ventanaDeEstado('EN_MORA')).toBe('mora');
    expect(ventanaDeEstado('LIBRE')).toBe('libre');
    expect(ventanaDeEstado('PROGRAMADA')).toBe('libre');
    expect(ventanaDeEstado(null)).toBe('libre');
  });
});

describe('unidadesConEstado y conteos', () => {
  it('une cada unidad con su estado del Panel; sin Panel, estado null', () => {
    expect(unidadesConEstado(A, PANEL).map((u) => u.estado)).toEqual(['EN_MORA', 'AL_DIA']);
    expect(unidadesConEstado(A, undefined).map((u) => u.estado)).toEqual([null, null]);
  });

  it('cuenta las unidades en mora y las libres (la programada cuenta como libre)', () => {
    const lista = unidadesConEstado(A, PANEL);
    expect(enMoraDe(lista)).toBe(1);
    expect(libresDe(lista)).toBe(0);
    expect(libresDe(unidadesConEstado(C, PANEL))).toBe(1);
  });
});

describe('lineaDeEstadoInmueble', () => {
  it('mora en alerta; al día con ocupadas; libre; sin Panel nada', () => {
    expect(lineaDeEstadoInmueble(unidadesConEstado(A, PANEL))).toEqual({
      texto: '1 en mora',
      alerta: true,
    });
    expect(lineaDeEstadoInmueble(unidadesConEstado(B, PANEL))).toEqual({
      texto: 'Al día · 1 ocupada',
      alerta: false,
    });
    expect(lineaDeEstadoInmueble(unidadesConEstado(C, PANEL))).toEqual({
      texto: 'Libre',
      alerta: false,
    });
    expect(lineaDeEstadoInmueble(unidadesConEstado(A, undefined))).toBeNull();
    expect(lineaDeEstadoInmueble([])).toBeNull();
  });
});

describe('filtros de la lista', () => {
  it('Todos, Con pendientes (mora) y Libres, con sus conteos', () => {
    const todos = [A, B, C];
    expect(filtrarInmuebles(todos, PANEL, 'TODOS')).toHaveLength(3);
    expect(filtrarInmuebles(todos, PANEL, 'PENDIENTES').map((i) => i.id)).toEqual(['A']);
    expect(filtrarInmuebles(todos, PANEL, 'LIBRES').map((i) => i.id)).toEqual(['C']);
    expect(conteosDeFiltros(todos, PANEL)).toEqual({ TODOS: 3, PENDIENTES: 1, LIBRES: 1 });
  });
});

describe('textos', () => {
  it('resumen de la lista, con y sin Panel', () => {
    expect(resumenDeLista([A, B, C], PANEL)).toBe('3 inmuebles · 4 unidades · 1 libre');
    expect(resumenDeLista([B], PANEL)).toBe('1 inmueble · 1 unidad · 0 libres');
    expect(resumenDeLista([A, B, C], undefined)).toBe('3 inmuebles · 4 unidades');
  });

  it('subtítulo y descripción para el lector', () => {
    expect(subtituloDeInmueble(A)).toBe('Bogotá · 2 unidades');
    expect(descripcionDeFachada('Calle A 1', unidadesConEstado(A, PANEL))).toBe(
      'Calle A 1: 1 al día, 1 en mora',
    );
    expect(descripcionDeFachada('Calle A 1', unidadesConEstado(A, undefined))).toBe(
      'Calle A 1: 2 unidades',
    );
  });

  it('etiqueta corta de la ventana: el número o las iniciales', () => {
    expect(etiquetaCortaDeUnidad('Apto 301')).toBe('301');
    expect(etiquetaCortaDeUnidad('Local 12B')).toBe('12B');
    expect(etiquetaCortaDeUnidad('Unidad principal')).toBe('UP');
    expect(etiquetaCortaDeUnidad('')).toBe('·');
  });
});

describe('contrato y moroso de una unidad', () => {
  it('prefiere el contrato activo; si no, el programado; si no, null', () => {
    const activo = contratoListaEjemplo({ id: 'c1', unidad_id: 'a1', estado: 'ACTIVO' });
    const programado = contratoListaEjemplo({ id: 'c2', unidad_id: 'a2', estado: 'PROGRAMADO' });
    const cerrado = contratoListaEjemplo({ id: 'c3', unidad_id: 'b1', estado: 'VENCIDO' });
    expect(contratoDeUnidad([cerrado, programado, activo], 'a1')?.id).toBe('c1');
    expect(contratoDeUnidad([cerrado, programado, activo], 'a2')?.id).toBe('c2');
    expect(contratoDeUnidad([cerrado, programado, activo], 'b1')).toBeNull();
    expect(contratoDeUnidad(undefined, 'a1')).toBeNull();
  });

  it('el moroso sale del Panel por unidad', () => {
    const conMora = panelEjemplo({
      morosos: [
        {
          contrato_id: 'c1',
          unidad: { id: 'a1', nombre: 'Apto 1' },
          inmueble: { id: 'A', direccion: 'Calle A 1' },
          inquilino: null,
          periodos: 1,
          monto_centavos: 100,
          dias_mora: 3,
          telefono: null,
          periodos_detalle: [],
          periodo_mas_antiguo: '2031-02-01',
        },
      ],
    });
    expect(morosoDeUnidad(conMora, 'a1')?.contrato_id).toBe('c1');
    expect(morosoDeUnidad(conMora, 'zz')).toBeNull();
    expect(morosoDeUnidad(undefined, 'a1')).toBeNull();
  });
});
