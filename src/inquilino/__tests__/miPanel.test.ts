// Mi panel del inquilino (R3-B): solo presentación de lo que da el servidor. El conteo de días y la
// agrupación usan `hoy` inyectado (día de Bogotá): nada depende de la fecha real.
import {
  plazoDePago,
  textoFechaLimite,
  textoHace,
} from '../miPanel';

const HOY = '2026-10-02';

describe('plazoDePago (chip de la tarjeta del próximo pago)', () => {
  it('faltan días: advertencia hasta 5 días, información si falta más', () => {
    expect(plazoDePago('2026-10-07T00:00:00.000Z', HOY)).toEqual({
      texto: 'Faltan 5 días',
      tono: 'advertencia',
    });
    expect(plazoDePago('2026-10-03T00:00:00.000Z', HOY)).toEqual({
      texto: 'Falta 1 día',
      tono: 'advertencia',
    });
    expect(plazoDePago('2026-11-05T00:00:00.000Z', HOY)).toEqual({
      texto: 'Faltan 34 días',
      tono: 'informacion',
    });
  });

  it('el mismo día: "Vence hoy"', () => {
    expect(plazoDePago('2026-10-02T00:00:00.000Z', HOY)).toEqual({
      texto: 'Vence hoy',
      tono: 'advertencia',
    });
  });

  it('ya pasó: "Vencido hace N días" en peligro', () => {
    expect(plazoDePago('2026-09-05T00:00:00.000Z', HOY)).toEqual({
      texto: 'Vencido hace 27 días',
      tono: 'peligro',
    });
    expect(plazoDePago('2026-10-01', HOY)).toEqual({
      texto: 'Vencido hace 1 día',
      tono: 'peligro',
    });
  });
});

describe('textos de la tarjeta', () => {
  it('"Fecha límite: lunes 5 de octubre" (día calendario, sin correrlo por zona)', () => {
    expect(textoFechaLimite('2026-10-05T00:00:00.000Z')).toBe('Fecha límite: lunes 5 de octubre');
    expect(textoFechaLimite('2026-11-05')).toBe('Fecha límite: jueves 5 de noviembre');
  });
});

describe('la última solicitud', () => {
  const AHORA = new Date('2026-10-02T17:00:00Z');

  it('"hace N días" por día de Bogotá', () => {
    expect(textoHace('2026-10-02T13:00:00Z', AHORA)).toBe('hoy');
    // 04:59 UTC del 2 = 23:59 del 1 en Bogotá: ayer.
    expect(textoHace('2026-10-02T04:59:00Z', AHORA)).toBe('ayer');
    expect(textoHace('2026-09-30T15:00:00Z', AHORA)).toBe('hace 2 días');
  });
});
