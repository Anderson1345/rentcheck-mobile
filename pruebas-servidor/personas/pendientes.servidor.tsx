// Lo que espera respuesta en los dos inicios: cada cosa que manda el servidor se ve, lleva a su pantalla y desaparece al
// responderla.
import { aceptarAcuerdo, listarAcuerdos, noAceptarAcuerdo, proponerAcuerdo } from '../../src/api/acuerdos';
import { cancelarTerminacion, solicitarTerminacion } from '../../src/api/contratos';
import { enviarActa, guardarActa, listarActas, aceptarActa } from '../../src/api/entrega';
import { cancelarTerminacionInquilino, solicitarTerminacionInquilino } from '../../src/api/inquilino';
import { subirFotoInventario } from '../../src/api/inventario';
import {
  cambiarEstadoSolicitud,
  crearSolicitud,
  obtenerSolicitud,
  pedirDescuento,
  pedirQuitarDescuento,
  proponerCobro,
  responderArreglo,
  responderCobro,
  responderQuitarDescuento,
} from '../../src/api/mantenimiento';
import { anotarPago, aprobarPago, reportarPago, resolverDesacuerdoPago, responderPago } from '../../src/api/pagos';
import type { PanelArrendador } from '../../src/api/panel';
import { pedirAnulacion, responderAnulacion } from '../../src/api/papeles';
import { confirmarReparto, crearRegla, listarMisPartes, marcarParteDada, marcarParteRecibida, rechazarReclamo, reclamarParte, vistaPreviaReparto } from '../../src/api/reparto';
import { emitirPazYSalvo } from '../../src/api/recibos';
import { configurarServicios, pagarFactura, subirFacturaServicio } from '../../src/api/servicios';
import { archivo } from '../archivos';
import { activar, clave, contrato, enDias, mesHace, pareja, type Pareja, type Persona } from '../personas';
import { red } from '../red';
import { saltarADia, volverAlPresente } from '../tiempo';
import { anotar, anotarTexto, unidadNueva } from './comun';

const MILLON = 100_000_000;
afterAll(volverAlPresente);

/** Los pendientes que manda el servidor en el inicio de quien vive ahí. */
async function manda(p: Pareja) {
  await p.i.abrir('/mi-panel', { deCero: true });
  const c = (red.ultima(/GET \/inquilino\/contratos$/)?.respuesta as { id: string; pendientes: Record<string, { cantidad: number }> }[]).find((x) => x.id === p.id)!;
  return Object.entries(c.pendientes).filter(([, v]) => v.cantidad > 0).map(([k]) => k);
}
/** Se ve en el Inicio, el toque lleva a una pantalla que existe y ahí se puede responder. */
async function elInquilino(p: Pareja, grupo: string, ve: string, tira: string, ahi: RegExp, responder: () => Promise<unknown>) {
  const { i } = p;
  expect(await manda(p)).toContain(grupo);
  anotar(i, `inicio con ${grupo}`);
  expect(i.dice()).toContain(ve);
  await i.tocar(i.hayBoton(tira) ? tira : `por-responder-${tira}`);
  await i.seguir();
  anotar(i, `${grupo}, su pantalla`);
  expect(i.dice()).toMatch(ahi);
  await responder();
  expect(await manda(p)).not.toContain(grupo);
  expect(i.dice()).not.toContain(ve);
}
/** Lo mismo en «Lo que te toca», donde salen todas. */
async function elArrendador(a: Persona, tarea: string, ve: string, ahi: RegExp, responder: () => Promise<unknown>) {
  await a.abrir('/panel', { deCero: true });
  anotar(a, `inicio con ${tarea}`);
  await a.abrir('/pendientes', { deCero: true });
  anotar(a, 'lo que te toca');
  expect(a.dice()).toContain(ve);
  const fila = a.raiz!.root.findAll((n) => String(n.props.testID ?? '').startsWith(`tarea-${tarea}`) && n.props.onPress)[0];
  await a.tocar(fila.props.testID as string);
  await a.seguir();
  anotar(a, `${tarea}, su pantalla`);
  expect(a.dice()).toMatch(ahi);
  await responder();
  await a.abrir('/pendientes', { deCero: true });
  expect(a.dice()).not.toContain(ve);
}
const anota = (p: Pareja, hace: number, medio = 'EFECTIVO') =>
  p.a.pide(() => anotarPago(p.id, { periodo: mesHace(hace), monto_centavos: MILLON, fecha: enDias(-1), medio } as never, clave()));
const pide = (p: Pareja) =>
  p.i.pide(() => crearSolicitud({ unidadId: p.unidadId, descripcion: 'Gotea la llave', urgencia: 'ALTO', adjunto: null, claveIdempotencia: clave() }));
const listo = (p: Pareja, id: string, costo?: number) =>
  p.a.pide(() => cambiarEstadoSolicitud(id, 'RESUELTO', costo ? { costo_centavos: costo } : {}));
const CUOTAS = { cubre: [{ concepto: 'CANON' as const, periodo: mesHace(1) }], iguales: { cantidad: 2, primera: enDias(3), cada: 'MES' } };

/** Empezó ayer y su primer pago es en dos días. */
const RECIENTE = () => ({ fecha_inicio: enDias(-1), fecha_fin: enDias(364), dia_pago: Number(enDias(2).slice(8)) });

describe('quien vive ahí', () => {
  let p: Pareja;
  beforeAll(async () => {
    p = await pareja();
  });
  it('un pago anotado, varios, y un desacuerdo', async () => {
    const uno = await anota(p, 2);
    await elInquilino(p, 'pagos_anotados_sin_responder', 'Marta anotó que pagaste', 'Responder', /¿Está bien|está bien/i, () =>
      p.i.pide(() => responderPago(uno.id, { respuesta: 'NO_FUE_ASI', texto: 'Fue por transferencia' } as never)),
    );
    anotar(p.i, 'con desacuerdo');
    await elInquilino(p, 'desacuerdos_abiertos', 'No coinciden en un pago', 'Aclararlo', /versi/i, async () => {
      await p.i.pide(() => resolverDesacuerdoPago('inquilino', uno.id, 'SI_FUE_ASI'));
    });
  });
  it('un arreglo listo, la parte que le proponen pagar, y quitar un descuento', async () => {
    const { id } = await pide(p);
    await listo(p, id, 10_000_000);
    await elInquilino(p, 'arreglos_por_responder', '¿Quedó bien el arreglo?', 'Responder', /Quedó bien|sigue dañado/i, () => p.i.pide(() => responderArreglo(id, 'QUEDO_BIEN')));
    await p.a.pide(() => proponerCobro(id, 5_000_000, 'Fue por mal uso'));
    const cobro = async () => (await p.a.pide(() => obtenerSolicitud(id))).cobros!.at(-1)!;
    await elInquilino(p, 'cobros_por_responder', 'Marta te propone pagar un arreglo', 'Responder', /\$50\.000/, async () => {
      const c = await cobro();
      await p.i.pide(() => responderCobro('inquilino', id, c.id, 'NO_ACEPTO'));
    });
  });
  it('un descuento que le piden, y quitarlo después', async () => {
    // Recién empezado y sin deuda: lo que se descuenta es de un mes que no se ha vencido.
    const q = await pareja(RECIENTE());
    const otra = (await pide(q)).id;
    await listo(q, otra);
    await q.i.pide(() => responderArreglo(otra, 'QUEDO_BIEN'));
    await q.i.pide(() => pedirDescuento(otra, 8_000_000, 'Lo pagué yo', archivo('factura.jpg')));
    const suyo = (await q.a.pide(() => obtenerSolicitud(otra))).cobros!.at(-1)!;
    await elArrendador(q.a, 'cobros', 'Un descuento, Unidad principal', /\$80\.000/, () => q.a.pide(() => responderCobro('arrendador', otra, suyo.id, 'ACEPTO')));
    await q.a.pide(() => pedirQuitarDescuento('arrendador', otra, suyo.id));
    await elInquilino(q, 'cobros_por_responder', 'Marta pide quitar un descuento', 'Responder', /ya no se descuent/i, () =>
      q.i.pide(() => responderQuitarDescuento('inquilino', otra, suyo.id, 'NO_ACEPTO')),
    );
  });
  it('un acuerdo propuesto y la entrega', async () => {
    const { id: acuerdo } = await p.a.pide(() => proponerAcuerdo('arrendador', p.id, CUOTAS as never));
    await elInquilino(p, 'acuerdos_por_responder', 'Marta te propuso un acuerdo de pago', 'Responder', /cuotas/, () => p.i.pide(() => noAceptarAcuerdo('inquilino', p.id, acuerdo)));
    await p.a.pide(async () => {
      await subirFotoInventario(p.id, archivo('sala.jpg'), 'ENTREGA', 'Sala');
      await guardarActa(p.id, 'ENTREGA', { juegos_de_llaves: 1, lectura_agua: null, lectura_luz: null, lectura_gas: null, observacion: null });
      await enviarActa(p.id, 'ENTREGA');
    });
    await elInquilino(p, 'entregas_por_responder', 'Marta te mandó las fotos de la entrega', 'Mirarlas', /Sala/, async () => {
      const [acta] = await p.i.pide(() => listarActas('inquilino', p.id));
      await p.i.pide(() => aceptarActa(p.id, acta.id, []));
    });
  });
  it('si quien arrienda pide terminar antes, también lo sabe', async () => {
    await p.a.pide(() => solicitarTerminacion(p.id, 'Voy a vender', enDias(40)));
    await p.i.abrir('/mi-panel', { deCero: true });
    anotar(p.i, 'con terminación pedida');
    expect(p.i.dice()).toContain('Marta quiere terminar el contrato antes');
    await p.i.tocar(p.i.hayBoton('Responder') ? 'Responder' : 'por-responder-terminacion');
    await p.i.seguir();
    anotar(p.i, 'la solicitud');
    expect(p.i.dice()).toContain('Voy a vender');
    await p.a.pide(() => cancelarTerminacion(p.id));
    await p.i.abrir('/mi-panel', { deCero: true });
    expect(p.i.dice()).not.toContain('terminar el contrato antes');
  });
  it('una cuota vencida', async () => {
    const q = await pareja();
    const { id: acuerdo } = await q.a.pide(() => proponerAcuerdo('arrendador', q.id, CUOTAS as never));
    await q.i.pide(() => aceptarAcuerdo('inquilino', q.id, acuerdo));
    await saltarADia(6);
    await q.a.entrar();
    await q.i.entrar();
    await elInquilino(q, 'cuotas_vencidas', 'La cuota 1 está vencida', 'Pagar la cuota', /Cuota 1 del acuerdo/, async () => {
      const { acuerdos } = await q.a.pide(() => listarAcuerdos('arrendador', q.id));
      const [c] = acuerdos[0].cuotas;
      await q.a.pide(() => anotarPago(q.id, { concepto: 'CUOTA_ACUERDO', cuota_id: c.id, monto_centavos: c.valor_centavos, fecha: enDias(0), medio: 'TRANSFERENCIA' } as never, clave()));
    });
    await volverAlPresente();
  }, 200_000);
});

describe('quien arrienda', () => {
  let p: Pareja;
  beforeAll(async () => {
    await volverAlPresente();
    p = await pareja();
  });
  it('un pago por revisar, un arreglo pedido, un acuerdo que le piden y quien quiere irse', async () => {
    const pago = await p.i.pide(() =>
      reportarPago({ contratoId: p.id, periodo: mesHace(2), montoCentavos: MILLON, fechaReportada: enDias(-1), comprobante: archivo('comprobante.jpg'), claveIdempotencia: clave() }),
    );
    await elArrendador(p.a, 'comprobantes', 'Revisar 1 pago', /1 pago por revisar/, () => p.a.pide(() => aprobarPago(pago.id)));
    const { id } = await pide(p);
    await elArrendador(p.a, 'solicitudes', 'Ver 1 arreglo', /Gotea la llave/, () => listo(p, id));
    const { id: acuerdo } = await p.i.pide(() => proponerAcuerdo('inquilino', p.id, CUOTAS as never));
    await elArrendador(p.a, 'acuerdos', 'cuerdo', /cuotas/, () => p.a.pide(() => noAceptarAcuerdo('arrendador', p.id, acuerdo)));
    await p.i.pide(() => solicitarTerminacionInquilino(p.id, 'Me voy', enDias(30)));
    await elArrendador(p.a, 'terminaciones', '1 terminación', /irse|terminar|solicitud/i, async () => {
      await p.i.pide(() => cancelarTerminacionInquilino(p.id));
    });
  });
  it('varios desacuerdos: la fila lleva a donde están', async () => {
    for (const hace of [1, 0]) {
      const pago = await anota(p, hace);
      await p.i.pide(() => responderPago(pago.id, { respuesta: 'NO_FUE_ASI', texto: 'No' } as never));
    }
    await p.a.abrir('/pendientes', { deCero: true });
    anotar(p.a, 'dos desacuerdos');
    expect(p.a.dice()).toContain('Aclarar 2 desacuerdos');
    await p.a.tocar('tarea-desacuerdos');
    await p.a.seguir();
    anotar(p.a, 'dos desacuerdos, a dónde lleva');
    expect(p.a.dice()).toMatch(/coinciden|versiones|acuerdo/i);
  });
  it('los servicios: uno por confirmar, una parte por confirmar y un reclamo; y la parte por dar', async () => {
    const q = await pareja();
    const dos = await unidadNueva(q.a, q.inmuebleId, 'Apto 2');
    const c2 = await contrato(q.a, { unidad_id: dos.id }, 'Laura Gil');
    const otra = await activar(c2.codigo_acceso!.codigo, 'Laura Gil');
    const desde = mesHace(0).slice(0, 7);
    await q.a.pide(async () => {
      for (const u of [q.unidadId, dos.id])
        await configurarServicios(q.inmuebleId, u, [{ servicio: 'LUZ', modo: 'QUIEN_VIVE_AHI' }, { servicio: 'AGUA', modo: 'SE_REPARTE' }] as never, desde);
      await crearRegla(q.inmuebleId, { servicio: 'AGUA', metodo: 'PARTES_IGUALES', participantes: [q.unidadId, dos.id].map((unidad_id) => ({ unidad_id })), desde } as never);
      const f = await subirFacturaServicio({ rol: 'arrendador', inmuebleId: q.inmuebleId }, { servicio: 'AGUA', mes: desde, valorCentavos: 10_000_000, foto: archivo('factura.jpg'), comprobante: null }, clave());
      const previa = await vistaPreviaReparto(f.id);
      await confirmarReparto(f.id, previa.huella!);
    });
    await q.i.abrir('/mi-panel', { deCero: true });
    anotar(q.i, 'con una parte');
    expect(q.i.dice()).toContain('Tu parte');
    const [parte] = await q.i.pide(() => listarMisPartes(q.id));
    await q.i.pide(() => marcarParteDada(q.id, parte.id, 'EFECTIVO'));
    await q.i.abrir('/mi-panel', { deCero: true });
    expect(q.i.dice()).not.toContain('Tu parte');
    await elArrendador(q.a, 'partes', 'Confirmar 1 parte de un recibo', /\$50\.000/, () => q.a.pide(() => marcarParteRecibida(parte.id)));
    const suya = (await otra.pide(() => listarMisPartes(c2.id)))[0];
    await otra.pide(() => reclamarParte(c2.id, suya.id, 'OTRO' as never, 'No vivía ahí todo el mes', null));
    await elArrendador(q.a, 'reclamos', 'Responder 1 reclamo', /Laura/, async () => {
      const { reclamos_de_partes: r } = (red.ultima(/GET \/arrendadores\/panel/)?.respuesta as PanelArrendador).pendientes;
      await q.a.pide(() => rechazarReclamo(r!.elementos[0].reclamo_id, 'Sí vivía ahí'));
    });
    const f = await q.i.pide(() => subirFacturaServicio({ rol: 'inquilino', contratoId: q.id }, { servicio: 'LUZ', mes: desde, valorCentavos: 7_000_000, foto: archivo('factura.jpg'), comprobante: null }, clave()));
    await q.i.pide(() => pagarFactura('inquilino', q.id, f.id, enDias(0), null));
    await elArrendador(q.a, 'servicios', 'Confirmar 1 servicio', /\$70\.000/, async () => {
      const { confirmarPagoFactura } = jest.requireActual('../../src/api/servicios');
      if (confirmarPagoFactura) await q.a.pide(() => confirmarPagoFactura('arrendador', q.id, f.id));
      else await q.a.pide(() => pagarFactura('arrendador', q.id, f.id, enDias(0), archivo('comprobante.jpg')));
    });
  });
  it('un paz y salvo por anular', async () => {
    const q = await pareja(RECIENTE());
    const { documento } = await q.a.pide(() => emitirPazYSalvo(q.id));
    await q.a.pide(() => pedirAnulacion(q.id, documento.id, 'DATO_EQUIVOCADO', 'Es de otro mes'));
    await elInquilino(q, 'anulaciones_por_responder', 'Marta pide anular un paz y salvo', 'Mirarlo', /anular/i, () => q.i.pide(() => responderAnulacion(q.id, documento.id, 'ACEPTO')));
  });
});
