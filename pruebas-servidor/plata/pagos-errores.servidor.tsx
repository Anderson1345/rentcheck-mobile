// Lo que puede salir mal al pagar: la red a mitad de un envío, el servidor lento o apagado, y todo lo que cambia mientras se mira.
import { anotarPago, anularPago, aprobarPago, listarMisPagos, rechazarPago, reportarPago } from '../../src/api/pagos';
import { archivo, elegir } from '../archivos';
import { clave, enDias } from '../personas';
import { red } from '../red';
import { abrirPago, cuentaDe, errorDe, escoger, mesDe, mientras, MILLON, misPagos, ver , type ConMeses, conTresVencidos } from './ayudas';

let p: ConMeses;
beforeAll(async () => {
  p = await conTresVencidos();
});
const llenarTransferencia = async () => {
  await p.i.abrir({ pathname: '/reportar-pago', params: { contratoId: p.id, periodo: p.P[0] } }, { deCero: true });
  elegir('comprobante.jpg');
  await p.i.tocar('Tomar foto');
  await p.i.escribir('Cuánto pagaste', '300000');
};
const anotado = (periodo: string, monto = MILLON, extra = {}) =>
  anotarPago(p.id, { monto_centavos: monto, fecha: enDias(0), periodo, medio: 'TRANSFERENCIA', ...extra }, clave());
const reportado = (periodo: string, monto = MILLON, medio: 'EFECTIVO' | 'TRANSFERENCIA' = 'TRANSFERENCIA') =>
  reportarPago({ contratoId: p.id, periodo, montoCentavos: monto, fechaReportada: enDias(0), comprobante: archivo('comprobante.jpg'), medio, claveIdempotencia: clave() });

it('transferencia: apagado, cortada después de llegar y repetida queda una sola y no se pierde lo escrito', async () => {
  const { i } = p;
  await llenarTransferencia();
  red.apagar();
  setTimeout(red.encender, 1500);
  await i.tocar('enviar-comprobante');
  expect(i.valorDe('Cuánto pagaste')).toBe('300.000');
  expect(i.hayBoton('Enviar a Marta')).toBe(true);
  expect(await mientras(i, i, () => listarMisPagos(p.id))).toHaveLength(0);
  red.cortarDespues('POST /pagos');
  await i.tocar('enviar-comprobante');
  ver(i, 'cortada después');
  expect(i.dice()).toContain('No sabemos si el pago se envió. Puedes volver a enviarlo: no se duplicará.');
  expect(i.valorDe('Cuánto pagaste')).toBe('300.000');
  await i.tocar('enviar-comprobante');
  expect(i.dice()).toContain('Listo, ya lo enviaste');
  expect(await misPagos(p)).toHaveLength(1);
});

it('efectivo: cortada después de llegar queda una sola', async () => {
  const { i, id } = p;
  await i.abrir({ pathname: '/reportar-pago', params: { contratoId: id, periodo: p.P[1], medio: 'EFECTIVO' } }, { deCero: true });
  await i.escribir('¿Cuánto le diste?', '250000');
  red.cortarDespues('POST /pagos');
  await i.tocar('enviar-efectivo');
  ver(i, 'efectivo cortado');
  expect(i.valorDe('¿Cuánto le diste?')).toBe('250.000');
  await i.tocar('enviar-efectivo');
  expect(i.dice()).toContain('Falta que Marta confirme');
  expect((await misPagos(p)).filter((x) => x.medio === 'EFECTIVO')).toHaveLength(1);
});

it('anotar: cortada después de llegar queda uno solo; con uno por revisar lleva a él; el mismo valor pregunta', async () => {
  const { a, i, id } = p;
  await a.abrir({ pathname: '/me-pago', params: { contratoId: id, periodo: p.P[1] } }, { deCero: true });
  await escoger(a, 'Transferencia');
  await a.tocar('anotar');
  ver(a, 'por revisar');
  expect(errorDe('POST /contratos')).toMatchObject({ codigo: 'PAGO_POR_REVISAR' });
  await a.tocar('Revisar ese pago');
  await a.seguir();
  expect(a.dice()).toContain('¿Los recibiste?');
  const efectivo = (await misPagos(p)).find((x) => x.medio === 'EFECTIVO')!;
  await a.pide(() => aprobarPago(efectivo.id));

  await a.abrir({ pathname: '/me-pago', params: { contratoId: id, periodo: p.P[1] } }, { deCero: true });
  await a.escribir('¿Cuánto te dio?', '260000');
  await escoger(a, 'Transferencia');
  red.cortarDespues(/^POST \/contratos\/.*\/pagos/);
  await a.tocar('anotar');
  expect(a.dice()).toContain('Puedes intentarlo otra vez: no se repite.');
  await a.tocar('anotar');
  ver(a, 'anotado tras corte');
  expect((await misPagos(p)).filter((x) => x.monto_centavos === 26_000_000)).toHaveLength(1);

  await a.abrir({ pathname: '/me-pago', params: { contratoId: id, periodo: p.P[1] } }, { deCero: true });
  await a.escribir('¿Cuánto te dio?', '260000');
  await escoger(a, 'Transferencia');
  await a.tocar('anotar');
  expect(errorDe('POST /contratos')).toMatchObject({ codigo: 'POSIBLE_PAGO_DUPLICADO' });
  ver(a, 'repetido');
  red.cortarDespues(/^POST \/contratos\/.*\/pagos/);
  await a.tocar('confirmar-repetido');
  ver(a, 'es otro, cortado');
  await a.tocar('confirmar-repetido');
  ver(a, 'es otro');
  expect((await misPagos(p)).filter((x) => x.monto_centavos === 26_000_000)).toHaveLength(2);
  expect(mesDe(await cuentaDe(p), p.P[1]).montoAprobadoCentavos).toBe(77_000_000);
  void i;
});

it('aprobar y no aprobar: sin respuesta se verifica; si ya se respondió, lo dice', async () => {
  const { a, i, id } = p;
  const pago = await i.pide(() => reportado(p.P[0], 30_000_000));
  await abrirPago(a, id, pago.id, { deCero: true });
  red.cortarDespues(/^PATCH/);
  await a.tocar('Sí, ya me llegó');
  await a.tocar('confirmar-aprobar');
  ver(a, 'aprobar sin respuesta');
  await a.tocar('Verificar').catch((e: Error) => ver(a, e.message));
  ver(a, 'verificado');
  const otro = await i.pide(() => reportado(p.P[2]));
  await abrirPago(a, id, otro.id, { deCero: true });
  await mientras(a, a, () => rechazarPago(otro.id, { motivo: 'PAGO_NO_VISIBLE' }));
  await a.tocar('Sí, ya me llegó');
  await a.tocar('confirmar-aprobar');
  expect(errorDe('PATCH')).toMatchObject({ codigo: 'PAGO_YA_PROCESADO' });
  ver(a, 'ya procesado');
});

it('el mes se pagó mientras tanto', async () => {
  const { a, i, id } = p;
  await i.abrir({ pathname: '/reportar-pago', params: { contratoId: id, periodo: p.P[2] } }, { deCero: true });
  elegir('comprobante.jpg');
  await i.tocar('Tomar foto');
  const pago = await mientras(i, a, () => anotado(p.P[2]));
  await i.tocar('enviar-comprobante');
  expect(errorDe('POST /pagos')).toMatchObject({ codigo: 'PERIODO_YA_PAGADO' });
  expect(i.dice()).toContain(`${p.M[2]}`);
  expect(i.dice()).toContain('Ese período ya está pagado.');
  await i.abrir({ pathname: '/reportar-pago', params: { contratoId: id, periodo: p.P[1], medio: 'EFECTIVO' } }, { deCero: true });
  await mientras(i, a, () => anotado(p.P[1], 23_000_000));
  await i.tocar('enviar-efectivo');
  expect(errorDe('POST /pagos')).toMatchObject({ codigo: 'PERIODO_YA_PAGADO' });
  expect(i.dice()).toContain('Ese período ya está pagado.');
  // Sigue siendo ese mes: no se pasa solo a otro que se deba.
  expect(i.respuestaDe('Es el pago de')).toBe(`${p.M[1]}`);
  // Responder uno que ya anularon.
  await abrirPago(i, id, pago.id, { deCero: true });
  await mientras(i, a, () => anularPago(pago.id, { motivo: 'PAGO_REPETIDO' }));
  await i.tocar('Está bien');
  ver(i, 'responder anulado');
  expect(errorDe('respuesta')).toMatchObject({ codigo: 'PAGO_NO_ADMITE_RESPUESTA' });
});
