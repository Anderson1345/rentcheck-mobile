import { cualDia, cuandoEs, diaCompleto, diaCorto, diaDe, horaDe, horaEnPalabras, instanteDe } from '../horas';
import { diasSugeridos, horariosPuestos, mismosHorarios, porDias, porQueNoSePuede, rangoDeDias } from '../horarios';
import { enlaceDeCalendario, enlaceDeMapas } from '../salidas';

const plano = (t: string) => t.replace(/\u00a0/g, ' ');

it('siempre en hora de Bogotá, también a las 7 p. m., que son las 00:00 UTC del otro día', () => {
  const siete = '2026-12-27T00:00:00.000Z';
  expect(diaDe(siete)).toBe('2026-12-26');
  expect(plano(cuandoEs(siete))).toBe('sábado 26 de diciembre, 7:00 p. m.');
  expect(instanteDe('2026-12-26', '19:00')).toBe(siete);
  expect(['00:05', '9:00', '12:00', '15:30'].map((h) => plano(horaEnPalabras(h)))).toEqual(['12:05 a. m.', '9:00 a. m.', '12:00 p. m.', '3:30 p. m.']);
  expect(plano(horaDe('2026-12-26T15:00:00Z'))).toBe('10:00 a. m.');
  expect(diaCompleto('2026-12-26')).toBe('Sábado 26 de diciembre');
  expect(plano(diaCorto('2026-12-05'))).toBe('sábado 5');
});

it('el día que separa los mensajes', () => {
  expect(['2026-12-26', '2026-12-25', '2026-12-20', '2025-12-20'].map((d) => cualDia(d, '2026-12-26'))).toEqual([
    'Hoy',
    'Ayer',
    'Domingo 20 de diciembre',
    '20 de diciembre de 2025',
  ]);
});

describe('los horarios que se sugieren', () => {
  // Jueves 24 de diciembre de 2026, 11:30 p. m. en Bogotá: en UTC ya es viernes.
  const ahora = Date.parse('2026-12-25T04:30:00Z');
  it('tres días desde mañana, sin domingos ni festivos', () => {
    expect(diasSugeridos(ahora)).toEqual(['2026-12-26', '2026-12-28', '2026-12-29']);
    expect(rangoDeDias(ahora)).toEqual({ desde: '2026-12-24', hasta: '2027-01-23' });
  });
  it('empiezan marcados tres, menos los que chocan', () => {
    const diez = instanteDe('2026-12-26', '10:00');
    expect(horariosPuestos(ahora, [], new Set())).toEqual([diez, instanteDe('2026-12-26', '15:00'), instanteDe('2026-12-28', '17:00')]);
    expect(horariosPuestos(ahora, [], new Set([diez]))).not.toContain(diez);
  });
  it('los de antes vuelven puestos si todavía se pueden', () => {
    const pasado = instanteDe('2026-12-24', '10:00');
    const sirve = instanteDe('2026-12-30', '11:15');
    expect(horariosPuestos(ahora, [sirve, pasado], new Set())).toEqual([sirve]);
    expect(porDias(ahora, [sirve]).map((d) => d.dia)).toEqual(['2026-12-26', '2026-12-28', '2026-12-29', '2026-12-30']);
  });
  it('de una hora en adelante y hasta 30 días', () => {
    const en = (ms: number) => new Date(ahora + ms).toISOString();
    expect(porQueNoSePuede(en(59 * 60_000), ahora)).toBe('pronto');
    expect(porQueNoSePuede(en(62 * 60_000), ahora)).toBeNull();
    expect(porQueNoSePuede(en(30 * 86_400_000 + 60_000), ahora)).toBe('lejos');
  });
  it('el mismo instante escrito de dos formas es el mismo', () => {
    expect(mismosHorarios(['2026-12-26T10:00:00-05:00'], ['2026-12-26T15:00:00.000Z'])).toBe(true);
    expect(mismosHorarios(['2026-12-26T15:00:00.000Z'], ['2026-12-26T16:00:00.000Z'])).toBe(false);
  });
});

it('a mapas va la dirección; al calendario, solo el día y la hora', () => {
  const lugar = { direccion: 'Carrera 15 # 85-32', ciudad: 'Bogotá' };
  expect(enlaceDeMapas(lugar, 'android')).toBe('geo:0,0?q=Carrera%2015%20%23%2085-32%2C%20Bogot%C3%A1');
  expect(enlaceDeMapas(lugar, 'ios')).toMatch(/^maps:/);
  expect(enlaceDeCalendario('2026-12-26T15:00:00.000Z', 'android')).toBe(`content://com.android.calendar/time/${Date.parse('2026-12-26T15:00:00Z')}`);
  expect(enlaceDeCalendario('2001-01-01T00:00:10.000Z', 'ios')).toBe('calshow:10');
});
