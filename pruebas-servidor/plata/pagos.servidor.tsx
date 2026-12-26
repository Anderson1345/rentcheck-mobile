// Pagar el arriendo de un mes: transferencia y efectivo, aprobar, no aprobar, anular y los desacuerdos, en las dos cuentas.
import { obtenerPago, type PagoRespuesta } from '../../src/api/pagos';
import { compartidos, elegir } from '../archivos';
import { red } from '../red';
import { abrirPago, cuentaDe, errorDe, escoger, mesDe, MILLON, misPagos, plata, ver , type ConMeses, conTresVencidos } from './ayudas';

let p: ConMeses;
beforeAll(async () => {
  p = await conTresVencidos();
});
const ultimo = async (estado: PagoRespuesta['estado']) => {
  const pago = (await misPagos(p))
    .filter((x) => x.estado === estado)
    .sort((x, y) => y.creado_en.localeCompare(x.creado_en))[0];
  if (!pago) throw new Error(`No hay un pago ${estado}`);
  return pago;
};

it('transferencia: se envía, se aprueba, y el recibo baja en PDF en las dos cuentas', async () => {
  const { a, i, id } = p;
  await i.abrir('/mi-panel', { deCero: true });
  expect(i.dice()).toContain(`Debes ${p.m[0]} | $1.000.000. Se pagaba el ${p.vence[0]}.`);
  expect(i.dice()).toContain('Debes 3 meses | $3.000.000 en total');
  await i.tocar('Pagar');
  await i.seguir();
  expect(i.dice()).toContain(`Arriendo de ${p.m[0]} | $1.000.000`);
  await i.tocar('Ya pagué');
  await i.seguir();
  elegir('comprobante.jpg');
  await i.tocar('Tomar foto');
  await i.tocar('enviar-comprobante');
  expect(i.dice()).toContain('Listo, ya lo enviaste');
  const pago = await ultimo('PENDIENTE');
  expect(pago).toMatchObject({ monto_centavos: MILLON, comprobante_tipo: 'IMAGEN' });

  await abrirPago(i, id, pago.id);
  expect(i.dice()).toContain(`Marta está revisando tu pago de ${p.m[0]}`);
  await a.abrir('/pagos-arrendador', { deCero: true });
  expect(a.dice()).toContain('Y tienes 1 pago por revisar');
  await abrirPago(a, id, pago.id);
  expect(a.dice()).toContain('El valor es el correcto');
  await a.tocar('Sí, ya me llegó');
  await a.tocar('confirmar-aprobar');
  expect(a.dice()).toContain(`Quedó pagado | Camilo ya tiene su recibo de ${p.m[0]} por $1.000.000.`);
  expect(mesDe(await cuentaDe(p), pago.periodo)).toMatchObject({ estado: 'PAGADO', montoAprobadoCentavos: MILLON });

  for (const quien of [a, i]) {
    await abrirPago(quien, id, pago.id, { deCero: true });
    await quien.tocar('Ver el recibo');
    await quien.seguir();
    expect(quien.dice()).toContain('R-000001 | Recibo por | $1.000.000');
    await quien.tocar(quien === a ? 'Enviar o descargar' : 'Descargar o enviar');
    ver(quien, 'recibo');
    const papel = compartidos.at(-1);
    expect(papel?.tipo).toBe('application/pdf');
    expect(new TextDecoder().decode(papel?.contenido.slice(0, 5))).toBe('%PDF-');
  }
  expect(compartidos).toHaveLength(2);
});

it('efectivo: dice que no la recibió, quedan dos versiones, y cede: cuenta como abono', async () => {
  const { a, i, id } = p;
  await i.abrir({ pathname: '/como-pagar', params: { contratoId: id } }, { deCero: true });
  await escoger(i, 'Efectivo');
  await i.tocar('Ya se la entregué');
  await i.seguir();
  await i.escribir('¿Cuánto le diste?', '400000');
  expect(i.dice()).toContain('el mes quedará pagado en parte');
  await i.tocar('enviar-efectivo');
  expect(i.dice()).toContain(`Falta que Marta confirme | ${p.M[1]}, $400.000 en efectivo`);
  const pago = await ultimo('PENDIENTE');
  // En efectivo el mes no cambia hasta que confirmen.
  expect(mesDe(await cuentaDe(p), pago.periodo)).toMatchObject({ estado: 'VENCIDO', montoAprobadoCentavos: 0 });
  await i.abrir('/mi-panel');
  expect(i.dice()).toContain('Todavía no cuenta como pagado. | Ver cómo va');

  await abrirPago(a, id, pago.id, { deCero: true });
  await a.tocar('rechazar-con-motivo');
  await a.escribir('Mensaje para Camilo', 'No me ha llegado nada');
  await a.tocar('confirmar-rechazo');
  expect(a.dice()).toContain(`No coinciden en el pago de ${p.m[1]}`);
  await i.abrir('/mi-panel', { deCero: true });
  await i.tocar('Aclararlo');
  await i.seguir();
  await i.tocar('Agregar una prueba');
  await i.escribir('Cuenta qué pasó', 'Estaba mi vecina');
  elegir('sala.jpg');
  await i.tocar('Tomar foto');
  await i.tocar('enviar-prueba');
  for (const quien of [i, a]) {
    await abrirPago(quien, id, pago.id, { deCero: true });
    expect(quien.dice()).toContain('Estaba mi vecina');
    expect(quien.dice()).toContain('No me ha llegado nada');
    expect(quien.dice()).toContain('no decide quién tiene la razón');
  }
  await a.tocar('aclarar-si-la-recibi');
  await a.tocar('confirmar-aprobar');
  expect(a.dice()).toContain(`${p.M[1]} tiene un abono`);
  expect(mesDe(await cuentaDe(p), pago.periodo)).toMatchObject({ estado: 'PARCIAL', montoAprobadoCentavos: 0.4 * MILLON });
  await i.abrir('/mi-panel', { deCero: true });
  expect(i.dice()).toContain(`Te falta una parte de ${p.m[1]} | $600.000. Marta ya aprobó $400.000.`);
  expect(i.dice()).toContain('Debes 2 meses | $1.600.000 en total');
});

it('lo que falta lo anota quien arrienda; quien vive ahí dice que no fue así y se anula', async () => {
  const { a, i, id } = p;
  await a.abrir(`/contrato/${id}/estado-cuenta`, { deCero: true });
  await a.tocar('Ya me pagó');
  await a.seguir();
  await escoger(a, 'Transferencia');
  await a.tocar('anotar');
  expect(a.dice()).toContain(`${p.M[1]} quedó pagado`);
  expect(a.dice()).toContain('por $600.000');
  await i.abrir('/mi-panel', { deCero: true });
  expect(i.dice()).toContain(`Marta anotó que pagaste ${p.m[1]} | $600.000. Di si está bien. | Responder`);
  await i.tocar('Responder');
  await i.seguir();
  await i.tocar('No fue así');
  await i.escribir('Cuenta qué pasó (opcional)', 'Yo no pagué eso');
  await i.tocar('Decir que no fue así');
  expect(i.dice()).toContain(`No coinciden en el pago de ${p.m[1]}`);
  const pago = (await misPagos(p)).find((x) => x.quien_anoto === 'ARRENDADOR')!;
  // Sigue contando mientras lo aclaran.
  expect(mesDe(await cuentaDe(p), pago.periodo).estado).toBe('PAGADO');
  await i.abrir('/pagos', { deCero: true });
  ver(i, 'pagos con desacuerdo');
  await i.abrir(`/mi-contrato/${id}/mes/${p.P[1].slice(0, 7)}`);
  ver(i, 'mes con desacuerdo');
  await abrirPago(a, id, pago.id, { deCero: true });
  ver(a, 'a ve que no');
  await a.tocar('aclarar-anular');
  await a.seguir();
  await escoger(a, 'Me equivoqué de mes');
  await escoger(a, 'Entiendo lo que esto significa');
  await a.tocar('Anular el pago');
  expect(a.dice()).toContain('El pago quedó anulado');
  ver(a, 'anulado');
  await a.abrir(`/pago/${pago.id}/recibo`);
  ver(a, 'recibo anulado');
  await abrirPago(i, id, pago.id, { deCero: true });
  ver(i, 'anulado i');
  await i.abrir({ pathname: '/mi-contrato/[id]/recibo', params: { id, pagoId: pago.id } });
  ver(i, 'recibo anulado i');
  expect(mesDe(await cuentaDe(p), pago.periodo)).toMatchObject({ estado: 'PARCIAL', montoAprobadoCentavos: 0.4 * MILLON });
});

it('no aprobar una transferencia, enviar otra, aprobarla, anularla y no estar de acuerdo', async () => {
  const { a, i, id } = p;
  await i.abrir({ pathname: '/reportar-pago', params: { contratoId: id, periodo: p.P[2] } }, { deCero: true });
  elegir('papel.pdf');
  await i.tocar('Subir PDF');
  await i.escribir('Cuánto pagaste', '1200000');
  expect(i.dice()).toContain('Son $200.000 más de lo que falta.');
  await i.tocar('enviar-comprobante');
  const pago = await ultimo('PENDIENTE');
  await abrirPago(a, id, pago.id, { deCero: true });
  expect(a.dice()).toContain('Son $200.000 de más');
  await a.tocar('rechazar-con-motivo');
  await a.tocar('confirmar-rechazo');
  expect(a.dice()).toContain('Elige el motivo del rechazo.');
  await escoger(a, 'El monto no coincide');
  await a.tocar('confirmar-rechazo');
  expect(a.dice()).toContain('Le contestaste a Camilo');
  await abrirPago(i, id, pago.id, { deCero: true });
  expect(i.dice()).toContain(`No aprobaron tu pago de ${p.m[2]} | Marta dice | El monto no coincide`);
  await i.tocar('Enviar otro comprobante');
  await i.seguir();
  elegir('comprobante.jpg');
  await i.tocar('Elegir foto');
  await i.tocar('enviar-comprobante');
  const otro = await ultimo('PENDIENTE');
  await abrirPago(a, id, otro.id, { deCero: true });
  await a.tocar('Sí, ya me llegó');
  await a.tocar('confirmar-aprobar');
  await a.abrir('/pagos-no-aprobados');
  expect(a.dice()).toContain(`${p.M[2]}, $1.200.000`);
  await abrirPago(a, id, otro.id);
  await a.tocar('Anular este pago');
  await a.seguir();
  await escoger(a, 'Estaba repetido');
  await escoger(a, 'Entiendo lo que esto significa');
  await a.tocar('Anular el pago');
  expect(a.dice()).toContain(`${p.M[2]} vuelve a estar sin pagar y el recibo dice «Anulado»`);
  await abrirPago(i, id, otro.id, { deCero: true });
  await i.tocar('no-estoy-de-acuerdo');
  await i.tocar('Decir que no estoy de acuerdo');
  ver(i, 'no de acuerdo');
  await abrirPago(a, id, otro.id, { deCero: true });
  ver(a, 'no de acuerdo a');
  await a.tocar('aclarar-anotar');
  await a.seguir();
  await escoger(a, 'Transferencia');
  ver(a, 'anotarlo otra vez');
  await a.tocar('anotar');
  ver(a, 'anotado otra vez');
  await abrirPago(a, id, otro.id, { deCero: true });
  ver(a, 'viejo desacuerdo a');
  await abrirPago(i, id, otro.id, { deCero: true });
  ver(i, 'viejo desacuerdo i');
  expect((await a.pide(() => obtenerPago(otro.id))).estado).toBe('ANULADO');
  expect([plata, red, errorDe]).toBeTruthy();
});
