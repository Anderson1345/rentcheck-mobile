import { centrosTroquel, PASO_TROQUEL, RADIO_TROQUEL, trazoTroquel } from '../troquel';

describe('geometría del troquel', () => {
  it('usa los círculos del diseño: 5 px de radio cada 14 px', () => {
    expect(RADIO_TROQUEL).toBe(5);
    expect(PASO_TROQUEL).toBe(14);
  });

  it('un círculo en el centro de cada tramo de 14 px', () => {
    expect(centrosTroquel(70)).toEqual([7, 21, 35, 49, 63]);
  });

  it('reparte el sobrante a los dos lados para que quede simétrico', () => {
    expect(centrosTroquel(80)).toEqual([12, 26, 40, 54, 68]);
  });

  it('sin ancho suficiente no hay círculos', () => {
    expect(centrosTroquel(0)).toEqual([]);
    expect(centrosTroquel(13)).toEqual([]);
  });

  it('el trazo muerde el borde de arriba (de izquierda a derecha) y el de abajo (de vuelta)', () => {
    expect(trazoTroquel(28, 50)).toBe(
      'M0 0' +
        'L2 0A5 5 0 0 0 12 0' +
        'L16 0A5 5 0 0 0 26 0' +
        'L28 0L28 50' +
        'L26 50A5 5 0 0 0 16 50' +
        'L12 50A5 5 0 0 0 2 50' +
        'L0 50Z',
    );
  });

  it('sin círculos queda un rectángulo', () => {
    expect(trazoTroquel(10, 20)).toBe('M0 0L10 0L10 20L0 20Z');
  });

  it('con medidas nulas no hay trazo', () => {
    expect(trazoTroquel(0, 40)).toBe('');
    expect(trazoTroquel(40, 0)).toBe('');
  });
});
