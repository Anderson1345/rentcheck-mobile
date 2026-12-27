// Los códigos que faltaban por provocar de verdad. Los que cambian lo que se mira se provocan en la pantalla, con dos
// teléfonos a la vez; los que la app ya impide se piden con src/api y se mira el texto que leería la persona.
import { cambiarPreferencia } from '../../src/api/avisos';
import { MENSAJES_ERROR } from '../../src/api/errores';
import { api } from '../../src/api/cliente';
import { aceptarAcuerdo, listarAcuerdos, previaDeAcuerdo, proponerAcuerdo, responderTerminar, terminarAcuerdo } from '../../src/api/acuerdos';
import { subirContratoAportado } from '../../src/api/existente';
import { cambiarArreglo, pedirDescuento, pedirQuitarDescuento, responderCobro, responderQuitarDescuento } from '../../src/api/mantenimiento';
import { corregirMiArriendo, crearMiArriendo, terminarMiArriendo } from '../../src/api/miArriendo';
import { guardarSoporte } from '../../src/api/papeles';
import { anotarPago, rechazarPago, reportarPago } from '../../src/api/pagos';
import { obtenerRecibo, rutaReciboAnulado } from '../../src/api/recibos';
import { confirmarReparto, crearRegla, listarMisPartes, reclamarParte, rechazarReclamo, vistaPreviaReparto } from '../../src/api/reparto';
import { anularFactura, configurarServicios, pagarFactura, subirFacturaServicio, type TipoServicio } from '../../src/api/servicios';
import { archivo } from '../archivos';
import { sql } from '../personas/comun';
import { activar, arrendador, clave, contrato, enDias, inquilino, lugar, mesHace, type Persona } from '../personas';
import { arreglo, cobroDe, type ConMeses, conTresVencidos, cuentaDe, dejarDeEscribir, ENTIENDO, errorDe, escoger, fallaDe, mientras, MILLON, ver } from './ayudas';

declare const process: { stdout: { write(t: string): void } };
const NADA = null as never;
const MES = mesHace(0).slice(0, 7);
let p: ConMeses;
beforeAll(async () => {
  p = await conTresVencidos();
});
type Codigo = keyof typeof MENSAJES_ERROR;
/** El servidor lo rechaza con ese código y la app sabe decirlo. */
async function dice(quien: Persona, codigo: Codigo, hacer: () => Promise<unknown>) {
  expect(await fallaDe(quien, hacer)).toMatchObject({ codigo, texto: MENSAJES_ERROR[codigo] });
}

describe('pagos', () => {
  it('PERIODO_INVALIDO, IDEMPOTENCY_KEY_INVALIDA, MOTIVO_NO_CORRESPONDE, MOTIVO_REQUERIDO y PAGO_NO_ANULADO', async () => {
    const reportar = (periodo: string | null) =>
      reportarPago({ contratoId: p.id, periodo, montoCentavos: MILLON, fechaReportada: enDias(0), comprobante: archivo('comprobante.jpg'), medio: 'TRANSFERENCIA', claveIdempotencia: clave() });
    await dice(p.i, 'PERIODO_INVALIDO', () => reportar('2020-01-01'));
    const cuerpo = { monto_centavos: MILLON, fecha: enDias(0), periodo: p.P[0], medio: 'TRANSFERENCIA' } as const;
    await dice(p.a, 'IDEMPOTENCY_KEY_INVALIDA', () => anotarPago(p.id, cuerpo, 'corta'));
    const pago = await p.i.pide(() => reportar(p.P[0]));
    await dice(p.a, 'MOTIVO_NO_CORRESPONDE', () => rechazarPago(pago.id, { motivo: 'EFECTIVO_NO_RECIBIDO' }));
    await dice(p.a, 'MOTIVO_REQUERIDO', () => rechazarPago(pago.id, { mensaje: 'Sin motivo' } as never));
    await p.a.pide(() => rechazarPago(pago.id, { motivo: 'PAGO_NO_VISIBLE' }));
    const bueno = await p.a.pide(() => anotarPago(p.id, cuerpo, clave()));
    await p.a.pide(() => obtenerRecibo(bueno.id));
    await dice(p.a, 'PAGO_NO_ANULADO', () => api.get(rutaReciboAnulado(bueno.id)));
  });

  it('SIN_PERIODOS_PENDIENTES: todo está pagado', async () => {
    const a = await arrendador();
    const c = await contrato(a, { fecha_inicio: enDias(-20), fecha_fin: enDias(20), dia_pago: 5 });
    const i = await activar(c.codigo_acceso!.codigo);
    let error = '';
    for (let n = 0; n < 6 && !error; n += 1) {
      const debe = (await cuentaDe({ a, i, id: c.id })).periodos.filter((m) => m.estado !== 'PAGADO');
      for (const m of debe) {
        await a.pide(() => anotarPago(c.id, { monto_centavos: m.aPagarCentavos ?? MILLON, fecha: enDias(0), periodo: m.periodo.slice(0, 10), medio: 'EFECTIVO' }, clave()));
      }
      if (debe.length === 0) {
        error = (await fallaDe(i, () => api.subirArchivo('/pagos', 'comprobante', archivo('comprobante.jpg'), { contratoId: c.id, monto_centavos: String(MILLON), fecha_reportada: enDias(0) }))).codigo ?? '';
      }
    }
    expect(error).toBe('SIN_PERIODOS_PENDIENTES');
    // En la pantalla no se ofrece pagar un mes que no hay.
    await i.abrir({ pathname: '/reportar-pago', params: { contratoId: c.id } }, { deCero: true });
    ver(i, 'todo pagado');
    expect(i.hayBoton('Enviar a Marta')).toBe(false);
  });
});

describe('arreglos', () => {
  it('ARREGLO_SIN_COSTO: quitaron el costo mientras se proponía; lleva a decirlo', async () => {
    const id = await arreglo(p, 20_000_000);
    await p.a.abrir(`/mantenimiento/${id}/proponer`, { deCero: true });
    await p.a.escribir('¿Por qué se lo propones?', 'Fue un golpe');
    await mientras(p.a, p.a, () => cambiarArreglo(id, { costo_centavos: null }));
    await p.a.tocar('Proponérselo a Camilo');
    expect(errorDe('/cobros')).toMatchObject({ codigo: 'ARREGLO_SIN_COSTO' });
    ver(p.a, 'sin costo');
    expect(p.a.dice()).toContain('Falta decir cuánto costó');
    await p.a.tocar('Decir cuánto costó');
    await p.a.seguir();
    expect(p.a.hayBoton('Guardar')).toBe(true);
  });

  it('FALTA_LA_FACTURA, y ARREGLO_SIN_CONTRATO en uno de antes de los contratos', async () => {
    const id = await arreglo(p);
    await dice(p.i, 'FALTA_LA_FACTURA', () => pedirDescuento(id, 10_000_000, '', NADA));
    const otro = await arreglo(p, 20_000_000, 'Uno muy viejo');
    // Solo quedan así los de antes, de alguien que ya no tiene contrato en esa unidad: se copia uno directo en la base.
    const deOtraPersona = await inquilino('Ana Ruiz');
    const suId = sql(`select id from "Inquilino" where correo = '${deOtraPersona.correo}'`).trim();
    const viejo = sql(
      `insert into "SolicitudMantenimiento" select (jsonb_populate_record(t, jsonb_build_object('id', gen_random_uuid(), 'contrato_id', null, 'inquilino_id', '${suId}'))).* from "SolicitudMantenimiento" t where id = '${otro}' returning id`,
    ).trim();
    await p.a.abrir(`/mantenimiento/${viejo}/proponer`, { deCero: true });
    await p.a.escribir('¿Por qué se lo propones?', 'Fue un golpe');
    // Sin contrato no se sabe el nombre de quien vive ahí.
    await p.a.tocar('Proponérselo a tu inquilino');
    ver(p.a, 'sin contrato');
    expect(errorDe('/cobros')).toMatchObject({ codigo: 'ARREGLO_SIN_CONTRATO' });
    expect(p.a.dice()).toContain(MENSAJES_ERROR.ARREGLO_SIN_CONTRATO);
    expect(p.a.valorDe('¿Por qué se lo propones?')).toBe('Fue un golpe');
  });

  it('YA_SE_PIDIO y NADIE_LO_PIDIO: dejar de descontar, desde dos teléfonos', async () => {
    const { a, i } = p;
    const id = await arreglo(p);
    await i.pide(() => pedirDescuento(id, 200_000_000, '', archivo('factura.jpg')));
    const cobro = (await cobroDe(a, id)).id;
    await a.pide(() => responderCobro('arrendador', id, cobro, 'ACEPTO'));
    await i.abrir(`/solicitud/${id}/cobro?cobroId=${cobro}`, { deCero: true });
    await mientras(i, i, () => pedirQuitarDescuento('inquilino', id, cobro));
    await i.tocar('pedir-quitar');
    expect(errorDe('quitar-descuento')).toMatchObject({ codigo: 'YA_SE_PIDIO' });
    ver(i, 'ya se pidió');
    expect(i.dice()).toContain('Falta que Marta responda');
    await a.abrir(`/mantenimiento/${id}/cobro?cobroId=${cobro}`, { deCero: true });
    await escoger(a, ENTIENDO);
    await mientras(a, a, () => responderQuitarDescuento('arrendador', id, cobro, 'NO_ACEPTO'));
    await a.tocar('Aceptar que no se descuente');
    expect(errorDe('quitar-descuento')).toMatchObject({ codigo: 'NADIE_LO_PIDIO' });
    ver(a, 'nadie lo pidió');
    expect(a.hayBoton('Aceptar que no se descuente')).toBe(false);
  });
});

it('YA_SE_PIDIO y NADIE_LO_PIDIO: terminar un acuerdo, desde dos teléfonos', async () => {
  const otro = await conTresVencidos();
  const { a, i, id } = otro;
  const acuerdo = await a.pide(async () => {
    const cubre = (await listarAcuerdos('arrendador', id)).se_puede_cubrir.map((d) => ({ concepto: d.concepto, periodo: d.periodo!.slice(0, 10) }));
    const pedido = { cubre, iguales: { cantidad: 3, primera: enDias(10) } };
    return proponerAcuerdo('arrendador', id, { ...pedido, huella: (await previaDeAcuerdo('arrendador', id, pedido)).huella });
  });
  await i.pide(() => aceptarAcuerdo('inquilino', id, acuerdo.id));
  await i.abrir(`/mi-contrato/${id}/acuerdo`, { deCero: true });
  await i.tocar('terminar-acuerdo');
  await mientras(i, i, () => terminarAcuerdo('inquilino', id, acuerdo.id));
  await i.tocar('confirmar-terminar');
  expect(errorDe('/terminar')).toMatchObject({ codigo: 'YA_SE_PIDIO' });
  ver(i, 'acuerdo: ya se pidió');
  expect(i.dice()).toContain('Falta que Marta responda');
  expect(i.hayBoton('Pedírselo a Marta')).toBe(false);
  await a.abrir(`/contrato/${id}/acuerdo`, { deCero: true });
  await escoger(a, ENTIENDO);
  await mientras(a, a, () => responderTerminar('arrendador', id, acuerdo.id, 'NO_ACEPTO'));
  await a.tocar('Aceptar terminarlo');
  expect(errorDe('terminar')).toMatchObject({ codigo: 'NADIE_LO_PIDIO' });
  ver(a, 'acuerdo: nadie lo pidió');
  expect(a.dice()).toContain('A Camilo le faltan');
  expect(a.hayBoton('Aceptar terminarlo')).toBe(false);
});

describe('servicios y repartos', () => {
  const subir = (servicio: TipoServicio, mes = MES) =>
    subirFacturaServicio({ rol: 'arrendador', inmuebleId: p.inmuebleId }, { servicio, mes, valorCentavos: 5_000_000, foto: archivo('factura.jpg'), comprobante: null }, clave());
  const regla = (servicio: TipoServicio, extra = {}) =>
    crearRegla(p.inmuebleId, { servicio, metodo: 'PARTES_IGUALES', participantes: [{ unidad_id: p.unidadId, peso: 1 }], ...extra } as never);
  const modo = (servicio: TipoServicio, m: 'SE_REPARTE' | 'QUIEN_VIVE_AHI', desde?: string) =>
    configurarServicios(p.inmuebleId, p.unidadId, [{ servicio, modo: m }], desde);

  it('MES_PASADO, MES_FUTURO, SIN_UNIDADES y FECHA_DE_PAGO_REQUERIDA', async () => {
    await p.a.pide(() => modo('AGUA', 'SE_REPARTE'));
    await p.a.pide(() => modo('LUZ', 'QUIEN_VIVE_AHI'));
    await dice(p.a, 'MES_PASADO', () => modo('AGUA', 'SE_REPARTE', mesHace(2).slice(0, 7)));
    await dice(p.a, 'MES_PASADO', () => regla('AGUA', { desde: mesHace(2).slice(0, 7) }));
    await dice(p.a, 'MES_FUTURO', () => subir('AGUA', mesHace(-2).slice(0, 7)));
    await dice(p.a, 'SIN_UNIDADES', () => regla('AGUA', { participantes: [{ peso: 1 }] }));
    const luz = await p.i.pide(() => subirFacturaServicio({ rol: 'inquilino', contratoId: p.id }, { servicio: 'LUZ', mes: MES, valorCentavos: 4_000_000, foto: archivo('factura.jpg'), comprobante: null }, clave()));
    await dice(p.a, 'FECHA_DE_PAGO_REQUERIDA', () => pagarFactura('arrendador', p.id, luz.id, null, null));
  });

  it('SERVICIO_NO_CORRESPONDE: ya no se reparte mientras se decía cómo', async () => {
    await p.a.pide(() => modo('GAS', 'SE_REPARTE'));
    await p.a.abrir(`/inmueble/${p.inmuebleId}/regla?servicio=GAS`, { deCero: true });
    await p.a.tocar('metodo-PARTES_IGUALES');
    await mientras(p.a, p.a, () => modo('GAS', 'QUIEN_VIVE_AHI'));
    await p.a.tocar('guardar-regla');
    ver(p.a, 'servicio no corresponde');
    expect(errorDe(/^POST .*reglas-reparto/)).toMatchObject({ codigo: 'SERVICIO_NO_CORRESPONDE' });
    // Se vuelve a leer: la pantalla ya dice qué hacer.
    expect(p.a.dice()).toContain('Ninguna unidad reparte el gas');
    expect(p.a.hayBoton('Guardar la regla')).toBe(false);
  });

  it('SIN_PARTICIPANTES: ese mes nadie vivía ahí', async () => {
    const a = await arrendador();
    const { inmueble, unidad } = await lugar(a);
    await a.pide(() => configurarServicios(inmueble.id, unidad.id, [{ servicio: 'AGUA', modo: 'SE_REPARTE' }]));
    await a.pide(() => crearRegla(inmueble.id, { servicio: 'AGUA', metodo: 'PERSONAS', participantes: [{ unidad_id: unidad.id, peso: 1 }] }));
    const f = await a.pide(() => subirFacturaServicio({ rol: 'arrendador', inmuebleId: inmueble.id }, { servicio: 'AGUA', mes: MES, valorCentavos: 5_000_000, foto: archivo('factura.jpg'), comprobante: null }, clave()));
    await a.abrir(`/recibo-compartido/${f.id}/repartir?inmuebleId=${inmueble.id}&mes=${MES}`, { deCero: true });
    ver(a, 'sin participantes');
    expect(errorDe('vista-previa')).toMatchObject({ codigo: 'SIN_PARTICIPANTES' });
    expect(a.dice()).toContain(MENSAJES_ERROR.SIN_PARTICIPANTES);
  });

  it('EXPLICACION_REQUERIDA al dejar igual un reclamo', async () => {
    await p.a.pide(() => regla('AGUA'));
    const f = await p.a.pide(() => subir('AGUA'));
    await p.a.pide(async () => confirmarReparto(f.id, (await vistaPreviaReparto(f.id)).huella));
    const parte = (await p.i.pide(() => listarMisPartes(p.id))).find((x) => x.factura.id === f.id)!;
    const r = (await p.i.pide(() => reclamarParte(p.id, parte.id, 'OTRO', 'No', null))).reclamos.at(-1)!;
    await dice(p.a, 'EXPLICACION_REQUERIDA', () => api.post(`/reclamos-parte/${r.id}/rechazar`, {}));
    const vacia = await fallaDe(p.a, () => rechazarReclamo(r.id, ''));
    process.stdout.write(`Explicación en blanco: ${vacia.codigo} «${vacia.texto}»\n`);
    // La pantalla la pide antes de enviar.
    await p.a.abrir(`/recibo-compartido/${f.id}/reclamo?inmuebleId=${p.inmuebleId}&mes=${MES}&reclamoId=${r.id}`, { deCero: true });
    await p.a.tocar('Dejarlo así');
    await p.a.tocar('dejarlo-igual');
    await dejarDeEscribir(p.a);
    ver(p.a, 'sin explicación');
    expect(p.a.hayBoton('Dejarlo así')).toBe(true);
  });

  it('FACTURA_CAMBIO: los dos la tocan en el mismo instante', async () => {
    const vistos = new Set<string>();
    for (let n = 0; n < 8; n += 1) {
      const f = await p.i.pide(() => subirFacturaServicio({ rol: 'inquilino', contratoId: p.id }, { servicio: 'LUZ', mes: MES, valorCentavos: 1_000_000 + n * 100, foto: archivo('factura.jpg'), comprobante: null }, clave()));
      const fin = await p.a.pide(() =>
        Promise.allSettled([
          pagarFactura('arrendador', p.id, f.id, enDias(0), null),
          anularFactura('arrendador', p.id, f.id, { motivo: 'REPETIDA' }),
          pagarFactura('arrendador', p.id, f.id, enDias(-1), null),
        ]),
      );
      for (const r of fin) if (r.status === 'rejected') vistos.add(String((r.reason as { codigo?: string }).codigo));
    }
    process.stdout.write(`FACTURA_CAMBIO: salieron ${[...vistos].join(', ') || 'ninguno'}\n`);
    expect([...vistos].every((c) => /^FACTURA_/.test(c))).toBe(true);
    expect(MENSAJES_ERROR.FACTURA_CAMBIO).toContain('Míralo otra vez');
  }, 60_000);
});

it('los de las otras pantallas que la app no deja alcanzar', async () => {
  await dice(p.a, 'CONTRATO_NO_ADMITE_APORTADO', () => subirContratoAportado(p.id, archivo('papel.pdf')));
  await dice(p.i, 'FALTA_EL_ARCHIVO', () => guardarSoporte('inquilino', p.id, { tipo: 'COMUNICACION', titulo: 'Una carta', fecha_documento: enDias(-1) }, NADA, clave()));
  const grupos = ['PAGOS', 'URGENTE', 'VENCIMIENTOS', 'ARREGLOS', 'CONTRATO'] as const;
  const noSon: string[] = [];
  for (const g of grupos) {
    await p.i.pide(() => cambiarPreferencia(g, true)).catch((e: { codigo?: string }) => noSon.push(`${g}: ${e.codigo}`));
  }
  process.stdout.write(`GRUPO_NO_APLICA (quien vive ahí): ${noSon.join(', ')}\n`);
  expect(noSon.some((x) => x.endsWith('GRUPO_NO_APLICA'))).toBe(true);
  const solo = await inquilino('Luz Rey');
  const datos = { lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1 };
  await dice(solo, 'MES_INVALIDO', () => crearMiArriendo({ ...datos, desde: mesHace(-3).slice(0, 7) }, clave()));
  const mio = await solo.pide(() => crearMiArriendo({ ...datos, desde: mesHace(1).slice(0, 7) }, clave()));
  await solo.pide(() => terminarMiArriendo(mio.id));
  await dice(solo, 'ARRIENDO_CERRADO', () => corregirMiArriendo(mio.id, { lugar: 'Otra' }));
});
