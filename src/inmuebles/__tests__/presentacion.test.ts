import { inmuebleEjemplo, unidadEjemplo } from '../../pruebas/datosInmuebles';
import { panelEjemplo, unidadOcupacion } from '../../pruebas/datosPanel';
import {
  conteosDeFiltros,
  descripcionDeFachada,
  enMoraDe,
  etiquetaCortaDeUnidad,
  filtrarInmuebles,
  libresDe,
  resumenDeLista,
  subtituloDeInmueble,
  unidadesConEstado,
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
