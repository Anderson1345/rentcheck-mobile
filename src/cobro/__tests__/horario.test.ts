// Horario de contacto de cobro (Ley 2300 de 2023): lunes a viernes de 7:00 a. m. a 7:00 p. m. (hasta las
// 18:59), sábados de 8:00 a. m. a 3:00 p. m. (hasta las 14:59); nunca domingos ni festivos. Hora de
// Colombia (UTC-5, sin horario de verano). Los instantes se construyen en UTC desde la hora de Colombia
// para que la prueba no dependa de la zona del equipo.
import { horaDeCierre, puedeContactar, TEXTO_FUERA_DE_HORARIO } from '../horario';

/** El instante en que en Colombia son las `hora:minuto` de ese día. */
const bogota = (anio: number, mes: number, dia: number, hora: number, minuto = 0) =>
  new Date(Date.UTC(anio, mes - 1, dia, hora + 5, minuto));

describe('lunes a viernes (5 al 9 de octubre de 2026)', () => {
  it('lunes 6:59 no', () => expect(puedeContactar(bogota(2026, 10, 5, 6, 59))).toBe(false));
  it('lunes 7:00 sí', () => expect(puedeContactar(bogota(2026, 10, 5, 7, 0))).toBe(true));
  it('miércoles a mediodía sí', () => expect(puedeContactar(bogota(2026, 10, 7, 12))).toBe(true));
  it('viernes 18:59 sí', () => expect(puedeContactar(bogota(2026, 10, 9, 18, 59))).toBe(true));
  it('viernes 19:00 no', () => expect(puedeContactar(bogota(2026, 10, 9, 19, 0))).toBe(false));
  it('madrugada no', () => expect(puedeContactar(bogota(2026, 10, 6, 2, 30))).toBe(false));
});

describe('sábados (3 de octubre de 2026)', () => {
  it('7:59 no', () => expect(puedeContactar(bogota(2026, 10, 3, 7, 59))).toBe(false));
  it('8:00 sí', () => expect(puedeContactar(bogota(2026, 10, 3, 8, 0))).toBe(true));
  it('14:59 sí', () => expect(puedeContactar(bogota(2026, 10, 3, 14, 59))).toBe(true));
  it('15:00 no', () => expect(puedeContactar(bogota(2026, 10, 3, 15, 0))).toBe(false));
});

describe('domingos y festivos', () => {
  it('domingo nunca, a ninguna hora', () => {
    for (const hora of [0, 7, 8, 12, 15, 18, 23]) {
      expect(puedeContactar(bogota(2026, 10, 4, hora))).toBe(false);
    }
  });

  it('un lunes festivo (12 de octubre de 2026) nunca', () => {
    for (const hora of [7, 12, 18]) expect(puedeContactar(bogota(2026, 10, 12, hora))).toBe(false);
  });

  it('un festivo entre semana (1 de mayo de 2026, viernes) nunca', () => {
    for (const hora of [7, 12, 18]) expect(puedeContactar(bogota(2026, 5, 1, hora))).toBe(false);
  });

  it('el día después de un festivo vuelve a ser hábil (13 de octubre, martes)', () => {
    expect(puedeContactar(bogota(2026, 10, 13, 9))).toBe(true);
  });
});

describe('la hora es la de Colombia, no la del equipo', () => {
  it('las 23:30 UTC del viernes son las 18:30 en Colombia: sí', () => {
    expect(puedeContactar(new Date('2026-10-09T23:30:00Z'))).toBe(true);
  });

  it('las 00:30 UTC del sábado siguen siendo viernes 19:30 en Colombia: no', () => {
    expect(puedeContactar(new Date('2026-10-10T00:30:00Z'))).toBe(false);
  });

  it('las 04:00 UTC del lunes son domingo 23:00 en Colombia: no', () => {
    expect(puedeContactar(new Date('2026-10-05T04:00:00Z'))).toBe(false);
  });
});

it('el texto de la ley', () => {
  expect(TEXTO_FUERA_DE_HORARIO).toBe(
    'Fuera del horario de contacto de la Ley 2300 de 2023 (lun–vie 7 a. m.–7 p. m., sáb 8 a. m.–3 p. m., sin domingos ni festivos).',
  );
});

describe('hasta qué hora se puede escribir', () => {
  it('entre semana hasta las 7, el sábado hasta las 3, y fuera del horario nada', () => {
    expect(horaDeCierre(bogota(2026, 10, 7, 12))).toBe('7 p. m.');
    expect(horaDeCierre(bogota(2026, 10, 3, 9))).toBe('3 p. m.');
    expect(horaDeCierre(bogota(2026, 10, 7, 20))).toBeNull();
    expect(horaDeCierre(bogota(2026, 10, 4, 12))).toBeNull();
  });
});
