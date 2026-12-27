// Lo que cambia mientras se mira un acuerdo, cada código del servidor provocado de verdad y a dónde lleva la app.
import {
  aceptarAcuerdo,
  listarAcuerdos,
  previaDeAcuerdo,
  proponerAcuerdo,
  retirarAcuerdo,
  terminarAcuerdo,
} from '../../src/api/acuerdos';
import { anotarPago, anularPago, aprobarPago, reportarPago } from '../../src/api/pagos';
import { archivo, elegir } from '../archivos';
import { clave, contrato, enDias, type Pareja, pareja } from '../personas';
import { red } from '../red';
import { saltarADia, volverAlPresente } from '../tiempo';
import { cuentaDe, dejarDeEscribir, ENTIENDO, errorDe, escoger, mientras, MILLON, ver } from './ayudas';

const nueva = () => pareja({ dia_pago: Number(enDias(-5).slice(8)) });
const dia = (periodo: string) => periodo.slice(0, 10);
const ruta = (p: Pareja, quien: Pareja['a'], pantalla: string) =>
  `/${quien === p.a ? 'contrato' : 'mi-contrato'}/${p.id}/${pantalla}`;
/** Propone cuotas iguales de lo que se debe (todo, o los meses que se digan). */
async function proponer(p: Pareja, quien: 'a' | 'i' = 'a', cuantas = 3, primera = enDias(10), meses?: string[]) {
  const rol = quien === 'a' ? 'arrendador' : 'inquilino';
  return p[quien].pide(async () => {
    const { se_puede_cubrir } = await listarAcuerdos(rol, p.id);
    const cubre = se_puede_cubrir
      .filter((d) => !meses || (d.periodo && meses.includes(dia(d.periodo))))
      .map((d) => ({ concepto: d.concepto, ...(d.periodo ? { periodo: dia(d.periodo) } : {}), ...(d.cobro_arreglo_id ? { cobro_arreglo_id: d.cobro_arreglo_id } : {}) }));
    const pedido = { cubre, iguales: { cantidad: cuantas, primera } };
    const { huella } = await previaDeAcuerdo(rol, p.id, pedido);
    return proponerAcuerdo(rol, p.id, { ...pedido, huella });
  });
}
async function conAcuerdo(meses?: string[]) {
  const p = await nueva();
  const { id } = await proponer(p, 'a', 3, enDias(10), meses);
  await p.i.pide(() => aceptarAcuerdo('inquilino', p.id, id));
  return { p, acuerdo: (await cuentaDe(p)).acuerdo_vigente! };
}
const anotar = (p: Pareja, cuerpo: Partial<Parameters<typeof anotarPago>[1]> & { monto_centavos: number }) =>
  anotarPago(p.id, { fecha: enDias(0), medio: 'TRANSFERENCIA', ...cuerpo }, clave());

afterEach(volverAlPresente);

it('pagar un mes que mientras tanto quedó en un acuerdo lleva a la cuota que toca (transferencia, efectivo y quien arrienda)', async () => {
  const p = await nueva();
  const { a, i, id } = p;
  const mes = dia((await cuentaDe(p)).periodos[0].periodo);
  const { id: acuerdoId } = await proponer(p, 'i');
  await i.abrir({ pathname: '/reportar-pago', params: { contratoId: id, periodo: mes } }, { deCero: true });
  elegir('comprobante.jpg');
  await i.tocar('Tomar foto');
  await mientras(i, a, () => aceptarAcuerdo('arrendador', id, acuerdoId));
  await i.tocar('enviar-comprobante');
  const toca = (await mientras(i, i, () => listarAcuerdos('inquilino', id))).acuerdos[0].cuota_que_toca;
  expect(errorDe('POST /pagos')).toMatchObject({ codigo: 'MES_EN_ACUERDO', detalles: { cuota_id: toca } });
  expect(i.dice()).toContain('Ese mes se paga con las cuotas del acuerdo. Paga la que toca. | Ir a esa cuota');
  await i.tocar('ir-a-lo-del-error');
  await i.seguir();
  expect(i.dice()).toContain('Pagar la cuota | Cuota 1 del acuerdo. Faltan');

  // Lo mismo en efectivo, y al anotarlo quien arrienda.
  const q = await nueva();
  const otro = await proponer(q, 'i');
  await q.i.abrir({ pathname: '/reportar-pago', params: { contratoId: q.id, periodo: mes, medio: 'EFECTIVO' } }, { deCero: true });
  await mientras(q.i, q.a, () => aceptarAcuerdo('arrendador', q.id, otro.id));
  await q.i.tocar('enviar-efectivo');
  expect(q.i.dice()).toContain('Ir a esa cuota');

  const r = await nueva();
  const tercero = await proponer(r, 'a');
  await r.a.abrir({ pathname: '/me-pago', params: { contratoId: r.id, periodo: mes } }, { deCero: true });
  await escoger(r.a, 'Transferencia');
  await mientras(r.a, r.i, () => aceptarAcuerdo('inquilino', r.id, tercero.id));
  await r.a.tocar('anotar');
  expect(errorDe('POST /contratos')).toMatchObject({ codigo: 'MES_EN_ACUERDO' });
  await r.a.tocar('ir-a-lo-del-error');
  await r.a.seguir();
  expect(r.a.dice()).toContain('Cuota 1 del acuerdo');
});

it('una cuota: la que ya se pagó, más de lo que falta y una anterior que quedó sin pagar', async () => {
  const { p, acuerdo } = await conAcuerdo();
  const { a, i, id } = p;
  const [uno, dos] = acuerdo.cuotas;
  const abonar = (cuotaId: string) => ({ pathname: '/mi-contrato/[id]/abonar', params: { id, cuotaId } });
  await i.abrir(abonar(uno.id), { deCero: true });
  elegir('comprobante.jpg');
  await i.tocar('Tomar foto');
  const abono = await mientras(i, a, () => anotar(p, { monto_centavos: 10_000_000, concepto: 'CUOTA_ACUERDO', cuota_id: uno.id }));
  await i.tocar('enviar-abono');
  expect(errorDe('POST /pagos')).toMatchObject({ codigo: 'SUPERA_LA_CUOTA' });
  expect(i.dice()).toContain('Mientras tanto se abonó algo: ahora faltan');
  const resto = await mientras(i, a, () => anotar(p, { monto_centavos: uno.valor_centavos - 10_000_000, concepto: 'CUOTA_ACUERDO', cuota_id: uno.id }));
  await i.escribir('¿Cuánto pagaste?', '1000');
  await i.tocar('enviar-abono');
  expect(errorDe('POST /pagos')).toMatchObject({ codigo: 'SIN_CUOTA_POR_PAGAR' });
  ver(i, 'sin cuota por pagar');

  // La 1 estaba paga y se anula mientras se paga la 2.
  await i.abrir(abonar(dos.id), { deCero: true });
  elegir('comprobante.jpg');
  await i.tocar('Tomar foto');
  await mientras(i, a, () => anularPago(resto.id, { motivo: 'PAGO_REPETIDO' }));
  await i.tocar('enviar-abono');
  expect(errorDe('POST /pagos')).toMatchObject({ codigo: 'CUOTA_ANTERIOR_PENDIENTE', detalles: { cuota_id: uno.id } });
  expect(i.dice()).toContain('Falta una cuota de antes. Paga primero esa. | Ir a esa cuota');
  await i.tocar('ir-a-lo-del-error');
  await i.seguir();
  expect(i.dice()).toContain('Cuota 1 del acuerdo. Faltan');
  void abono;
});

it('aprobar un pago de un mes que quedó en un acuerdo', async () => {
  const p = await nueva();
  const { a, i, id } = p;
  const mes = dia((await cuentaDe(p)).periodos[0].periodo);
  const { id: acuerdoId } = await proponer(p, 'a');
  const pago = await i.pide(() =>
    reportarPago({ contratoId: id, periodo: mes, montoCentavos: MILLON, fechaReportada: enDias(0), comprobante: archivo('comprobante.jpg'), claveIdempotencia: clave() }),
  );
  // Aceptar con un pago sin responder: lleva a ese pago.
  await i.abrir(ruta(p, i, 'acuerdo'), { deCero: true });
  await escoger(i, ENTIENDO);
  await i.tocar('Aceptar');
  expect(errorDe('/aceptar')).toMatchObject({ codigo: 'PAGO_POR_REVISAR' });
  await i.tocar('ir-a-lo-del-error');
  await i.seguir();
  expect(i.dice()).toContain('Marta está revisando tu pago');
  // Proponer con uno por revisar.
  await a.abrir(ruta(p, a, 'proponer-acuerdo'), { deCero: true });
  await dejarDeEscribir(a);
  ver(a, 'proponer con uno por revisar');
  await a.pide(() => aprobarPago(pago.id));
  // La deuda cambió.
  await i.abrir(ruta(p, i, 'acuerdo'), { deCero: true });
  await escoger(i, ENTIENDO);
  await i.tocar('Aceptar');
  expect(errorDe('/aceptar')).toMatchObject({ codigo: 'DEUDA_CAMBIO' });
  expect(i.dice()).toContain('La cuenta cambió desde que lo propusieron');
  await i.tocar('proponer-de-nuevo');
  await i.seguir();
  await dejarDeEscribir(i);
  ver(i, 'proponer con lo de hoy');
  // La cuenta cambia mientras se arma.
  await mientras(i, a, () => retirarAcuerdo('arrendador', id, acuerdoId));
  const segundo = dia((await mientras(i, i, () => listarAcuerdos('inquilino', id))).se_puede_cubrir[0].periodo!);
  await mientras(i, a, () => anotar(p, { monto_centavos: 40_000_000, periodo: segundo }));
  await i.tocar('proponer');
  expect(errorDe(/^POST \/inquilino\/contratos\/[^/]+\/acuerdos$/)).toMatchObject({ codigo: 'DEUDA_CAMBIO' });
  await dejarDeEscribir(i);
  ver(i, 'la cuenta cambió');
  await i.tocar('proponer');
  expect(i.dice()).toContain('Marta recibe tu propuesta');
  // Se retira mientras la otra persona la mira.
  await a.abrir(ruta(p, a, 'acuerdo'), { deCero: true });
  await escoger(a, ENTIENDO);
  const propuesta = (await mientras(a, a, () => listarAcuerdos('arrendador', id))).acuerdos.find((x) => x.estado === 'PROPUESTO')!;
  await mientras(a, i, () => retirarAcuerdo('inquilino', id, propuesta.id));
  await a.tocar('Aceptar');
  expect(errorDe('/aceptar')).toMatchObject({ codigo: 'PROPUESTA_CERRADA' });
  ver(a, 'propuesta cerrada');
});

it('la primera cuota se pasó de fecha', async () => {
  const p = await nueva();
  await proponer(p, 'a', 3, enDias(1));
  await saltarADia(3);
  await p.i.entrar();
  await p.i.abrir(ruta(p, p.i, 'acuerdo'), { deCero: true });
  await escoger(p.i, ENTIENDO);
  await p.i.tocar('Aceptar');
  expect(errorDe('/aceptar')).toMatchObject({ codigo: 'PRIMERA_CUOTA_VENCIDA' });
  expect(p.i.dice()).toContain('La primera cuota ya se pasó de fecha');
  await p.i.tocar('proponer-de-nuevo');
  await p.i.seguir();
  await dejarDeEscribir(p.i);
  expect(p.i.dice()).toContain('Pagarías 3 cuotas de');
});

it('terminarlo: lo pide quien vive ahí, quien arrienda acepta, y lo que falta vuelve a sus meses', async () => {
  const { p, acuerdo } = await conAcuerdo();
  const { a, i, id } = p;
  const antes = await cuentaDe(p);
  await i.abrir(ruta(p, i, 'acuerdo'), { deCero: true });
  await i.tocar('terminar-acuerdo');
  red.cortarDespues('/terminar');
  await i.tocar('confirmar-terminar');
  ver(i, 'terminar cortado');
  await i.abrir(ruta(p, i, 'acuerdo'), { deCero: true });
  expect(i.dice()).toContain('Falta que Marta responda');
  await a.abrir('/panel', { deCero: true });
  ver(a, 'panel');
  await a.abrir(ruta(p, a, 'acuerdo'));
  await a.tocar('seguir-con-el-acuerdo');
  expect((await cuentaDe(p)).acuerdo_vigente?.id).toBe(acuerdo.id);
  await i.pide(() => terminarAcuerdo('inquilino', id, acuerdo.id));
  await a.abrir(ruta(p, a, 'acuerdo'), { deCero: true });
  await escoger(a, ENTIENDO);
  await a.tocar('Aceptar terminarlo');
  ver(a, 'terminado');
  const despues = await cuentaDe(p);
  expect(despues.acuerdo_vigente).toBeNull();
  expect(despues.periodos.filter((m) => m.en_mora).length).toBe(antes.periodos.filter((m) => m.en_acuerdo).length);
});

it('sin cuenta: proponer un acuerdo lleva a darle su código', async () => {
  const p = await nueva();
  const { a } = p;
  const solo = await contrato(a, {}, 'Julia Mora');
  await a.abrir(`/contrato/${solo.id}/proponer-acuerdo`, { deCero: true });
  await dejarDeEscribir(a);
  await a.tocar('proponer');
  expect(errorDe(/^POST \/contratos\/[^/]+\/acuerdos$/)).toMatchObject({ codigo: 'INQUILINO_SIN_CUENTA' });
  await a.tocar('ir-a-lo-del-error');
  await a.seguir();
  ver(a, 'su código');
});

it('un mes que debe algo por fuera del acuerdo', async () => {
  const p = await nueva();
  const { a, i, id } = p;
  const mes = dia((await cuentaDe(p)).periodos[0].periodo);
  const abono = await a.pide(() => anotar(p, { monto_centavos: 40_000_000, periodo: mes }));
  const { id: acuerdoId } = await proponer(p, 'a');
  await i.pide(() => aceptarAcuerdo('inquilino', id, acuerdoId));
  await a.pide(() => anularPago(abono.id, { motivo: 'PAGO_REPETIDO' }));
  expect((await cuentaDe(p)).periodos[0]).toMatchObject({ en_acuerdo: true, en_mora: true });
  await i.abrir('/mi-panel', { deCero: true });
  expect(i.dice()).toContain('Acuerdo de pago | Falta algo que el acuerdo no cubre');
  await i.abrir('/pagos');
  expect(i.dice()).toContain('Falta algo que el acuerdo no cubre | septiembre | Falta una parte');
  expect(i.dice()).not.toContain('Cuota vencida');
  await i.abrir(ruta(p, i, `mes/${mes.slice(0, 7)}`));
  expect(i.dice()).toContain('Falta una parte que el acuerdo no cubre');
  for (const quien of [i, a]) {
    await quien.abrir(ruta(p, quien, 'acuerdo'), { deCero: true });
    expect(quien.dice()).toContain('Septiembre: faltan $400.000 que el acuerdo no cubre');
  }
  // Se cambia y entra completo.
  await a.tocar('cambiar-acuerdo');
  await a.seguir();
  await dejarDeEscribir(a);
  expect(a.dice()).toContain('Son $4.000.000 en total');
});
