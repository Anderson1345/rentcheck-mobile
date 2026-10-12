// Festivos de Colombia (P1-A2): fijos, trasladados al lunes (Ley 51 de 1983, "Ley Emiliani") y los que
// dependen de la Pascua. Todo es aritmética de calendario: no depende del reloj ni de la zona del equipo.
import { esFestivoColombia, fechaDePascua, festivosColombia } from '../festivos';

const FESTIVOS_2026 = [
  '2026-01-01',
  '2026-01-12',
  '2026-03-23',
  '2026-04-02',
  '2026-04-03',
  '2026-05-01',
  '2026-05-18',
  '2026-06-08',
  '2026-06-15',
  '2026-06-29',
  '2026-07-20',
  '2026-08-07',
  '2026-08-17',
  '2026-10-12',
  '2026-11-02',
  '2026-11-16',
  '2026-12-08',
  '2026-12-25',
];

describe('Pascua (algoritmo de Gauss/Meeus)', () => {
  // Fechas de la tabla "Date of Easter" (Wikipedia / U.S. Naval Observatory), Pascua occidental.
  it.each([
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
    [2030, '2030-04-21'],
    [2038, '2038-04-25'],
  ])('%i → %s', (anio, esperada) => {
    expect(fechaDePascua(anio)).toBe(esperada);
  });
});

describe('festivos de Colombia 2026', () => {
  it('la lista completa, ni uno más ni uno menos', () => {
    expect(festivosColombia(2026)).toEqual(FESTIVOS_2026);
  });

  it.each(FESTIVOS_2026)('%s es festivo', (dia) => {
    expect(esFestivoColombia(dia)).toBe(true);
  });

  it('los días de origen que se trasladan al lunes NO son festivos ese día', () => {
    // 6 ene (martes) → 12 ene; 19 mar (jueves) → 23 mar; 15 ago (sábado) → 17 ago;
    // 1 nov (domingo) → 2 nov; 11 nov (miércoles) → 16 nov.
    for (const dia of ['2026-01-06', '2026-03-19', '2026-08-15', '2026-11-01', '2026-11-11']) {
      expect(esFestivoColombia(dia)).toBe(false);
    }
  });

  it('el 13 de octubre de 2026 no es festivo (el 12 es lunes y se queda)', () => {
    expect(esFestivoColombia('2026-10-13')).toBe(false);
    expect(esFestivoColombia('2026-10-12')).toBe(true);
  });

  it('un día cualquiera de entre semana no es festivo', () => {
    expect(esFestivoColombia('2026-10-02')).toBe(false);
    expect(esFestivoColombia('2026-02-17')).toBe(false);
  });
});

describe('festivos de Colombia 2025 (otro año, con la Pascua del 20 de abril)', () => {
  // San Pedro (29 jun, domingo) pasa al lunes 30 y coincide con el Sagrado Corazón: una sola fecha.
  const FESTIVOS_2025 = [
    '2025-01-01',
    '2025-01-06',
    '2025-03-24',
    '2025-04-17',
    '2025-04-18',
    '2025-05-01',
    '2025-06-02',
    '2025-06-23',
    '2025-06-30',
    '2025-07-20',
    '2025-08-07',
    '2025-08-18',
    '2025-10-13',
    '2025-11-03',
    '2025-11-17',
    '2025-12-08',
    '2025-12-25',
  ];

  it('la lista completa, sin repetidos y en orden', () => {
    expect(festivosColombia(2025)).toEqual(FESTIVOS_2025);
  });
});
