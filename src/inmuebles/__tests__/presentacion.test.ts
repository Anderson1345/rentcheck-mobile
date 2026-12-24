import { inmuebleEjemplo, unidadEjemplo } from '../../pruebas/datosInmuebles';
import { morosoEjemplo, panelEjemplo, unidadOcupacion } from '../../pruebas/datosPanel';
import {
  conteosDeFiltros,
  enMoraDe,
  filtrarInmuebles,
  fraseDeQuien,
  libresDe,
  porNombre,
  resumenDeLista,
  senalDeInmueble,
  senalDeUnidad,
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

  it('un pago por revisar también es un pendiente', () => {
    const porRevisar = new Set(['b1']);
    expect(filtrarInmuebles([A, B, C], PANEL, 'PENDIENTES', porRevisar).map((i) => i.id)).toEqual([
      'A',
      'B',
    ]);
    expect(conteosDeFiltros([A, B, C], PANEL, porRevisar).PENDIENTES).toBe(2);
  });
});

describe('textos', () => {
  it('resumen de la lista, con y sin Panel; sin libres no se nombran', () => {
    expect(resumenDeLista([A, B, C], PANEL)).toBe('3 inmuebles, 4 unidades, 1 libre');
    expect(resumenDeLista([B], PANEL)).toBe('1 inmueble, 1 unidad');
    expect(resumenDeLista([A, B, C], undefined)).toBe('3 inmuebles, 4 unidades');
  });

  it('subtítulo: cuántas unidades o, si es una sola, qué es', () => {
    expect(subtituloDeInmueble(A)).toBe('Bogotá, 2 unidades');
    expect(
      subtituloDeInmueble({ ciudad: 'Medellín', unidades: [unidadEjemplo({ tipo: 'CASA' })] }),
    ).toBe('Medellín, casa');
    expect(subtituloDeInmueble({ ciudad: 'Cali', unidades: [] })).toBe('Cali, sin unidades todavía');
  });

  it('quién está ahí, según lo que sea la unidad', () => {
    expect(fraseDeQuien({ tipo: 'CASA', uso_permitido: 'RESIDENCIAL' }, 'Ana Díaz')).toBe(
      'Aquí vive Ana Díaz',
    );
    expect(fraseDeQuien({ tipo: 'LOCAL', uso_permitido: 'COMERCIAL' }, 'Ana Díaz')).toBe(
      'Aquí trabaja Ana Díaz',
    );
    expect(fraseDeQuien({ tipo: 'PARQUEADERO', uso_permitido: 'COMERCIAL' }, 'Ana Díaz')).toBe(
      'Lo usa Ana Díaz',
    );
  });

  it('por nombre: los números van en orden', () => {
    const lista = ['Apto 10', 'Apto 2', 'Local'].map((nombre) => ({
      unidad: unidadEjemplo({ nombre }),
      estado: null,
    }));
    expect(lista.sort(porNombre).map((u) => u.unidad.nombre)).toEqual([
      'Apto 2',
      'Apto 10',
      'Local',
    ]);
  });
});

describe('señales con palabras', () => {
  const unidad = unidadEjemplo({ id: 'u1' });
  const otra = unidadEjemplo({ id: 'u2' });
  const nadie = new Set<string>();
  const base = morosoEjemplo();
  const debe = (periodos: number) =>
    panelEjemplo({ morosos: [{ ...base, periodos, unidad: { ...base.unidad, id: 'u1' } }] });

  it('la unidad: cuántos meses debe si el servidor lo dice; si no, solo que está atrasada', () => {
    const enMora = { unidad, estado: 'EN_MORA' as const };
    expect(senalDeUnidad(enMora, { panel: debe(3), porRevisar: nadie })).toEqual({
      texto: 'Debe 3 meses',
      tono: 'rojo',
    });
    expect(senalDeUnidad(enMora, { panel: debe(1), porRevisar: nadie })?.texto).toBe('Debe 1 mes');
    expect(
      senalDeUnidad(enMora, { panel: panelEjemplo({ morosos: [] }), porRevisar: nadie })?.texto,
    ).toBe('Atrasado');
  });

  it('la unidad: por revisar, por empezar, libre, al día y sin dato', () => {
    const de = (estado: 'AL_DIA' | 'PROGRAMADA' | 'LIBRE' | null, porRevisar = nadie) =>
      senalDeUnidad({ unidad, estado }, { panel: undefined, porRevisar })?.texto ?? null;
    expect(de('AL_DIA', new Set(['u1']))).toBe('Por revisar');
    expect(de('AL_DIA')).toBe('Al día');
    expect(de('PROGRAMADA')).toBe('Por empezar');
    expect(de('LIBRE')).toBe('Libre');
    expect(de(null)).toBeNull();
  });

  it('el inmueble: primero los atrasados, luego lo por revisar, luego lo libre; al día no lleva', () => {
    const datos = { panel: undefined, porRevisar: nadie };
    const de = (a: 'EN_MORA' | 'AL_DIA' | 'LIBRE' | null, b: typeof a, porRevisar = nadie) =>
      senalDeInmueble(
        [
          { unidad, estado: a },
          { unidad: otra, estado: b },
        ],
        { ...datos, porRevisar },
      )?.texto ?? null;
    expect(de('EN_MORA', 'LIBRE')).toBe('1 atrasado');
    expect(de('EN_MORA', 'EN_MORA')).toBe('2 atrasados');
    expect(de('AL_DIA', 'LIBRE', new Set(['u1']))).toBe('Por revisar');
    expect(de('AL_DIA', 'LIBRE')).toBe('1 libre');
    expect(de('AL_DIA', 'AL_DIA')).toBeNull();
    expect(de(null, null)).toBeNull();
    expect(senalDeInmueble([{ unidad, estado: 'AL_DIA' }], datos)).toBeNull();
  });
});
