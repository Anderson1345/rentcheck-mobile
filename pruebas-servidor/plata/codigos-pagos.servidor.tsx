// Los códigos del servidor que se provocan con dos teléfonos a la vez: pagos, desacuerdos, saldo de antes, arreglos y
// acuerdos. Los que la interfaz no deja alcanzar se piden con la función de src/api y se mira el texto.
import { aceptarAcuerdo, listarAcuerdos, previaDeAcuerdo, proponerAcuerdo, responderTerminar, retirarAcuerdo, terminarAcuerdo } from '../../src/api/acuerdos';
import { obtenerCierre } from '../../src/api/historia';
import { cambiarArreglo, pedirDescuento, proponerCobro, responderCobro, retirarCobro } from '../../src/api/mantenimiento';
import { abrirDesacuerdoPago, anotarPago, anularPago, reportarPago, resolverDesacuerdoPago, responderPago } from '../../src/api/pagos';
import { MENSAJES_ERROR } from '../../src/api/errores';
import { archivo, elegir } from '../archivos';
import { activar, arrendador, clave, enDias, existente, mesHace, type Pareja, pareja } from '../personas';
import { abrirPago, arreglo, cobroDe, type ConMeses, conTresVencidos, cuentaDe, dejarDeEscribir, ENTIENDO, errorDe, escoger, fallaDe, mientras, MILLON, ver } from './ayudas';

let p: ConMeses;
beforeAll(async () => {
  p = await conTresVencidos();
});
const anotar = (cuerpo: Partial<Parameters<typeof anotarPago>[1]>, id = p.id) =>
  anotarPago(id, { monto_centavos: MILLON, fecha: enDias(0), medio: 'TRANSFERENCIA', ...cuerpo }, clave());

describe('pagos y desacuerdos', () => {
  it('PAGO_YA_RESPONDIDO: contestó desde otro teléfono', async () => {
    const { a, i, id } = p;
    const pago = await a.pide(() => anotar({ periodo: p.P[0], monto_centavos: 10_000_000 }));
    await abrirPago(i, id, pago.id, { deCero: true });
    await mientras(i, i, () => responderPago(pago.id, { respuesta: 'CONFIRMO' }));
    await i.tocar('Está bien');
    expect(errorDe('respuesta')).toMatchObject({ codigo: 'PAGO_YA_RESPONDIDO' });
    ver(i, 'ya respondido');
    // La pantalla ya muestra lo que contestó en el otro teléfono.
    expect(i.dice()).toContain('Dijiste que está bien');
    expect(i.hayBoton('No fue así')).toBe(false);
  });

  it('DESACUERDO_YA_ABIERTO, SIN_DESACUERDO_ABIERTO, RESOLUCION_NO_CORRESPONDE y PAGO_NO_ADMITE_DESACUERDO', async () => {
    const { a, i, id } = p;
    const pago = await a.pide(() => anotar({ periodo: p.P[0], monto_centavos: 20_000_000 }));
    expect(await fallaDe(i, () => abrirDesacuerdoPago(pago.id, 'x'))).toMatchObject({
      codigo: 'PAGO_NO_ADMITE_DESACUERDO', texto: MENSAJES_ERROR.PAGO_NO_ADMITE_DESACUERDO,
    });
    await a.pide(() => anularPago(pago.id, { motivo: 'PAGO_REPETIDO' }));
    await abrirPago(i, id, pago.id, { deCero: true });
    await i.tocar('no-estoy-de-acuerdo');
    await mientras(i, i, () => abrirDesacuerdoPago(pago.id, 'Sí lo pagué'));
    await i.tocar('Decir que no estoy de acuerdo');
    expect(errorDe('desacuerdo')).toMatchObject({ codigo: 'DESACUERDO_YA_ABIERTO' });
    ver(i, 'desacuerdo ya abierto');
    expect(i.dice()).toContain('Sí lo pagué');
    // Quien arrienda no puede cerrarlo por la otra persona.
    expect(await fallaDe(a, () => resolverDesacuerdoPago('arrendador', pago.id, 'SI_LO_RECIBI'))).toMatchObject({
      codigo: 'RESOLUCION_NO_CORRESPONDE', texto: MENSAJES_ERROR.RESOLUCION_NO_CORRESPONDE,
    });
    // Agrega una prueba y mientras tanto quien vive ahí cede.
    await abrirPago(a, id, pago.id, { deCero: true });
    ver(a, 'antes de agregar');
    await a.tocar('Agregar una prueba');
    await a.escribir('Cuenta qué pasó', 'Mira el extracto');
    await mientras(a, i, () => resolverDesacuerdoPago('inquilino', pago.id, 'ESTA_BIEN'));
    await a.tocar('enviar-prueba');
    expect(errorDe('versiones')).toMatchObject({ codigo: 'SIN_DESACUERDO_ABIERTO' });
    ver(a, 'sin desacuerdo abierto');
    expect(a.dice()).toContain('Ya lo aclararon | Camilo dijo que está bien.');
    // Ceder dos veces desde dos teléfonos.
    expect(await fallaDe(i, () => resolverDesacuerdoPago('inquilino', pago.id, 'ESTA_BIEN'))).toMatchObject({ codigo: 'SIN_DESACUERDO_ABIERTO' });
  });

  it('PAGO_NO_APROBADO: lo anularon mientras se miraba el recibo', async () => {
    const { a, i, id } = p;
    const pago = await a.pide(() => anotar({ periodo: p.P[0], monto_centavos: 5_000_000 }));
    await a.abrir(`/pago/${pago.id}/recibo`, { deCero: true });
    await i.abrir({ pathname: '/mi-contrato/[id]/recibo', params: { id, pagoId: pago.id } }, { deCero: true });
    await mientras(i, a, () => anularPago(pago.id, { motivo: 'PAGO_REPETIDO' }));
    await i.tocar('Descargar o enviar');
    expect(errorDe('/recibo')).toMatchObject({ codigo: 'PAGO_NO_APROBADO' });
    ver(i, 'recibo de un anulado');
    expect(i.dice()).toMatch(/ya no vale|ya no cuenta/);
    // Con el recibo abierto de antes, desde la otra cuenta.
    const otro = await a.pide(() => anotar({ periodo: p.P[0], monto_centavos: 6_000_000 }));
    await a.abrir(`/pago/${otro.id}/recibo`, { deCero: true });
    await mientras(a, a, () => anularPago(otro.id, { motivo: 'PAGO_REPETIDO' }));
    await a.tocar('Enviar o descargar');
    ver(a, 'recibo de un anulado a');
    expect(a.dice()).toContain('Anulado');
  });

  it('IDEMPOTENCY_KEY_REUTILIZADA y SOLICITUD_EN_PROCESO', async () => {
    const { a, i, id } = p;
    const misma = clave();
    const cuerpo = { monto_centavos: 1_000_000, fecha: enDias(0), periodo: p.P[1], medio: 'EFECTIVO' as const };
    await a.pide(() => anotarPago(id, cuerpo, misma));
    expect(await fallaDe(a, () => anotarPago(id, { ...cuerpo, monto_centavos: 2_000_000 }, misma))).toMatchObject({
      codigo: 'IDEMPOTENCY_KEY_REUTILIZADA', texto: MENSAJES_ERROR.IDEMPOTENCY_KEY_REUTILIZADA,
    });
    const otra = clave();
    const envio = () => reportarPago({ contratoId: id, periodo: p.P[2], montoCentavos: MILLON, fechaReportada: enDias(0), comprobante: archivo('comprobante.jpg'), claveIdempotencia: otra });
    const dos = await i.pide(() => Promise.allSettled([envio(), envio(), envio()]));
    const fallas = dos.flatMap((r) => (r.status === 'rejected' ? [r.reason as { codigo: string }] : []));
    expect(dos.filter((r) => r.status === 'fulfilled').length).toBeGreaterThan(0);
    for (const f of fallas) expect(f.codigo).toBe('SOLICITUD_EN_PROCESO');
    process.stdout.write(`SOLICITUD_EN_PROCESO: ${fallas.length} de 3\n`);
  });

  it('MES_FUERA_DEL_CONTRATO y MES_SIN_TERMINAR', async () => {
    const { a, i, id } = p;
    for (const [quien, base] of [[a, 'contrato'], [i, 'mi-contrato']] as const) {
      await quien.abrir(`/${base}/${id}/mes/2020-01`, { deCero: true });
      expect(quien.dice()).toContain('De enero de 2020 no hay cuentas');
      await quien.tocar('Ver los otros meses');
      await quien.seguir();
      if (quien === i) await quien.seguir();
      expect(quien.dice()).toMatch(/Pagos de Camilo|Mis pagos/);
    }
    expect(await fallaDe(i, () => obtenerCierre('inquilino', id, mesHace(0).slice(0, 7)))).toMatchObject({
      codigo: 'MES_SIN_TERMINAR', texto: MENSAJES_ERROR.MES_SIN_TERMINAR,
    });
  });
});

describe('el saldo de antes', () => {
  it('SUPERA_EL_SALDO, SALDO_NO_EDITABLE, SIN_SALDO_ANTERIOR y CUENTAS_DESDE_INVALIDA', async () => {
    const a = await arrendador();
    const c = await existente(a, { saldo_anterior_centavos: 50_000_000 });
    const i = await activar(c.codigo_acceso!.codigo);
    // Con quien vive ahí ya adentro, no se ofrece corregirlo.
    await a.abrir(`/contrato/${c.id}/saldo?corregir=1`, { deCero: true });
    expect(a.dice()).toContain('Del saldo de antes faltan');
    expect(a.dice()).not.toContain('Corregirlo');
    await i.abrir(`/mi-contrato/${c.id}/abonar`, { deCero: true });
    elegir('comprobante.jpg');
    await i.tocar('Tomar foto');
    await mientras(i, a, () => anotar({ concepto: 'SALDO_ANTERIOR', monto_centavos: 30_000_000 }, c.id));
    await i.tocar('enviar-abono');
    expect(errorDe('POST /pagos')).toMatchObject({ codigo: 'SUPERA_EL_SALDO', detalles: { pendiente_centavos: 20_000_000 } });
    expect(i.dice()).toContain('Mientras tanto se abonó algo: ahora faltan $200.000.');
    // Quien arrienda, con su pantalla de antes.
    await a.abrir({ pathname: '/me-pago', params: { contratoId: c.id } }, { deCero: true });
    ver(a, 'me pagó saldo');
    await mientras(a, a, () => anotar({ concepto: 'SALDO_ANTERIOR', monto_centavos: 10_000_000 }, c.id));
    expect(await fallaDe(a, () => anotar({ concepto: 'SALDO_ANTERIOR', monto_centavos: 20_000_000 }, c.id))).toMatchObject({
      codigo: 'SUPERA_EL_SALDO', texto: MENSAJES_ERROR.SUPERA_EL_SALDO,
    });
    expect(await fallaDe(p.a, () => anotar({ concepto: 'SALDO_ANTERIOR' }))).toMatchObject({
      codigo: 'SIN_SALDO_ANTERIOR', texto: MENSAJES_ERROR.SIN_SALDO_ANTERIOR,
    });
    expect(await fallaDe(a, () => existente(a, { cuentas_desde: mesHace(-3) }))).toMatchObject({
      codigo: 'CUENTAS_DESDE_INVALIDA', texto: MENSAJES_ERROR.CUENTAS_DESDE_INVALIDA,
    });
  });

  it('SALDO_NO_EDITABLE con el formulario abierto', async () => {
    const a = await arrendador();
    const c = await existente(a, { saldo_anterior_centavos: 50_000_000 });
    await a.abrir(`/contrato/${c.id}/saldo`, { deCero: true });
    await a.tocar('corregir-saldo');
    await a.seguir();
    await a.escribir('¿Cuánto en total?', '400000');
    await mientras(a, a, () => anotar({ concepto: 'SALDO_ANTERIOR', monto_centavos: 10_000_000 }, c.id));
    await a.tocar('Guardar');
    expect(errorDe('PATCH')).toMatchObject({ codigo: 'SALDO_NO_EDITABLE' });
    ver(a, 'saldo no editable');
    expect(a.dice()).toContain('Ya no se puede corregir');
  });
});

describe('arreglos', () => {
  it('SUPERA_EL_COSTO, COSTO_MENOR_QUE_EL_COBRO, RESPONDE_LA_OTRA_PARTE y NO_ES_TU_PROPUESTA', async () => {
    const { a, i } = p;
    const id = await arreglo(p, 20_000_000);
    await a.abrir(`/mantenimiento/${id}/proponer`, { deCero: true });
    await escoger(a, 'Otro valor');
    await a.escribir('Valor', '180000');
    await a.escribir('¿Por qué se lo propones?', 'Se dañó por un golpe');
    await mientras(a, a, () => cambiarArreglo(id, { costo_centavos: 10_000_000 }));
    await a.tocar('Proponérselo a Camilo');
    expect(errorDe('/cobros')).toMatchObject({ codigo: 'SUPERA_EL_COSTO', detalles: { costo_centavos: 10_000_000 } });
    ver(a, 'supera el costo');
    expect(a.dice()).toContain('No puede ser más de lo que costó el arreglo.');
    expect(a.dice()).toContain('El arreglo costó $100.000');
    expect(a.valorDe('¿Por qué se lo propones?')).toBe('Se dañó por un golpe');

    await a.pide(() => proponerCobro(id, 9_000_000, 'x'));
    const cobro = await cobroDe(a, id);
    await a.abrir(`/mantenimiento/${id}/datos`, { deCero: true });
    ver(a, 'datos');
    expect(await fallaDe(a, () => cambiarArreglo(id, { costo_centavos: 5_000_000 }))).toMatchObject({
      codigo: 'COSTO_MENOR_QUE_EL_COBRO', texto: MENSAJES_ERROR.COSTO_MENOR_QUE_EL_COBRO,
    });
    expect(await fallaDe(a, () => responderCobro('arrendador', id, cobro.id, 'ACEPTO'))).toMatchObject({
      codigo: 'RESPONDE_LA_OTRA_PARTE', texto: MENSAJES_ERROR.RESPONDE_LA_OTRA_PARTE,
    });
    expect(await fallaDe(i, () => retirarCobro('inquilino', id, cobro.id))).toMatchObject({
      codigo: 'NO_ES_TU_PROPUESTA', texto: MENSAJES_ERROR.NO_ES_TU_PROPUESTA,
    });
    // Sin aceptar todavía no se paga.
    expect(await fallaDe(a, () => anotar({ concepto: 'ARREGLO', cobro_arreglo_id: cobro.id, monto_centavos: 1_000_000 }))).toMatchObject({
      codigo: 'SIN_COBRO_POR_PAGAR', texto: MENSAJES_ERROR.SIN_COBRO_POR_PAGAR,
    });
    expect(await fallaDe(a, () => anotar({ concepto: 'ARREGLO', monto_centavos: 1_000_000 }))).toMatchObject({
      codigo: 'COBRO_INVALIDO', texto: MENSAJES_ERROR.COBRO_INVALIDO,
    });
    // Lo retiran mientras se mira.
    await i.abrir(`/solicitud/${id}/cobro?cobroId=${cobro.id}`, { deCero: true });
    await escoger(i, ENTIENDO);
    await mientras(i, a, () => retirarCobro('arrendador', id, cobro.id));
    await i.tocar('Aceptar pagar $90.000');
    expect(errorDe('respuesta')).toMatchObject({ codigo: 'PROPUESTA_CERRADA' });
    ver(i, 'cobro retirado');
    expect(i.dice()).toContain('La propuesta se retiró');
    expect(i.hayBoton('Aceptar pagar $90.000')).toBe(false);
  });

  it('DESCUENTO_MUY_LARGO: un valor mal escrito', async () => {
    // Con un arriendo de $400.000, veinte millones pasan de diez años.
    const q = await pareja({ canon_centavos: 40_000_000 });
    const { i } = q;
    const id = await arreglo(q);
    await i.abrir(`/solicitud/${id}/descuento`, { deCero: true });
    await i.escribir('Lo que dice la factura', '20000000');
    await dejarDeEscribir(i);
    ver(i, 'descuento muy largo');
    expect(errorDe('vista-previa')).toMatchObject({ codigo: 'DESCUENTO_MUY_LARGO' });
    expect(i.dice()).toContain('Con ese valor se demoraría demasiados meses. Revisa si está bien escrito.');
    elegir('factura.jpg');
    await i.tocar('Tomar foto');
    await i.tocar('Pedírselo a Marta');
    expect(i.dice()).toContain('Con ese valor se demoraría demasiados meses. Revisa si está bien escrito.');
    expect(await fallaDe(i, () => pedirDescuento(id, 2_000_000_000, '', archivo('factura.jpg')))).toMatchObject({ codigo: 'DESCUENTO_MUY_LARGO' });
  });
});

describe('acuerdos', () => {
  const nueva = () => pareja({ dia_pago: Number(enDias(-5).slice(8)) });
  const proponer = (q: Pareja, rol: 'arrendador' | 'inquilino' = 'arrendador') =>
    (rol === 'arrendador' ? q.a : q.i).pide(async () => {
      const { se_puede_cubrir } = await listarAcuerdos(rol, q.id);
      const pedido = { cubre: se_puede_cubrir.map((d) => ({ concepto: d.concepto, periodo: d.periodo!.slice(0, 10) })), iguales: { cantidad: 3, primera: enDias(10) } };
      const { huella } = await previaDeAcuerdo(rol, q.id, pedido);
      return proponerAcuerdo(rol, q.id, { ...pedido, huella });
    });

  it('NO_SE_DEBE: pagó un mes mientras se armaba', async () => {
    const q = await nueva();
    const { a, i, id } = q;
    await i.abrir(`/mi-contrato/${id}/proponer-acuerdo`, { deCero: true });
    await dejarDeEscribir(i);
    const antes = i.dice();
    const mes = (await mientras(i, i, () => listarAcuerdos('inquilino', id))).se_puede_cubrir[0].periodo!.slice(0, 10);
    await mientras(i, a, () => anotar({ periodo: mes }, id));
    await i.tocar('proponer');
    expect(errorDe(/^POST \/inquilino\/contratos\/[^/]+\/acuerdos$/)).toMatchObject({ codigo: 'NO_SE_DEBE' });
    await dejarDeEscribir(i);
    ver(i, 'no se debe');
    expect(antes).toContain('Son $4.000.000');
    expect(i.dice()).toContain('La cuenta cambió');
    expect(i.dice()).toContain('Son $3.000.000');
  });

  it('CUOTAS_INVALIDAS: cuotas de más de 20 millones', async () => {
    const q = await pareja({ dia_pago: Number(enDias(-5).slice(8)), canon_centavos: 2_000_000_000 });
    await q.i.abrir(`/mi-contrato/${q.id}/proponer-acuerdo`, { deCero: true });
    await dejarDeEscribir(q.i);
    ver(q.i, 'cuotas de más de 20 millones');
    expect(errorDe('vista-previa')).toMatchObject({ codigo: 'CUOTAS_INVALIDAS' });
    expect(q.i.dice()).toContain('Cada cuota puede ser de hasta 20 millones. Usa más cuotas.');
  });

  it('RESPONDE_LA_OTRA_PARTE, NO_ES_TU_PROPUESTA, ACUERDO_NO_VIGENTE y CUOTA_INVALIDA', async () => {
    const q = await nueva();
    const { a, i, id } = q;
    const { id: acuerdoId } = await proponer(q);
    expect(await fallaDe(a, () => aceptarAcuerdo('arrendador', id, acuerdoId))).toMatchObject({
      codigo: 'RESPONDE_LA_OTRA_PARTE', texto: MENSAJES_ERROR.RESPONDE_LA_OTRA_PARTE,
    });
    expect(await fallaDe(i, () => retirarAcuerdo('inquilino', id, acuerdoId))).toMatchObject({
      codigo: 'NO_ES_TU_PROPUESTA', texto: MENSAJES_ERROR.NO_ES_TU_PROPUESTA,
    });
    await i.pide(() => aceptarAcuerdo('inquilino', id, acuerdoId));
    expect(await fallaDe(a, () => anotar({ concepto: 'CUOTA_ACUERDO', monto_centavos: 1_000_000 }, id))).toMatchObject({
      codigo: 'CUOTA_INVALIDA', texto: MENSAJES_ERROR.CUOTA_INVALIDA,
    });
    // Lo terminan entre los dos mientras uno todavía lo mira.
    await i.abrir(`/mi-contrato/${id}/acuerdo`, { deCero: true });
    await i.tocar('terminar-acuerdo');
    await mientras(i, a, () => terminarAcuerdo('arrendador', id, acuerdoId));
    await mientras(i, i, () => responderTerminar('inquilino', id, acuerdoId, 'ACEPTO'));
    await i.tocar('confirmar-terminar');
    expect(errorDe('/terminar')).toMatchObject({ codigo: 'ACUERDO_NO_VIGENTE' });
    ver(i, 'acuerdo no vigente');
    expect(i.dice()).toContain('Se terminó antes');
    expect(i.dice()).toContain('Lo que faltaba volvió a sus meses.');
  });
});
declare const process: { stdout: { write(t: string): void } };
