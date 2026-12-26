// Mi panel del inquilino (R3-B): solo presentación de lo que da el servidor. El conteo de días y la
// agrupación usan `hoy` inyectado (día de Bogotá): nada depende de la fecha real.
import { textoHace } from '../miPanel';

describe('la última solicitud', () => {
  const AHORA = new Date('2026-10-02T17:00:00Z');

  it('"hace N días" por día de Bogotá', () => {
    expect(textoHace('2026-10-02T13:00:00Z', AHORA)).toBe('hoy');
    // 04:59 UTC del 2 = 23:59 del 1 en Bogotá: ayer.
    expect(textoHace('2026-10-02T04:59:00Z', AHORA)).toBe('ayer');
    expect(textoHace('2026-09-30T15:00:00Z', AHORA)).toBe('hace 2 días');
  });
});
