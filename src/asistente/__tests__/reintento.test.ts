import {
  SEGUNDOS_REINTENTO_MAXIMO,
  SEGUNDOS_REINTENTO_POR_DEFECTO,
  segundosParaReintentar,
  tituloReintento,
} from '../reintento';

describe('segundosParaReintentar', () => {
  it('los valores por defecto y el tope son 5 y 60', () => {
    expect(SEGUNDOS_REINTENTO_POR_DEFECTO).toBe(5);
    expect(SEGUNDOS_REINTENTO_MAXIMO).toBe(60);
  });

  it('usa detalles.reintentar_en_segundos del servidor', () => {
    expect(segundosParaReintentar({ reintentar_en_segundos: 9 })).toBe(9);
    expect(segundosParaReintentar({ reintentar_en_segundos: 1 })).toBe(1);
    expect(segundosParaReintentar({ reintentar_en_segundos: 60 })).toBe(60);
  });

  it('si falta, son 5 segundos', () => {
    expect(segundosParaReintentar(undefined)).toBe(5);
    expect(segundosParaReintentar(null)).toBe(5);
    expect(segundosParaReintentar({})).toBe(5);
    expect(segundosParaReintentar('texto')).toBe(5);
    expect(segundosParaReintentar([9])).toBe(5);
  });

  it('un valor que no es un número positivo también cae en 5', () => {
    for (const malo of [0, -3, Number.NaN, Infinity, '12', null, true, {}]) {
      expect(segundosParaReintentar({ reintentar_en_segundos: malo })).toBe(5);
    }
  });

  it('tope máximo de 60 segundos', () => {
    expect(segundosParaReintentar({ reintentar_en_segundos: 61 })).toBe(60);
    expect(segundosParaReintentar({ reintentar_en_segundos: 3600 })).toBe(60);
  });

  it('un decimal se redondea hacia arriba (nunca se deja esperar de menos)', () => {
    expect(segundosParaReintentar({ reintentar_en_segundos: 4.2 })).toBe(5);
    expect(segundosParaReintentar({ reintentar_en_segundos: 0.4 })).toBe(1);
    expect(segundosParaReintentar({ reintentar_en_segundos: 59.01 })).toBe(60);
  });
});

describe('tituloReintento', () => {
  it('con tiempo por esperar dice cuánto; en 0 es solo "Reintentar"', () => {
    expect(tituloReintento(12)).toBe('Reintentar en 12 s');
    expect(tituloReintento(1)).toBe('Reintentar en 1 s');
    expect(tituloReintento(0)).toBe('Reintentar');
  });
});
