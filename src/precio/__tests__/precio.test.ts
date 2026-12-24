import type { TopeCanonUnidad } from '../../api/precioSugerido';
import { precioEjemplo, precioSinDatos } from '../../pruebas/datosPrecio';
import { armarSolicitud } from '../formulario';
import {
  escalaDelPrecio,
  notasDelPrecio,
  razonesDelPrecio,
  textoTopeLegal,
} from '../presentacion';

const tope = (extra: Partial<TopeCanonUnidad>): TopeCanonUnidad => ({
  ...precioEjemplo().tope_legal,
  ...extra,
});

describe('armarSolicitud', () => {
  it('todo es opcional: sin nada escrito se manda vacía', () => {
    expect(armarSolicitud('  ', [])).toEqual({ solicitud: {} });
    expect(armarSolicitud('', [{ clave: 1, canonCentavos: null, area: ' ' }])).toEqual({
      solicitud: {},
    });
  });

  it('manda la descripción recortada y los arriendos con el dinero en centavos', () => {
    expect(
      armarSolicitud(' Remodelado ', [
        { clave: 1, canonCentavos: 170_000_000, area: '60,5' },
        { clave: 2, canonCentavos: 150_000_000, area: '' },
      ]),
    ).toEqual({
      solicitud: {
        descripcion: 'Remodelado',
        comparables: [
          { canon_centavos: 170_000_000, area_m2: 60.5 },
          { canon_centavos: 150_000_000 },
        ],
      },
    });
  });

  it('marca el renglón que tiene el problema', () => {
    const r = armarSolicitud('', [
      { clave: 7, canonCentavos: null, area: '60' },
      { clave: 8, canonCentavos: 150_000_000, area: 'grande' },
    ]);
    expect(r).toEqual({
      errores: {
        7: { canon: 'Escribe cuánto piden al mes.' },
        8: { area: 'Escribe el área en m², mayor que 0.' },
      },
    });
  });
});

describe('por qué ese precio', () => {
  it('dice con qué se comparó y qué lo sube o lo baja', () => {
    expect(razonesDelPrecio(precioEjemplo()).map((r) => [r.titulo, r.detalle])).toEqual([
      ['2 unidades tuyas', 'Cuenta 60 % en el precio'],
      ['Un arriendo que tú conoces', 'Cuenta 40 % en el precio'],
      ['Está en buen estado, remodelado', 'Suma 4 %'],
      ['Es un piso alto sin ascensor', 'Baja 2,5 %'],
    ]);
  });

  it('un código que la app no conozca se ignora', () => {
    const precio = precioEjemplo({
      anclas: [],
      ajustes: [{ caracteristica: 'VISTA_AL_MAR' as never, porcentaje: 9 }],
      advertencias: ['ALGO_NUEVO' as never],
    });
    expect(razonesDelPrecio(precio)).toEqual([]);
    expect(notasDelPrecio(precio, false)).toEqual(['Hay algunos datos para comparar.']);
  });

  it('avisa si no se pudo leer la descripción o si algo no se entendió', () => {
    const base = precioEjemplo();
    expect(notasDelPrecio({ ...base, ia: { usada: false } }, true).join(' ')).toContain(
      'no pudimos leer lo que contaste',
    );
    // Si no escribió nada, no hay nada que avisar.
    expect(notasDelPrecio({ ...base, ia: { usada: false } }, false).join(' ')).not.toContain(
      'lo que contaste',
    );
    expect(
      notasDelPrecio(
        { ...base, caracteristicas: { ...base.caracteristicas, no_entendido: ['mata de mango'] } },
        true,
      ),
    ).toContain('No entendimos esto: «mata de mango».');
  });
});

describe('tope legal', () => {
  it.each([
    [tope({}), 'No pasa del tope legal', undefined],
    [tope({ tope_centavos: 0 }), 'El tope legal da $0', 'Corregir el avalúo'],
    [
      tope({ advertencias: ['AVALUO_DE_ANIO_ANTERIOR'], avaluo_anio: 2024 }),
      'No pasa del tope legal',
      'Cambiar el avalúo',
    ],
    [tope({ advertencias: ['AVALUO_SIN_ANIO'] }), 'No pasa del tope legal', 'Agregar el año'],
    [
      tope({ base: 'VALOR_COMERCIAL_DECLARADO' }),
      'No pasa del tope legal',
      'Agregar el avalúo',
    ],
    [
      tope({ tope_centavos: null, advertencias: ['DATOS_DE_AVALUO_INVALIDOS'] }),
      'Revisa el avalúo del inmueble',
      'Corregir el avalúo',
    ],
    [
      tope({ aplica: false, tope_centavos: null, motivo_sin_tope: 'NO_APLICA' }),
      'Aquí no hay tope legal',
      undefined,
    ],
    [
      tope({ tope_centavos: null, motivo_sin_tope: 'SIN_AVALUO' }),
      'No sabemos cuál es el tope legal',
      'Agregar el avalúo',
    ],
    [
      tope({ tope_centavos: null, motivo_sin_tope: 'PARTE_DEL_INMUEBLE' }),
      'No podemos calcular el tope legal',
      undefined,
    ],
    [
      tope({ tope_centavos: null, motivo_sin_tope: null }),
      'No sabemos cuál es el tope legal',
      undefined,
    ],
  ])('caso %#', (dato, titulo, corregir) => {
    const texto = textoTopeLegal(dato);
    expect(texto.titulo).toBe(titulo);
    expect(texto.corregir).toBe(corregir);
  });

  it('dice el máximo en pesos y de qué año es el avalúo viejo', () => {
    expect(textoTopeLegal(tope({})).texto).toBe('El máximo para esta vivienda es $2.300.000.');
    expect(
      textoTopeLegal(tope({ advertencias: ['AVALUO_DE_ANIO_ANTERIOR'], avaluo_anio: 2024 })).texto,
    ).toContain('avalúo de 2024');
  });
});

describe('escala de la gráfica', () => {
  it('ubica todo dentro de la vía y en orden', () => {
    const e = escalaDelPrecio(precioEjemplo(), [150_000_000]);
    if (!e) throw new Error('sin escala');
    const orden = [e.parecidos[0], e.banda.desde, e.sugerido, e.banda.hasta, e.tope ?? -1];
    expect(orden).toEqual([...orden].sort((a, b) => a - b));
    expect(orden[0]).toBeGreaterThan(0);
    expect(orden[4]).toBeLessThan(100);
  });

  it('un tope muy lejano no aplasta lo demás: no se dibuja', () => {
    const lejano = precioEjemplo({ tope_legal: tope({ tope_centavos: 900_000_000 }) });
    expect(escalaDelPrecio(lejano, [])?.tope).toBeNull();
  });

  it('sin rango o sin cifra no hay gráfica', () => {
    expect(escalaDelPrecio(precioSinDatos(), [])).toBeNull();
    expect(escalaDelPrecio(precioEjemplo({ rango: null }), [])).toBeNull();
  });

  it('con todas las cifras iguales no se divide por cero', () => {
    const e = escalaDelPrecio(
      precioEjemplo({
        rango: { minimo_centavos: 185_000_000, maximo_centavos: 185_000_000 },
        tope_legal: tope({ tope_centavos: null }),
      }),
      [],
    );
    expect(e?.sugerido).toBe(50);
  });
});
