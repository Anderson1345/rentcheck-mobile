// Número y mensaje del recordatorio de cobro por WhatsApp (P1-A2). Dinero en centavos formateado como
// siempre; fechas en el calendario de Bogotá.
import { mensajeRecordatorio, numeroWhatsApp, urlWhatsApp } from '../whatsapp';

describe('numeroWhatsApp', () => {
  it.each([
    ['3001234567', '573001234567'],
    ['300 123 4567', '573001234567'],
    ['300-123-4567', '573001234567'],
    ['(300) 123-4567', '573001234567'],
    ['573001234567', '573001234567'],
    ['+57 300 123 4567', '573001234567'],
    ['+573001234567', '573001234567'],
    ['  3109998888  ', '573109998888'],
  ])('%s → %s', (entrada, esperado) => {
    expect(numeroWhatsApp(entrada)).toBe(esperado);
  });

  it.each([
    [''],
    ['   '],
    [null],
    [undefined],
    ['abc'],
    ['123'],
    ['2001234567'],
    ['30012345678'],
    ['5730012345'],
  ])('%p no es un número válido', (entrada) => {
    expect(numeroWhatsApp(entrada)).toBeNull();
  });
});

describe('urlWhatsApp', () => {
  it('wa.me con el mensaje codificado', () => {
    expect(urlWhatsApp('573001234567', 'Hola, ¿cómo estás? $ 1.000 & más')).toBe(
      'https://wa.me/573001234567?text=Hola%2C%20%C2%BFc%C3%B3mo%20est%C3%A1s%3F%20%24%201.000%20%26%20m%C3%A1s',
    );
  });
});

describe('mensajeRecordatorio', () => {
  const base = {
    nombreInquilino: 'Andrés Felipe Villa',
    lugar: 'Apto 501, Los Almendros',
    cantidad: 1,
    totalPendienteCentavos: 150_000_000,
    periodoMasAntiguo: '2026-09-01',
    fechaLimiteMasAntiguo: '2026-09-05',
  };

  it('un período: mes y año, monto y fecha de vencimiento', () => {
    expect(mensajeRecordatorio(base)).toBe(
      'Hola Andrés, te escribo por el arriendo de Apto 501, Los Almendros. Según mis registros, el período de septiembre de 2026 ($ 1.500.000) venció el 5 de septiembre de 2026. ¿Me confirmas cuándo podrás pagarlo? Si ya lo pagaste, envíame el comprobante desde la app. ¡Gracias!',
    );
  });

  it('varios períodos: cantidad y total pendiente en vez de un solo período', () => {
    expect(
      mensajeRecordatorio({
        ...base,
        cantidad: 3,
        totalPendienteCentavos: 420_000_000,
        periodoMasAntiguo: '2026-07-01',
        fechaLimiteMasAntiguo: '2026-07-05',
      }),
    ).toBe(
      'Hola Andrés, te escribo por el arriendo de Apto 501, Los Almendros. Según mis registros, tienes 3 períodos vencidos por un total de $ 4.200.000; el más antiguo es el de julio de 2026, que venció el 5 de julio de 2026. ¿Me confirmas cuándo podrás ponerte al día? Si ya pagaste, envíame el comprobante desde la app. ¡Gracias!',
    );
  });

  it('un nombre vacío o ausente no rompe el saludo', () => {
    expect(mensajeRecordatorio({ ...base, nombreInquilino: '' })).toMatch(/^Hola, te escribo por/);
    expect(mensajeRecordatorio({ ...base, nombreInquilino: '   ' })).toMatch(
      /^Hola, te escribo por/,
    );
    expect(mensajeRecordatorio({ ...base, nombreInquilino: null })).toMatch(
      /^Hola, te escribo por/,
    );
  });

  it('no incluye la referencia de pago ni amenazas', () => {
    const texto = mensajeRecordatorio(base);
    expect(texto).not.toMatch(/REF-/);
    expect(texto).not.toMatch(/demanda|abogado|reporte|centrales|embargo/i);
  });

  it('el día de vencimiento se toma como día calendario (medianoche UTC no retrocede)', () => {
    const texto = mensajeRecordatorio({
      ...base,
      periodoMasAntiguo: '2026-09-01T00:00:00.000Z',
      fechaLimiteMasAntiguo: '2026-09-05T00:00:00.000Z',
    });
    expect(texto).toContain('septiembre de 2026');
    expect(texto).toContain('venció el 5 de septiembre de 2026');
  });
});
