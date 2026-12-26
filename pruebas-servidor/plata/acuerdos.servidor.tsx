// Un acuerdo de pago de principio a fin, en las dos cuentas: propuesto, otro plazo, aceptado, pagado en partes, vencido,
// cambiado y cumplido.
import { listarAcuerdos } from '../../src/api/acuerdos';
import { obtenerPanelArrendador } from '../../src/api/panel';
import { diaYMes } from '../../src/componentes/v6/inquilino/formato';
import { compartidos, elegir } from '../archivos';
import type { Persona } from '../personas';
import { saltarADia, volverAlPresente } from '../tiempo';
import { type ConMeses, conTresVencidos, cuentaDe, dejarDeEscribir, ENTIENDO, escoger, MILLON, misPagos, plata } from './ayudas';

let p: ConMeses;
beforeAll(async () => {
  p = await conTresVencidos();
});
afterAll(volverAlPresente);
const de = (quien: Persona, pantalla: string) => `/${quien === p.a ? 'contrato' : 'mi-contrato'}/${p.id}/${pantalla}`;
const vigente = async () => (await cuentaDe(p)).acuerdo_vigente!;
const TOTAL = 3 * MILLON;

it('quien arrienda lo propone desde Cobrar; quien vive ahí pide otro plazo; se acepta', async () => {
  const { a, i, id, m } = p;
  await a.abrir({ pathname: '/cobrar', params: { contratoId: id } }, { deCero: true });
  expect(a.dice()).toContain('Camilo debe $3.000.000');
  await a.tocar('proponer-acuerdo');
  await a.seguir();
  await dejarDeEscribir(a);
  await escoger(a, '4 cuotas');
  await dejarDeEscribir(a);
  expect(a.dice()).toContain('Camilo pagaría 4 cuotas de | $750.000 | Son $3.000.000 en total, sin intereses');
  await a.tocar('proponer');
  expect(a.dice()).toContain('Camilo recibe tu propuesta');

  await i.abrir('/mi-panel', { deCero: true });
  expect(i.dice()).toContain('Marta te propuso un acuerdo de pago');
  await i.tocar('Responder');
  await i.seguir();
  expect(i.dice()).toContain('Marta te propone cuotas de | $750.000 | 4 cuotas');
  expect(i.dice()).toContain(`Son $3.000.000 en total | De ${m[0]}, ${m[1]} y ${m[2]}. Sin intereses.`);
  await i.tocar('otro-plazo');
  await i.seguir();
  await escoger(i, 'Otra');
  // Siete no divide exacto: el servidor pone el peso que sobra en las primeras.
  for (let n = 4; n < 7; n += 1) await i.tocar('Más cuotas en Cuotas');
  await dejarDeEscribir(i);
  expect(i.dice()).toContain('Pagarías 7 cuotas de | $428.571 | Algunas, de un peso más. Son $3.000.000 en total');
  await escoger(i, '3 cuotas');
  await dejarDeEscribir(i);
  await i.tocar('proponer');
  expect(i.dice()).toContain('Marta recibe tu propuesta');

  await a.abrir(de(a, 'acuerdo'), { deCero: true });
  expect(a.dice()).toContain('Camilo propone pagar cuotas de | $1.000.000 | 3 cuotas');
  await escoger(a, ENTIENDO);
  await a.tocar('Aceptar');
  expect(a.dice()).toContain('A Camilo le faltan | $3.000.000 | Pagó 0 de 3 cuotas');
  const acuerdo = await vigente();
  expect(acuerdo).toMatchObject({ pendiente_centavos: TOTAL, con_cuota_vencida: false });
  await i.abrir('/mi-panel', { deCero: true });
  expect(i.dice()).toContain('Acuerdo de pago | En acuerdo, vas al día');
  await i.abrir('/pagos');
  expect(i.dice()).toContain('Mis pagos | En acuerdo, vas al día');
  // El documento baja en PDF en las dos cuentas.
  for (const quien of [a, i]) {
    await quien.abrir(de(quien, 'acuerdo'), { deCero: true });
    const antes = compartidos.length;
    await quien.tocar('documento-acuerdo');
    expect(compartidos).toHaveLength(antes + 1);
    expect(new TextDecoder().decode(compartidos.at(-1)?.contenido.slice(0, 5))).toBe('%PDF-');
  }
});

it('la primera cuota en dos partes: una por transferencia y otra que anota quien arrienda', async () => {
  const { a, i } = p;
  const [primera, segunda] = (await vigente()).cuotas;
  await i.abrir(de(i, 'acuerdo'), { deCero: true });
  await i.tocar('pagar-cuota');
  await i.seguir();
  expect(i.dice()).toContain('Pagar la cuota | Cuota 1 del acuerdo. Faltan $1.000.000');
  await i.escribir('¿Cuánto pagaste?', '250000');
  elegir('comprobante.jpg');
  await i.tocar('Tomar foto');
  await i.tocar('enviar-abono');
  const pago = (await misPagos(p))[0];
  expect(pago).toMatchObject({ concepto: 'CUOTA_ACUERDO', cuota_id: primera.id, cobro_arreglo_id: null, monto_centavos: 25_000_000 });
  await i.abrir(de(i, 'acuerdo'), { deCero: true });
  expect(i.dice()).toContain('Cuota 1 | $1.000.000 | Hay un pago por revisar');
  await a.abrir(`/pago/${pago.id}`, { deCero: true });
  expect(a.dice()).toContain('$250.000 | Camilo Peña dice que pagó una cuota del acuerdo por transferencia');
  await a.tocar('Sí, ya me llegó');
  await a.tocar('confirmar-aprobar');
  await a.abrir(de(a, 'acuerdo'), { deCero: true });
  expect(a.dice()).toContain('A Camilo le faltan | $2.750.000 | Pagó 0 de 3 cuotas');
  expect(a.dice()).toContain('Cuota 1 | $1.000.000 | Van $250.000. Vence el');
  await a.tocar('pagar-cuota');
  await a.seguir();
  expect(a.valorDe('¿Cuánto te dio?')).toBe('750.000');
  await escoger(a, 'En efectivo');
  await a.tocar('anotar');
  expect(a.dice()).toContain('una cuota del acuerdo por $750.000');
  const cuenta = await cuentaDe(p);
  expect(cuenta.acuerdo_vigente).toMatchObject({ pendiente_centavos: 2 * MILLON, cuota_que_toca: segunda.id });
  // La cuota completó el mes más viejo, que no tiene recibo propio.
  expect(cuenta.periodos[0]).toMatchObject({ estado: 'PAGADO', montoAprobadoCentavos: MILLON });
  for (const quien of [i, a]) {
    await quien.abrir(de(quien, `mes/${p.P[0].slice(0, 7)}`), { deCero: true });
    expect(quien.dice()).toContain('Se pagó con las cuotas de un acuerdo: cada cuota tiene su recibo.');
  }
  // Lo recibido este mes suma en Ingresos aunque sea de una cuota.
  await a.abrir('/ingresos', { deCero: true });
  expect(a.dice()).toContain('En los últimos 12 meses | $1.000.000');
});

it('una cuota se vence: los dos lo ven, se cambia el acuerdo y se cumple', async () => {
  const { a, i, id } = p;
  await saltarADia(65);
  await a.entrar();
  await i.entrar();
  const cuenta = await cuentaDe(p);
  const toca = cuenta.acuerdo_vigente!.cuotas[1];
  expect(cuenta.acuerdo_vigente).toMatchObject({ con_cuota_vencida: true, cuota_que_toca: toca.id });
  const directos = cuenta.periodos.filter((x) => x.en_mora && !x.en_acuerdo).length;
  expect(directos).toBe(2);
  await i.abrir('/mi-panel', { deCero: true });
  expect(i.dice()).toContain('La cuota 2 está vencida | Faltan $1.000.000.');
  // Los meses del acuerdo se pagan con su cuota: aquí solo se cuentan los otros.
  expect(i.dice()).toContain('Debes 2 meses | Aparte de las cuotas del acuerdo.');
  await i.abrir(de(i, 'acuerdo'));
  expect(i.dice()).toContain('Te faltan | $2.000.000 | Pagaste 1 de 3 cuotas | Hay una cuota vencida');
  await a.abrir({ pathname: '/cobrar', params: { contratoId: id } }, { deCero: true });
  expect(a.dice()).toContain('Camilo debe la cuota 2, $1.000.000');
  expect(a.dice()).toContain(`Se venció el ${diaYMes(toca.vence)}`);
  expect(a.dice()).toContain('También debe ');
  const panel = await a.pide(obtenerPanelArrendador);
  expect(panel.pendientes.cuotas_vencidas?.elementos[0]).toMatchObject({ cuota_id: toca.id, falta_centavos: MILLON });

  await i.abrir(de(i, 'acuerdo'));
  await i.tocar('cambiar-acuerdo');
  await i.seguir();
  await dejarDeEscribir(i);
  expect(i.dice()).toContain('Son $2.000.000 en total, sin intereses');
  await escoger(i, '4 cuotas');
  await dejarDeEscribir(i);
  await i.tocar('proponer');
  await a.abrir(de(a, 'acuerdo'), { deCero: true });
  expect(a.dice()).toContain('Si se acepta, reemplaza el acuerdo de antes.');
  await escoger(a, ENTIENDO);
  await a.tocar('Aceptar');
  const nuevo = await vigente();
  expect(nuevo.cuotas.map((c) => c.valor_centavos)).toEqual([MILLON / 2, MILLON / 2, MILLON / 2, MILLON / 2]);
  for (const cuota of nuevo.cuotas) {
    await a.abrir({ pathname: '/me-pago', params: { contratoId: id, cuotaId: cuota.id } }, { deCero: true });
    expect(a.valorDe('¿Cuánto te dio?')).toBe('500.000');
    await escoger(a, 'Transferencia');
    await a.tocar('anotar');
    expect(a.dice()).toContain('El pago quedó anotado');
  }
  const { acuerdos } = await i.pide(() => listarAcuerdos('inquilino', id));
  expect(acuerdos.map((x) => x.estado)).toEqual(['CUMPLIDO', 'REEMPLAZADO', 'REEMPLAZADO']);
  for (const quien of [i, a]) {
    await quien.abrir(de(quien, 'acuerdo'), { deCero: true });
    expect(quien.dice()).toContain('Ya se pagó completo | Acuerdo de $2.000.000');
    await quien.abrir(de(quien, 'otros-cobros'));
    expect(quien.dice()).toContain('4 cuotas, $2.000.000 | Ya se pagó completo');
  }
  const fin = await cuentaDe(p);
  expect(fin.acuerdo_vigente).toBeNull();
  expect(fin.periodos.slice(0, 3).map((x) => [x.estado, plata(x.montoAprobadoCentavos)])).toEqual(Array(3).fill(['PAGADO', '$1.000.000']));
});
