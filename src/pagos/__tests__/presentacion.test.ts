// Helpers puros de presentación de Pagos (RD5-1). Todo sale de periodo_cuenta o del estado de cuenta que
// responde el servidor: aquí no hay reloj ni cifras inventadas.
import type { EstadoPeriodoApi, PeriodoCuenta } from '../../api/contratos';
import type { PagoRespuesta } from '../../api/pagos';
import {
  avisoDeValor,
  compararReportadoEsperado,
  deudaDelContrato,
  diaMesCorto,
  enumerar,
  estadoDePiso,
  estadoEnTexto,
  fotoDeUnidad,
  fraseTrasRechazo,
  inicialDeMes,
  mesCorto,
  mesDelPeriodo,
  mesesRecientes,
  primerNombre,
  selloDePeriodo,
  siguienteEnCola,
  textoPeriodoDeRechazado,
  titularCuaderno,
  ventanaDelMes,
  ventanaDePeriodo,
} from '../presentacion';

const periodo = (mes: string, estado: EstadoPeriodoApi, aprobado = 0): PeriodoCuenta => ({
  periodo: `2026-${mes}-01T00:00:00.000Z`,
  fechaLimite: `2026-${mes}-05T00:00:00.000Z`,
  canonVigenteCentavos: 100_000_000,
  estado,
  montoAprobadoCentavos: aprobado,
});

const cuenta = (monto: number, aprobado: number, estado: EstadoPeriodoApi = 'EN_REVISION') => ({
  monto_centavos: monto,
  periodo_cuenta: {
    canon_vigente_centavos: 100_000_000,
    fecha_limite: '2026-10-05T00:00:00.000Z',
    monto_aprobado_centavos: aprobado,
    estado,
  },
});

describe('compararReportadoEsperado', () => {
  it('igual al saldo: coincide y no hay diferencia', () => {
    const c = compararReportadoEsperado(cuenta(60_000_000, 40_000_000));
    expect(c).toMatchObject({ tipo: 'igual', esperado: 60_000_000, reportado: 60_000_000 });
    expect(c.frase).toBe('El valor coincide con lo que falta del mes.');
  });

  it('menos que el saldo: dice cuánto falta y que el mes queda pagado en parte', () => {
    const c = compararReportadoEsperado(cuenta(40_000_000, 40_000_000));
    expect(c).toMatchObject({ tipo: 'falta', esperado: 60_000_000, diferencia: -20_000_000 });
    expect(c.frase).toBe('Faltan $200.000. Si apruebas, el mes queda pagado en parte.');
  });

  it('más que el saldo: dice cuánto sobra', () => {
    const c = compararReportadoEsperado(cuenta(90_000_000, 40_000_000));
    expect(c).toMatchObject({ tipo: 'sobra', diferencia: 30_000_000 });
    expect(c.frase).toBe('$300.000 de más.');
  });

  it('sin periodo_cuenta no inventa el esperado', () => {
    const c = compararReportadoEsperado({ monto_centavos: 60_000_000, periodo_cuenta: null });
    expect(c.tipo).toBe('sinPeriodo');
    expect(c.esperado).toBeNull();
    expect(c.frase).toBe('Sin datos del período');
  });

  it('el saldo nunca es negativo si ya está todo aprobado', () => {
    const c = compararReportadoEsperado(cuenta(10_000_000, 120_000_000, 'PAGADO'));
    expect(c.esperado).toBe(0);
    expect(c.tipo).toBe('sobra');
  });
});

describe('selloDePeriodo y fraseTrasRechazo (de la respuesta del servidor)', () => {
  it('PAGADO → pagado; PARCIAL → abono; el resto, ningún sello', () => {
    expect(selloDePeriodo('PAGADO')).toBe('pagado');
    expect(selloDePeriodo('PARCIAL')).toBe('abono');
    for (const otro of ['VENCIDO', 'PENDIENTE', 'EN_REVISION', undefined, null]) {
      expect(selloDePeriodo(otro)).toBeNull();
    }
  });

  it('tras rechazar: vencido o por pagar según el estado del período', () => {
    expect(fraseTrasRechazo('VENCIDO')).toBe('El mes vuelve a quedar vencido.');
    expect(fraseTrasRechazo('PENDIENTE')).toBe('El mes vuelve a quedar por pagar.');
    expect(fraseTrasRechazo('EN_REVISION')).toBe('El mes sigue en revisión por otro comprobante.');
    expect(fraseTrasRechazo('PARCIAL')).toBe('El mes sigue con un pago parcial.');
    expect(fraseTrasRechazo('PAGADO')).toBe('El mes sigue pagado.');
    expect(fraseTrasRechazo(undefined)).toBeNull();
  });
});

describe('textoPeriodoDeRechazado (pestaña Rechazados)', () => {
  const bloque = (estado: EstadoPeriodoApi) => ({
    canon_vigente_centavos: 1,
    fecha_limite: '2026-10-05T00:00:00.000Z',
    monto_aprobado_centavos: 0,
    estado,
  });
  it.each([
    ['PAGADO', 'Ya quedó pagado'],
    ['EN_REVISION', 'Envió otro, está en revisión'],
    ['VENCIDO', 'No ha enviado otro'],
    ['PENDIENTE', 'No ha enviado otro'],
    ['PARCIAL', 'No ha enviado otro'],
  ] as const)('%s → «%s»', (estado, texto) => {
    expect(textoPeriodoDeRechazado(bloque(estado))).toBe(texto);
  });
  it('sin periodo_cuenta tampoco inventa: «No ha enviado otro»', () => {
    expect(textoPeriodoDeRechazado(null)).toBe('No ha enviado otro');
  });
});

describe('titularCuaderno', () => {
  it('con mensualidades vencidas: «Debe N meses» y tono de mora', () => {
    const t = titularCuaderno([
      periodo('08', 'PAGADO', 100_000_000),
      periodo('09', 'VENCIDO'),
      periodo('10', 'VENCIDO'),
      periodo('11', 'PENDIENTE'),
    ]);
    expect(t).toEqual({ texto: 'Debe 2 meses', tono: 'mora', mesesAdeudados: 2 });
  });

  it('un mes vencido: «Debe 1 mes»; un parcial vencido también cuenta como deuda', () => {
    expect(titularCuaderno([periodo('09', 'VENCIDO')]).texto).toBe('Debe 1 mes');
    expect(titularCuaderno([periodo('09', 'PARCIAL', 50_000_000)]).texto).toBe('Debe 1 mes');
  });

  it('sin deuda y con un mes en revisión: «Diciembre en revisión»', () => {
    const t = titularCuaderno([periodo('11', 'PAGADO', 100_000_000), periodo('12', 'EN_REVISION')]);
    expect(t).toEqual({ texto: 'Diciembre en revisión', tono: 'normal', mesesAdeudados: 0 });
  });

  it('varios meses en revisión se cuentan', () => {
    expect(titularCuaderno([periodo('11', 'EN_REVISION'), periodo('12', 'EN_REVISION')]).texto).toBe(
      '2 meses en revisión',
    );
  });

  it('al día: hasta el último mes pagado, aunque falten meses por vencer', () => {
    const t = titularCuaderno([
      periodo('10', 'PAGADO', 100_000_000),
      periodo('11', 'PAGADO', 100_000_000),
      periodo('12', 'PENDIENTE'),
    ]);
    expect(t).toEqual({ texto: 'Al día hasta noviembre', tono: 'normal', mesesAdeudados: 0 });
  });

  it('no depende del orden en que llegan los períodos', () => {
    const t = titularCuaderno([
      periodo('11', 'PAGADO', 100_000_000),
      periodo('10', 'PAGADO', 100_000_000),
      periodo('12', 'PENDIENTE'),
    ]);
    expect(t.texto).toBe('Al día hasta noviembre');
  });

  it('sin ningún pago y sin deuda, o sin períodos, no inventa nada', () => {
    expect(titularCuaderno([periodo('12', 'PENDIENTE')]).texto).toBe('Aún sin pagos');
    expect(titularCuaderno([]).texto).toBe('Sin períodos todavía');
  });
});

describe('ventanas y meses', () => {
  it('cada estado del período tiene su ventana y su texto', () => {
    expect(ventanaDePeriodo('PAGADO')).toBe('pagado');
    expect(ventanaDePeriodo('EN_REVISION')).toBe('revision');
    expect(ventanaDePeriodo('PARCIAL')).toBe('parcial');
    expect(ventanaDePeriodo('PENDIENTE')).toBe('sinReportar');
    expect(ventanaDePeriodo('VENCIDO')).toBe('mora');
    expect(estadoEnTexto('PAGADO')).toBe('Pagado');
    expect(estadoEnTexto('EN_REVISION')).toBe('En revisión');
    expect(estadoEnTexto('PARCIAL')).toBe('Pago parcial');
    expect(estadoEnTexto('PENDIENTE')).toBe('Por pagar');
    expect(estadoEnTexto('VENCIDO')).toBe('Vencido');
  });

  it('mesesRecientes: los N meses más nuevos entre todos los contratos, de menor a mayor', () => {
    const a = [periodo('06', 'PAGADO'), periodo('07', 'PAGADO'), periodo('08', 'PAGADO')];
    const b = [periodo('08', 'PAGADO'), periodo('09', 'PENDIENTE')];
    expect(mesesRecientes([a, b], 3)).toEqual(['2026-07-01', '2026-08-01', '2026-09-01']);
    expect(mesesRecientes([], 6)).toEqual([]);
  });

  it('ventanaDelMes: «fuera» si el contrato no tiene ese mes', () => {
    const lista = [periodo('07', 'PAGADO'), periodo('08', 'VENCIDO')];
    expect(ventanaDelMes(lista, '2026-08-01')).toBe('mora');
    expect(ventanaDelMes(lista, '2026-09-01')).toBe('fuera');
  });

  it('inicialDeMes y mesDelPeriodo', () => {
    expect(inicialDeMes('2026-08-01')).toBe('A');
    expect(inicialDeMes('2026-12-01')).toBe('D');
    expect(mesDelPeriodo('2026-12-01T00:00:00.000Z')).toBe('diciembre');
  });
});

describe('fechas y nombres', () => {
  it('diaMesCorto: «4 dic», con el día de Bogotá', () => {
    expect(diaMesCorto('2026-12-04T15:00:00.000Z')).toBe('4 dic');
    expect(diaMesCorto('2026-12-05T02:00:00.000Z')).toBe('4 dic'); // 21:00 del 4 en Bogotá
    expect(diaMesCorto('2026-03-01')).toBe('1 mar');
  });

  it('primerNombre', () => {
    expect(primerNombre('Natalia Quintero')).toBe('Natalia');
    expect(primerNombre('  Camilo ')).toBe('Camilo');
    expect(primerNombre('')).toBe('');
  });

  it('fotoDeUnidad: solo si el detalle la trae', () => {
    expect(fotoDeUnidad({ unidad: { foto_principal_url: 'https://f.test/a.jpg' } })).toBe(
      'https://f.test/a.jpg',
    );
    expect(fotoDeUnidad({ unidad: {} })).toBeNull();
    expect(fotoDeUnidad({ unidad: { foto_principal_url: null } })).toBeNull();
    expect(fotoDeUnidad(undefined)).toBeNull();
  });
});

describe('siguienteEnCola («Comprobante N de M»)', () => {
  const cola = ['p1', 'p2', 'p3'].map((id) => ({ id })) as PagoRespuesta[];

  it('posición y siguiente en la cola', () => {
    expect(siguienteEnCola(cola, 'p1')).toMatchObject({ n: 1, m: 3, siguiente: { id: 'p2' } });
    expect(siguienteEnCola(cola, 'p3')).toMatchObject({ n: 3, m: 3, siguiente: { id: 'p1' } });
  });

  it('con un solo comprobante no hay siguiente', () => {
    expect(siguienteEnCola([cola[0]], 'p1')).toMatchObject({ n: 1, m: 1, siguiente: null });
  });

  it('si el pago ya salió de la cola (se aprobó), sigue el que quedó en su lugar', () => {
    const quedan = [cola[0], cola[2]];
    expect(siguienteEnCola(quedan, 'p2', 1)).toMatchObject({ n: null, m: 2, siguiente: { id: 'p3' } });
    expect(siguienteEnCola([cola[0]], 'p2', 1)).toMatchObject({ siguiente: { id: 'p1' } });
    expect(siguienteEnCola([], 'p2', 1)).toMatchObject({ n: null, m: 0, siguiente: null });
  });

  it('sin cola cargada todavía', () => {
    expect(siguienteEnCola(undefined, 'p1')).toMatchObject({ n: null, m: 0, siguiente: null });
  });
});

describe('avisoDeValor (v6)', () => {
  const aviso = (monto: number, aprobado = 40_000_000) =>
    avisoDeValor({ ...cuenta(monto, aprobado), periodo: '2026-10-01T00:00:00.000Z' });

  it('igual, menos y más que el saldo, y siempre recuerda mirar el banco', () => {
    expect(aviso(60_000_000)).toMatchObject({ tipo: 'correcto', titulo: 'El valor es el correcto' });
    expect(aviso(40_000_000)).toMatchObject({ tipo: 'ojo', titulo: 'Faltan $200.000' });
    expect(aviso(40_000_000).texto).toContain('octubre queda pagado en parte');
    expect(aviso(90_000_000)).toMatchObject({ tipo: 'ojo', titulo: 'Son $300.000 de más' });
    for (const monto of [40_000_000, 60_000_000, 90_000_000])
      expect(aviso(monto).texto).toContain('mira en tu banco');
  });

  it('sin datos del período no dice ninguna cifra', () => {
    const sin = avisoDeValor({
      monto_centavos: 1,
      periodo_cuenta: null,
      periodo: '2026-10-01T00:00:00.000Z',
    });
    expect(sin.tipo).toBe('ojo');
    expect(`${sin.titulo} ${sin.texto}`).not.toContain('$');
  });
});

describe('lo que debe un contrato (v6)', () => {
  it('suma VENCIDO y PARCIAL descontando los abonos, del más antiguo al más nuevo', () => {
    const deuda = deudaDelContrato([
      periodo('11', 'VENCIDO'),
      periodo('10', 'PARCIAL', 40_000_000),
      periodo('09', 'PAGADO', 100_000_000),
      periodo('12', 'PENDIENTE'),
    ]);
    expect(deuda.periodos.map((p) => p.periodo.slice(5, 7))).toEqual(['10', '11']);
    expect(deuda.totalCentavos).toBe(160_000_000);
    expect(deudaDelContrato([])).toEqual({ periodos: [], totalCentavos: 0 });
  });

  it('la etiqueta de cada persona: primero lo que debe, luego lo que hay por revisar', () => {
    expect(estadoDePiso([periodo('10', 'VENCIDO'), periodo('11', 'EN_REVISION')])).toEqual({
      texto: 'Debe 1 mes',
      tono: 'rojo',
    });
    expect(estadoDePiso([periodo('10', 'PAGADO'), periodo('11', 'EN_REVISION')])).toEqual({
      texto: 'Por revisar',
      tono: 'azul',
    });
    expect(estadoDePiso([periodo('10', 'PAGADO'), periodo('11', 'PENDIENTE')])).toEqual({
      texto: 'Al día',
      tono: null,
    });
    expect(estadoDePiso([periodo('11', 'PENDIENTE')]).texto).toBe('Aún sin pagos');
  });

  it('enumera meses y los abrevia', () => {
    expect(enumerar([])).toBe('');
    expect(enumerar(['octubre'])).toBe('octubre');
    expect(enumerar(['octubre', 'noviembre', 'diciembre'])).toBe('octubre, noviembre y diciembre');
    expect(mesCorto('2026-12-01T00:00:00.000Z')).toBe('dic');
  });
});
