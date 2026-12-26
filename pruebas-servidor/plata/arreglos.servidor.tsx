// Quién paga un arreglo: la parte que acepta y paga quien vive ahí, y lo que pagó y se le descuenta del arriendo.
import { pedirDescuento, pedirQuitarDescuento, responderCobro } from '../../src/api/mantenimiento';
import { anotarPago, aprobarPago, reportarPago } from '../../src/api/pagos';
import { conMayuscula, mesDelPeriodo } from '../../src/pagos/presentacion';
import { archivo, elegir } from '../archivos';
import { clave, enDias, type Pareja, type Persona, pareja } from '../personas';
import { red } from '../red';
import { abrirPago, arreglo, cobroDe, cuentaDe, ENTIENDO, errorDe, escoger, mesDe, mientras, misPagos, plata, ver } from './ayudas';

/** El mes en curso todavía no se vence. */
const conMesPorVencer = () => pareja({ dia_pago: Number(enDias(5).slice(8)) });
const elCobro = (quien: Persona, id: string, cobroId: string) => ({
  pathname: quien.tipo === 'arrendador' ? '/mantenimiento/[id]/cobro' : '/solicitud/[id]/cobro',
  params: { id, cobroId },
});
/** «Diciembre de 2026 | Recibirías $700.000 | – $300.000». */
const renglon = (periodo: string, cambio: string, valor: string, conAnio: boolean) =>
  `${conMayuscula(mesDelPeriodo(periodo))}${conAnio ? ` de ${periodo.slice(0, 4)}` : ''} | ${cambio} | ${valor}`;

describe('la parte de un arreglo', () => {
  let p: Pareja;
  let id: string;
  beforeAll(async () => {
    p = await pareja();
    id = await arreglo(p, 20_000_000);
  });

  it('se propone, se acepta y se paga en dos partes, y no toca los meses', async () => {
    const { a, i } = p;
    const antes = await cuentaDe(p);
    await a.abrir(`/mantenimiento/${id}/proponer`, { deCero: true });
    expect(a.dice()).toContain('Le propones pagar $100.000');
    await a.escribir('¿Por qué se lo propones?', 'Se dañó por un golpe');
    red.cortarDespues('/cobros');
    await a.tocar('Proponérselo a Camilo');
    expect(a.valorDe('¿Por qué se lo propones?')).toBe('Se dañó por un golpe');
    // La primera sí llegó: repetir no crea otra y abre la que hay.
    await a.tocar('Proponérselo a Camilo');
    expect(errorDe('/cobros')).toMatchObject({ codigo: 'YA_HAY_UN_COBRO' });
    await a.seguir();
    expect(a.dice()).toContain('Le propusiste a Camilo pagar | $100.000 | Del arreglo | Falta que Camilo responda');
    const cobro = await cobroDe(i, id);
    await i.abrir(elCobro(i, id, cobro.id), { deCero: true });
    expect(i.dice()).toContain('Marta te propone pagar | $100.000 | Del arreglo');
    expect(i.dice()).toContain('Costó $200.000');
    await escoger(i, ENTIENDO);
    await i.tocar('Aceptar pagar $100.000');
    await i.abrir(elCobro(i, id, cobro.id));
    expect(i.dice()).toContain('Aceptaste pagar | $100.000 | Faltan $100.000');
    await i.tocar('pagar-cobro');
    await i.seguir();
    expect(i.dice()).toContain('Pagar tu parte del arreglo | Un arreglo. Faltan $100.000');
    await i.escribir('¿Cuánto pagaste?', '130000');
    elegir('comprobante.jpg');
    await i.tocar('Tomar foto');
    await i.tocar('enviar-abono');
    expect(i.dice()).toContain('Es más de lo que falta.');
    await i.escribir('¿Cuánto pagaste?', '30000');
    red.cortarDespues('POST /pagos');
    await i.tocar('enviar-abono');
    expect(i.dice()).toContain('no se repite');
    await i.tocar('enviar-abono');
    expect(i.dice()).toContain('Listo, ya lo enviaste');
    const pagos = await misPagos(p);
    expect(pagos).toHaveLength(1);
    expect(pagos[0]).toMatchObject({ concepto: 'ARREGLO', cobro_arreglo_id: cobro.id, cuota_id: null, monto_centavos: 3_000_000 });
    await abrirPago(a, p.id, pagos[0].id, { deCero: true });
    expect(a.dice()).toContain('Camilo Peña dice que pagó la parte de un arreglo por transferencia');
    await a.tocar('Sí, ya me llegó');
    await a.tocar('confirmar-aprobar');
    for (const quien of [i, a]) {
      await quien.abrir(`/${quien === a ? 'contrato' : 'mi-contrato'}/${p.id}/otros-cobros`, { deCero: true });
      expect(quien.dice()).toContain('Un arreglo | Van $30.000. Faltan $70.000');
    }
    await a.abrir({ pathname: '/me-pago', params: { contratoId: p.id, cobroId: cobro.id } });
    await escoger(a, 'En efectivo');
    await a.tocar('anotar');
    expect(a.dice()).toContain('recibo de un arreglo por $70.000');
    // Ni un mes cambió.
    expect((await cuentaDe(p)).periodos).toEqual(antes.periodos);
    await i.abrir(elCobro(i, id, cobro.id), { deCero: true });
    expect(i.dice()).toContain('Aceptaste pagar | $100.000 | Ya se pagó');
    await i.abrir({ pathname: '/mi-contrato/[id]/abonar', params: { id: p.id, cobroId: cobro.id } });
    expect(i.dice()).toContain('Ese arreglo ya no está por pagar');
  });

  it('si ya se pagó mientras tanto, lo dice; si se retira, ya no hay nada que aceptar', async () => {
    const { a, i } = p;
    const otro = await arreglo(p, 20_000_000);
    await a.abrir(`/mantenimiento/${otro}/proponer`, { deCero: true });
    await escoger(a, 'Todo');
    await a.escribir('¿Por qué se lo propones?', 'Fue por el uso');
    await a.tocar('Proponérselo a Camilo');
    const cobro = await cobroDe(i, otro);
    await i.pide(() => responderCobro('inquilino', otro, cobro.id, 'ACEPTO'));
    await i.abrir({ pathname: '/mi-contrato/[id]/abonar', params: { id: p.id, cobroId: cobro.id } }, { deCero: true });
    elegir('comprobante.jpg');
    await i.tocar('Tomar foto');
    const anotar = (monto_centavos: number) =>
      anotarPago(p.id, { monto_centavos, fecha: enDias(0), concepto: 'ARREGLO', cobro_arreglo_id: cobro.id, medio: 'EFECTIVO' }, clave());
    await mientras(i, a, () => anotar(15_000_000));
    await i.tocar('enviar-abono');
    expect(errorDe('POST /pagos')).toMatchObject({ codigo: 'SUPERA_EL_COBRO' });
    expect(i.dice()).toContain('Un arreglo. Faltan $50.000');
    expect(i.dice()).toContain('Mientras tanto se abonó algo: ahora faltan $50.000.');
    expect(i.valorDe('¿Cuánto pagaste?')).toBe('200.000');
    await i.escribir('¿Cuánto pagaste?', '50000');
    await mientras(i, a, () => anotar(5_000_000));
    await i.tocar('enviar-abono');
    expect(errorDe('POST /pagos')).toMatchObject({ codigo: 'SUPERA_EL_COBRO' });
    expect(i.dice()).toContain('Mientras tanto se pagó: ya no falta nada.');
  });
});

describe('un descuento en varios meses y dejar de descontar', () => {
  const reportar = ({ i, id }: Pareja, periodo: string, medio: 'EFECTIVO' | 'TRANSFERENCIA', montoCentavos = 10_000_000) =>
    i.pide(() => reportarPago({ contratoId: id, periodo, montoCentavos, fechaReportada: enDias(0), comprobante: archivo('comprobante.jpg'), medio, claveIdempotencia: clave() }));
  // Con el mes en curso de cada forma: el servidor quita unos meses u otros, y la app dice esos mismos antes de aceptar.
  const COMO: Record<string, (p: Pareja, periodo: string) => Promise<unknown>> = {
    'sin ningún pago': async () => undefined,
    'con un abono': ({ a, id }, periodo) =>
      a.pide(() => anotarPago(id, { monto_centavos: 10_000_000, fecha: enDias(0), periodo, medio: 'TRANSFERENCIA' }, clave())),
    'con una transferencia por revisar': (p, periodo) => reportar(p, periodo, 'TRANSFERENCIA'),
    'con un efectivo por confirmar': (p, periodo) => reportar(p, periodo, 'EFECTIVO'),
    pagado: async (p, periodo) => {
      const pago = await reportar(p, periodo, 'TRANSFERENCIA', 70_000_000);
      await p.a.pide(() => aprobarPago(pago.id));
    },
  };

  it.each(Object.keys(COMO))('el mes en curso %s', async (como) => {
    const p = await conMesPorVencer();
    const { a, i } = p;
    const id = await arreglo(p);
    const vencidos = (await cuentaDe(p)).periodos.length - 1;
    // Alcanza para los vencidos, el que está en curso y dos más.
    await i.pide(() => pedirDescuento(id, (vencidos + 3) * 30_000_000, 'Lo pagué yo', archivo('factura.jpg')));
    const cobro = await cobroDe(a, id);
    const conAnio = new Set(cobro.descuentos.map((d) => d.periodo.slice(0, 4))).size > 1;
    await a.abrir(elCobro(a, id, cobro.id), { deCero: true });
    for (const d of cobro.descuentos) expect(a.dice()).toContain(renglon(d.periodo, 'Recibirías $700.000', '– $300.000', conAnio));
    await escoger(a, ENTIENDO);
    await a.tocar('Aceptar el descuento');
    const cuenta = await cuentaDe(p);
    const enCurso = cuenta.periodos.at(-1)!;
    expect(enCurso).toMatchObject({ estado: 'PENDIENTE', descuentoCentavos: 30_000_000, aPagarCentavos: 70_000_000 });
    // El más viejo se paga y el segundo queda con un abono; los demás vencidos siguen debiéndose.
    const [viejo, segundo] = cuenta.periodos;
    for (const [mes, monto_centavos] of [[viejo, 70_000_000], [segundo, 20_000_000]] as const) {
      await a.pide(() => anotarPago(p.id, { monto_centavos, fecha: enDias(0), periodo: mes.periodo.slice(0, 10), medio: 'TRANSFERENCIA' }, clave()));
    }
    expect(mesDe(await cuentaDe(p), viejo.periodo).estado).toBe('PAGADO');
    await COMO[como](p, enCurso.periodo.slice(0, 10));
    await i.abrir(elCobro(i, id, cobro.id), { deCero: true });
    await i.tocar('pedir-quitar');
    expect(i.dice()).toContain('Falta que Marta responda');

    await a.abrir(elCobro(a, id, cobro.id), { deCero: true });
    const dice = a.dice();
    await escoger(a, ENTIENDO);
    await a.tocar('Aceptar que no se descuente');
    const { descuentos } = await cobroDe(a, id);
    const despues = await cuentaDe(p);
    const seccion = dice.slice(dice.indexOf('Si aceptas, ya no se descuenta'));
    ver(a, seccion);
    const quitados = descuentos.filter((d) => d.quitado);
    expect(quitados.length).toBe(como === 'sin ningún pago' ? 3 : 2);
    for (const d of descuentos) {
      const nombre = `${conMayuscula(mesDelPeriodo(d.periodo))} `;
      if (!d.quitado) expect(seccion).not.toContain(nombre);
      else {
        const mes = despues.periodos.find((m) => m.periodo === d.periodo);
        expect(seccion).toContain(renglon(d.periodo, `Recibirías ${plata(mes?.aPagarCentavos ?? 100_000_000)}`, '$300.000', new Set(quitados.map((x) => x.periodo.slice(0, 4))).size > 1));
      }
    }
    expect(despues.descuentos_por_venir).toEqual([]);
    for (const quien of [a, i]) {
      await quien.abrir(elCobro(quien, id, cobro.id), { deCero: true });
      expect(quien.dice()).toContain('Se quitó lo que faltaba por descontar');
    }
  });

  it('dos arreglos que se descuentan del mismo mes: cada uno dice lo que de verdad se pagaría', async () => {
    const p = await conMesPorVencer();
    const { a, i } = p;
    const vencidos = (await cuentaDe(p)).periodos.length - 1;
    const uno = await arreglo(p);
    await i.pide(() => pedirDescuento(uno, (vencidos + 1) * 30_000_000 + 10_000_000, '', archivo('factura.jpg')));
    await a.pide(async () => responderCobro('arrendador', uno, (await cobroDe(a, uno)).id, 'ACEPTO'));
    const dos = await arreglo(p, undefined, 'La ducha no calienta');
    await i.abrir(`/solicitud/${dos}/descuento`, { deCero: true });
    await i.escribir('Lo que dice la factura', '200000');
    await new Promise((r) => setTimeout(r, 700));
    await i.calma();
    // El mes que viene ya tenía $100.000 del primero: quedan $700.000, no $800.000.
    expect(i.dice()).toContain('Pagarías $700.000 | – $200.000');
    elegir('papel.pdf');
    await i.tocar('Subir PDF');
    await i.tocar('Pedírselo a Marta');
    const cobro = await cobroDe(a, dos);
    await a.pide(() => responderCobro('arrendador', dos, cobro.id, 'ACEPTO'));
    await i.abrir(elCobro(i, dos, cobro.id), { deCero: true });
    expect(i.dice()).toContain('Pagas $700.000 | – $200.000');
    await a.pide(() => pedirQuitarDescuento('arrendador', dos, cobro.id));
    await i.abrir(elCobro(i, dos, cobro.id), { deCero: true });
    expect(i.dice()).toContain('Pagarías $900.000 | $200.000');
    await escoger(i, ENTIENDO);
    await i.tocar('Aceptar que no se descuente');
    expect((await cuentaDe(p)).descuentos_por_venir).toMatchObject([{ valor_centavos: 10_000_000 }]);
    // No se alcanzó a descontar nada: se puede volver a pedir.
    await i.abrir(elCobro(i, dos, cobro.id), { deCero: true });
    expect(i.dice()).toContain('Ya no se descuenta del arriendo');
  });

  it('si todo es de meses vencidos o pagados no hay nada por quitar, y lo dice', async () => {
    const p = await conMesPorVencer();
    const { a, i } = p;
    const id = await arreglo(p);
    await i.pide(() => pedirDescuento(id, 30_000_000, '', archivo('factura.jpg')));
    const cobro = await cobroDe(a, id);
    await a.pide(() => responderCobro('arrendador', id, cobro.id, 'ACEPTO'));
    await i.abrir(elCobro(i, id, cobro.id), { deCero: true });
    await i.tocar('pedir-quitar');
    expect(errorDe('quitar-descuento')).toMatchObject({ codigo: 'NADA_POR_QUITAR' });
    ver(i, 'nada por quitar');
  });
});
