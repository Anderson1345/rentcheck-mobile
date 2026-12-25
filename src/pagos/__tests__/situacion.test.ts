import type { EstadoPagoApi, SituacionPago } from '../../api/pagos';
import { aspectoDePago, queCubre, situacionDe, textoMedio, tituloDeLoQueCubre } from '../situacion';

const ESTADOS: Record<EstadoPagoApi, SituacionPago> = {
  PENDIENTE: 'POR_CONFIRMAR',
  APROBADO: 'CONFIRMADO',
  RECHAZADO: 'NO_APROBADO',
  REEMPLAZADO: 'REEMPLAZADO',
  ANULADO: 'ANULADO',
};

describe('cómo está un pago', () => {
  it('manda `situacion`: un pago aprobado en desacuerdo no se dice aprobado', () => {
    const pago = { estado: 'APROBADO', situacion: 'EN_DESACUERDO' } as const;
    expect(situacionDe(pago)).toBe('EN_DESACUERDO');
    expect(aspectoDePago(pago).inquilino).toBe('No coinciden');
    expect(aspectoDePago(pago).tono).toBeUndefined();
  });

  it.each(Object.entries(ESTADOS))('servidor viejo, %s: se deduce %s', (estado, situacion) => {
    expect(situacionDe({ estado: estado as EstadoPagoApi })).toBe(situacion);
  });

  it.each([
    { estado: 'APROBADO', situacion: 'EN_OTRO_PLANETA' },
    { estado: 'NUEVO' },
  ])('un valor desconocido no se cae ni se da por pagado: %j', (pago) => {
    const aspecto = aspectoDePago(pago as never);
    expect(aspecto.inquilino).toBe('Pago');
    expect(aspecto.tono).toBeUndefined();
  });

  it('un abono al saldo de antes no nombra un mes', () => {
    const saldo = { concepto: 'SALDO_ANTERIOR', periodo: '2026-11-01T00:00:00.000Z' } as const;
    expect(queCubre(saldo)).toBe('el saldo de antes');
    expect(tituloDeLoQueCubre(saldo)).toBe('Saldo de antes');
    expect(tituloDeLoQueCubre({ periodo: '2026-11-01T00:00:00.000Z' })).toBe('Noviembre');
  });

  it('el medio se nombra solo si se sabe', () => {
    expect(textoMedio('EFECTIVO')).toBe('Efectivo');
    expect(textoMedio(null)).toBeNull();
    expect(textoMedio('TRUEQUE' as never)).toBeNull();
  });
});
