// Lógica pura del recordatorio de cobro (P1-A2).
import { fechaLimiteDeMora, motivoBloqueo } from '../recordatorio';

/** El instante en que en Colombia son las `hora:minuto` de ese día. */
const bogota = (anio: number, mes: number, dia: number, hora: number) =>
  new Date(Date.UTC(anio, mes - 1, dia, hora + 5, 0));

const VIERNES_MEDIODIA = bogota(2026, 10, 2, 12);
const DOMINGO = bogota(2026, 10, 4, 12);

describe('motivoBloqueo', () => {
  it('con número, sin envío hoy y en horario: se puede', () => {
    expect(
      motivoBloqueo({ numero: '573001234567', yaEnviadoHoy: false, ahora: VIERNES_MEDIODIA }),
    ).toBeNull();
  });

  it('sin número: sin teléfono, aunque además sea domingo o ya se haya enviado', () => {
    expect(motivoBloqueo({ numero: null, yaEnviadoHoy: true, ahora: DOMINGO })).toBe(
      'sin_telefono',
    );
  });

  it('ya enviado hoy', () => {
    expect(
      motivoBloqueo({ numero: '573001234567', yaEnviadoHoy: true, ahora: VIERNES_MEDIODIA }),
    ).toBe('ya_enviado');
  });

  it('fuera de horario', () => {
    expect(motivoBloqueo({ numero: '573001234567', yaEnviadoHoy: false, ahora: DOMINGO })).toBe(
      'fuera_de_horario',
    );
  });
});

describe('fechaLimiteDeMora', () => {
  it('hoy menos los días de mora, en calendario (cruza de mes)', () => {
    expect(fechaLimiteDeMora('2026-10-02', 27)).toBe('2026-09-05');
    expect(fechaLimiteDeMora('2026-10-02', 1)).toBe('2026-10-01');
    expect(fechaLimiteDeMora('2026-03-02', 2)).toBe('2026-02-28');
  });
});
