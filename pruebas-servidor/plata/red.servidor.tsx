// Todo lo que se envía en la plata con el servidor apagado, cayéndose a mitad y lento (8 s): la app lo dice, no pierde lo
// escrito, no lo hace dos veces y el botón vuelve a servir. Las piezas del guion son las de personas/red.servidor.tsx.
import { act } from 'react-test-renderer';

import { listarAcuerdos, previaDeAcuerdo, proponerAcuerdo, aceptarAcuerdo, terminarAcuerdo } from '../../src/api/acuerdos';
import { obtenerMiSaldoAnterior, obtenerSaldoAnterior } from '../../src/api/existente';
import { obtenerCierre } from '../../src/api/historia';
import { pedirDescuento, proponerCobro, responderCobro } from '../../src/api/mantenimiento';
import { pedirAnulacion } from '../../src/api/papeles';
import { anotarPago, anularPago, reportarPago } from '../../src/api/pagos';
import { emitirPazYSalvo, listarPazYSalvo } from '../../src/api/recibos';
import { confirmarReparto, crearRegla, listarMisPartes, listarReglas, obtenerReparto, reclamarParte, vistaPreviaReparto } from '../../src/api/reparto';
import { configurarServicios, listarFacturasDeInmueble, obtenerAlDia, obtenerServicios, pagarFactura, subirFacturaServicio, type DestinoFactura, type TipoServicio } from '../../src/api/servicios';
import { archivo, elegir } from '../archivos';
import { anotar, contestar, marcar, preguntas, tocarYa, vuelveLaSenal } from '../personas/comun';
import { activar, arrendador, clave, contrato, enDias, existente, lugar, mesHace, otraUnidad, type Pareja, type Persona } from '../personas';
import { red } from '../red';
import { pasar } from '../telefono';
import { abrirPago, arreglo, cobroDe, conTresVencidos, cuentaDe, dejarDeEscribir, MILLON, misPagos } from './ayudas';

declare const process: { env: Record<string, string | undefined> };
interface Envio {
  quien: Persona;
  boton: string;
  /** Lo que hay que tocar otra vez para volver a ver el botón o poder usarlo. */
  antes?: string;
  /** El botón de la ventana del teléfono con la que se confirma. */
  pregunta?: string;
  /** Lo que no puede salir dos veces. */
  peticion: RegExp;
  /** Un campo que tiene que seguir escrito. */
  campo?: [string, string];
  /** Cómo quedó en el servidor. */
  quedaron: () => Promise<unknown>;
  esperado: unknown;
}
const MES = mesHace(0).slice(0, 7);

const anotado = ({ a, id }: Pareja, cuerpo: Partial<Parameters<typeof anotarPago>[1]>) =>
  a.pide(() => anotarPago(id, { monto_centavos: MILLON, fecha: enDias(0), medio: 'TRANSFERENCIA', ...cuerpo }, clave()));
const reportado = ({ i, id }: Pareja, periodo: string, medio: 'EFECTIVO' | 'TRANSFERENCIA') =>
  i.pide(() => reportarPago({ contratoId: id, periodo, montoCentavos: 30_000_000, fechaReportada: enDias(0), comprobante: medio === 'EFECTIVO' ? null : archivo('comprobante.jpg'), medio, claveIdempotencia: clave() }));
const estados = async (p: Pareja) => (await misPagos(p)).map((x) => x.estado);

/** Un acuerdo por los tres meses, propuesto por `de`. */
async function acuerdo(p: Pareja, de: 'arrendador' | 'inquilino') {
  const quien = de === 'arrendador' ? p.a : p.i;
  return quien.pide(async () => {
    const cubre = (await listarAcuerdos(de, p.id)).se_puede_cubrir.map((d) => ({ concepto: d.concepto, periodo: d.periodo!.slice(0, 10) }));
    const pedido = { cubre, iguales: { cantidad: 3, primera: enDias(10) } };
    return proponerAcuerdo(de, p.id, { ...pedido, huella: (await previaDeAcuerdo(de, p.id, pedido)).huella });
  });
}
const acuerdos = async (p: Pareja) => (await p.a.pide(() => listarAcuerdos('arrendador', p.id))).acuerdos.map((x) => x.estado);

const subir = (quien: Persona, destino: DestinoFactura, servicio: TipoServicio) =>
  quien.pide(() => subirFacturaServicio(destino, { servicio, mes: MES, valorCentavos: 6_000_000, foto: archivo('factura.jpg'), comprobante: null }, clave()));
async function conServicios() {
  const p = await conTresVencidos();
  await p.a.pide(() => configurarServicios(p.inmuebleId, p.unidadId, [{ servicio: 'LUZ', modo: 'QUIEN_VIVE_AHI' }, { servicio: 'AGUA', modo: 'SE_REPARTE' }]));
  const facturas = async () => (await p.i.pide(() => obtenerAlDia('inquilino', p.id, MES))).servicios.find((s) => s.servicio === 'LUZ')!.facturas;
  return { ...p, facturas };
}
/** El agua del edificio, con dos arriendos. `repartida`: ya se les mandó. */
async function conReparto(repartida = true) {
  const a = await arrendador();
  const { inmueble, unidad } = await lugar(a);
  const segunda = await otraUnidad(a, inmueble.id, 'Apto 2');
  const c = await contrato(a, { unidad_id: unidad.id });
  await contrato(a, { unidad_id: segunda.id }, 'Julia Mora');
  const i = await activar(c.codigo_acceso!.codigo);
  for (const u of [unidad, segunda]) {
    await a.pide(() => configurarServicios(inmueble.id, u.id, [{ servicio: 'AGUA', modo: 'SE_REPARTE' }, { servicio: 'INTERNET', modo: 'SE_REPARTE' }]));
  }
  await a.pide(() => crearRegla(inmueble.id, { servicio: 'AGUA', metodo: 'PARTES_IGUALES', participantes: [unidad, segunda].map((u) => ({ unidad_id: u.id })) }));
  const f = await subir(a, { rol: 'arrendador', inmuebleId: inmueble.id }, 'AGUA');
  if (repartida) await a.pide(async () => confirmarReparto(f.id, (await vistaPreviaReparto(f.id)).huella));
  const parte = async () => (await i.pide(() => listarMisPartes(c.id)))[0];
  const ruta = (x = '', params = '') => `/recibo-compartido/${f.id}${x}?inmuebleId=${inmueble.id}&mes=${MES}${params}`;
  return { a, i, id: c.id, inmuebleId: inmueble.id, unidadId: unidad.id, facturaId: f.id, parte, ruta };
}
const reclamo = async (r: Awaited<ReturnType<typeof conReparto>>) => {
  const { id } = await r.parte();
  return (await r.i.pide(() => reclamarParte(r.id, id, 'VALOR_NO_COINCIDE', 'Mira la foto', null))).reclamos.at(-1)!;
};
/** Al día, para que salga un paz y salvo. */
async function alDia() {
  const a = await arrendador();
  const { inmueble, unidad } = await lugar(a);
  const c = await contrato(a, { unidad_id: unidad.id, dia_pago: Number(enDias(-5).slice(8)), fecha_inicio: enDias(-40) });
  const p: Pareja = { a, i: await activar(c.codigo_acceso!.codigo), id: c.id, unidadId: unidad.id, inmuebleId: inmueble.id };
  for (const m of (await cuentaDe(p)).periodos) await anotado(p, { periodo: m.periodo.slice(0, 10) });
  return p;
}
const paces = async (p: Pareja) => (await p.a.pide(() => listarPazYSalvo(p.id))).length;

const preparar: Record<string, () => Promise<Envio>> = {
  'una transferencia': async () => {
    const p = await conTresVencidos();
    await p.i.abrir({ pathname: '/reportar-pago', params: { contratoId: p.id, periodo: p.P[0] } }, { deCero: true });
    elegir('comprobante.jpg');
    await p.i.tocar('Tomar foto');
    await p.i.escribir('Cuánto pagaste', '300000');
    return { quien: p.i, boton: 'enviar-comprobante', peticion: /POST \/pagos$/, campo: ['Cuánto pagaste', '300.000'], quedaron: () => estados(p), esperado: ['PENDIENTE'] };
  },
  'el efectivo': async () => {
    const p = await conTresVencidos();
    await p.i.abrir({ pathname: '/reportar-pago', params: { contratoId: p.id, periodo: p.P[0], medio: 'EFECTIVO' } }, { deCero: true });
    await p.i.escribir('¿Cuánto le diste?', '250000');
    return { quien: p.i, boton: 'enviar-efectivo', peticion: /POST \/pagos$/, campo: ['¿Cuánto le diste?', '250.000'], quedaron: () => estados(p), esperado: ['PENDIENTE'] };
  },
  'anotar un pago': async () => {
    const p = await conTresVencidos();
    await p.a.abrir({ pathname: '/me-pago', params: { contratoId: p.id, periodo: p.P[0] } }, { deCero: true });
    await p.a.escribir('¿Cuánto te dio?', '260000');
    await marcar(p.a, 'Transferencia');
    return { quien: p.a, boton: 'anotar', peticion: /POST \/contratos\/.*\/pagos$/, campo: ['¿Cuánto te dio?', '260.000'], quedaron: () => estados(p), esperado: ['APROBADO'] };
  },
  'aprobar': async () => {
    const p = await conTresVencidos();
    const pago = await reportado(p, p.P[0], 'TRANSFERENCIA');
    await abrirPago(p.a, p.id, pago.id, { deCero: true });
    await p.a.tocar('Sí, ya me llegó');
    return { quien: p.a, antes: 'Sí, ya me llegó', boton: 'confirmar-aprobar', peticion: /PATCH \/pagos/, quedaron: () => estados(p), esperado: ['APROBADO'] };
  },
  'no aprobar': async () => {
    const p = await conTresVencidos();
    const pago = await reportado(p, p.P[0], 'TRANSFERENCIA');
    await abrirPago(p.a, p.id, pago.id, { deCero: true });
    await p.a.tocar('rechazar-con-motivo');
    await marcar(p.a, 'Otro motivo');
    await p.a.escribir('Mensaje para Camilo', 'Es de otro mes');
    return { quien: p.a, boton: 'confirmar-rechazo', peticion: /PATCH \/pagos/, campo: ['Mensaje para Camilo', 'Es de otro mes'], quedaron: () => estados(p), esperado: ['RECHAZADO'] };
  },
  'no recibí el efectivo': async () => {
    const p = await conTresVencidos();
    const pago = await reportado(p, p.P[0], 'EFECTIVO');
    await abrirPago(p.a, p.id, pago.id, { deCero: true });
    await p.a.tocar('rechazar-con-motivo');
    await marcar(p.a, 'No la he recibido');
    await p.a.escribir('Mensaje para Camilo', 'No me los dio');
    return { quien: p.a, boton: 'confirmar-rechazo', peticion: /PATCH \/pagos/, campo: ['Mensaje para Camilo', 'No me los dio'], quedaron: async () => (await misPagos(p))[0].desacuerdo?.versiones.length, esperado: 2 };
  },
  'anular un pago': async () => {
    const p = await conTresVencidos();
    const pago = await anotado(p, { periodo: p.P[0] });
    await p.a.abrir(`/pago/${pago.id}/anular`, { deCero: true });
    await marcar(p.a, 'Otro motivo');
    await p.a.escribir('Cuéntale algo más a Camilo', 'Lo anoté dos veces');
    await marcar(p.a, 'casilla-entiendo');
    return { quien: p.a, boton: 'boton-decision', peticion: /\/anular$/, campo: ['Cuéntale algo más a Camilo', 'Lo anoté dos veces'], quedaron: () => estados(p), esperado: ['ANULADO'] };
  },
  'está bien lo anotado': async () => {
    const p = await conTresVencidos();
    const pago = await anotado(p, { periodo: p.P[0] });
    await abrirPago(p.i, p.id, pago.id, { deCero: true });
    return { quien: p.i, boton: 'esta-bien', peticion: /\/respuesta$/, quedaron: async () => (await misPagos(p))[0].respuesta_inquilino, esperado: 'CONFIRMO' };
  },
  'no fue así': async () => {
    const p = await conTresVencidos();
    const pago = await anotado(p, { periodo: p.P[0] });
    await abrirPago(p.i, p.id, pago.id, { deCero: true });
    await p.i.tocar('no-fue-asi');
    await p.i.escribir('Cuenta qué pasó (opcional)', 'Fueron dos millones');
    return { quien: p.i, boton: 'confirmar-contar', peticion: /\/respuesta$/, campo: ['Cuenta qué pasó (opcional)', 'Fueron dos millones'], quedaron: async () => (await misPagos(p))[0].desacuerdo?.versiones.length, esperado: 1 };
  },
  'no estoy de acuerdo con lo anulado': async () => {
    const p = await conTresVencidos();
    const pago = await anotado(p, { periodo: p.P[0] });
    await p.a.pide(() => anularPago(pago.id, { motivo: 'PAGO_REPETIDO' }));
    await abrirPago(p.i, p.id, pago.id, { deCero: true });
    await p.i.tocar('no-estoy-de-acuerdo');
    await p.i.escribir('Cuenta qué pasó (opcional)', 'No estaba repetido');
    return { quien: p.i, boton: 'confirmar-contar', peticion: /POST .*desacuerdo/, campo: ['Cuenta qué pasó (opcional)', 'No estaba repetido'], quedaron: async () => (await misPagos(p))[0].desacuerdo?.versiones.length, esperado: 1 };
  },
  'corregir el saldo de antes': async () => {
    const a = await arrendador();
    const c = await existente(a, { saldo_anterior_centavos: 20_000_000 });
    await a.abrir(`/contrato/${c.id}/saldo?corregir=1`, { deCero: true });
    await a.escribir('¿Cuánto en total?', '350000');
    return { quien: a, boton: 'Guardar', peticion: /PATCH .*saldo-anterior/, campo: ['¿Cuánto en total?', '350.000'], quedaron: async () => (await a.pide(() => obtenerSaldoAnterior(c.id))).inicial, esperado: 35_000_000 };
  },
  'no estoy de acuerdo con el saldo': async () => {
    const a = await arrendador();
    const c = await existente(a, { saldo_anterior_centavos: 20_000_000 });
    const i = await activar(c.codigo_acceso!.codigo);
    await i.abrir(`/mi-contrato/${c.id}/saldo`, { deCero: true });
    await i.tocar('Ese saldo no es así');
    await i.escribir('Cuenta qué pasó (opcional)', 'Eran cien mil');
    return { quien: i, boton: 'confirmar-contar', peticion: /POST .*desacuerdo/, campo: ['Cuenta qué pasó (opcional)', 'Eran cien mil'], quedaron: async () => (await i.pide(() => obtenerMiSaldoAnterior(c.id))).desacuerdo?.versiones.length, esperado: 1 };
  },
  'proponer una parte del arreglo': async () => {
    const p = await conTresVencidos();
    const id = await arreglo(p, 20_000_000);
    await p.a.abrir(`/mantenimiento/${id}/proponer`, { deCero: true });
    await p.a.escribir('¿Por qué se lo propones?', 'Fue un golpe');
    return { quien: p.a, boton: 'Proponérselo a Camilo', peticion: /POST .*\/cobros$/, campo: ['¿Por qué se lo propones?', 'Fue un golpe'], quedaron: async () => (await cobroDe(p.a, id)).estado, esperado: 'PROPUESTO' };
  },
  'aceptar la parte del arreglo': async () => {
    const p = await conTresVencidos();
    const id = await arreglo(p, 20_000_000);
    await p.a.pide(() => proponerCobro(id, 10_000_000, 'Fue un golpe'));
    await p.i.abrir(`/solicitud/${id}/cobro?cobroId=${(await cobroDe(p.i, id)).id}`, { deCero: true });
    await marcar(p.i, 'casilla-entiendo');
    return { quien: p.i, boton: 'boton-decision', peticion: /\/respuesta$/, quedaron: async () => (await cobroDe(p.a, id)).estado, esperado: 'ACEPTADO' };
  },
  'no aceptar la parte del arreglo': async () => {
    const p = await conTresVencidos();
    const id = await arreglo(p, 20_000_000);
    await p.a.pide(() => proponerCobro(id, 10_000_000, 'Fue un golpe'));
    await p.i.abrir(`/solicitud/${id}/cobro?cobroId=${(await cobroDe(p.i, id)).id}`, { deCero: true });
    return { quien: p.i, boton: 'no-acepto', peticion: /\/respuesta$/, quedaron: async () => (await cobroDe(p.a, id)).estado, esperado: 'NO_ACEPTADO' };
  },
  'pedir un descuento': async () => {
    const p = await conTresVencidos();
    const id = await arreglo(p);
    await p.i.abrir(`/solicitud/${id}/descuento`, { deCero: true });
    await p.i.escribir('Lo que dice la factura', '200000');
    await dejarDeEscribir(p.i);
    elegir('papel.pdf');
    await p.i.tocar('Subir PDF');
    return { quien: p.i, boton: 'Pedírselo a Marta', peticion: /POST .*\/cobros$/, campo: ['Lo que dice la factura', '200.000'], quedaron: async () => (await cobroDe(p.a, id)).estado, esperado: 'PROPUESTO' };
  },
  'pedir que ya no se descuente': async () => {
    const p = await conTresVencidos();
    const id = await arreglo(p);
    await p.i.pide(() => pedirDescuento(id, 200_000_000, '', archivo('factura.jpg')));
    const cobro = await cobroDe(p.a, id);
    await p.a.pide(() => responderCobro('arrendador', id, cobro.id, 'ACEPTO'));
    await p.i.abrir(`/solicitud/${id}/cobro?cobroId=${cobro.id}`, { deCero: true });
    return { quien: p.i, boton: 'pedir-quitar', peticion: /quitar-descuento/, quedaron: async () => (await cobroDe(p.a, id)).quitar_pedido_por, esperado: 'INQUILINO' };
  },
  'proponer un acuerdo': async () => {
    const p = await conTresVencidos();
    await p.a.abrir(`/contrato/${p.id}/proponer-acuerdo`, { deCero: true });
    await dejarDeEscribir(p.a);
    return { quien: p.a, boton: 'proponer', peticion: /POST .*\/acuerdos$/, quedaron: () => acuerdos(p), esperado: ['PROPUESTO'] };
  },
  'proponer otro plazo': async () => {
    const p = await conTresVencidos();
    const { id } = await acuerdo(p, 'arrendador');
    await p.i.abrir(`/mi-contrato/${p.id}/acuerdo?acuerdoId=${id}`, { deCero: true });
    await p.i.tocar('otro-plazo');
    await p.i.seguir();
    await dejarDeEscribir(p.i);
    return { quien: p.i, boton: 'proponer', peticion: /POST .*\/acuerdos$/, quedaron: () => acuerdos(p), esperado: ['PROPUESTO', 'REEMPLAZADO'] };
  },
  'aceptar un acuerdo': async () => {
    const p = await conTresVencidos();
    await acuerdo(p, 'arrendador');
    await p.i.abrir(`/mi-contrato/${p.id}/acuerdo`, { deCero: true });
    await marcar(p.i, 'casilla-entiendo');
    return { quien: p.i, boton: 'boton-decision', peticion: /\/aceptar$/, quedaron: () => acuerdos(p), esperado: ['VIGENTE'] };
  },
  'no aceptar un acuerdo': async () => {
    const p = await conTresVencidos();
    await acuerdo(p, 'arrendador');
    await p.i.abrir(`/mi-contrato/${p.id}/acuerdo`, { deCero: true });
    return { quien: p.i, boton: 'no-acepto', peticion: /no-aceptar$/, quedaron: () => acuerdos(p), esperado: ['NO_ACEPTADO'] };
  },
  'pedir terminar el acuerdo': async () => {
    const p = await conTresVencidos();
    const { id } = await acuerdo(p, 'arrendador');
    await p.i.pide(() => aceptarAcuerdo('inquilino', p.id, id));
    await p.i.abrir(`/mi-contrato/${p.id}/acuerdo`, { deCero: true });
    await p.i.tocar('terminar-acuerdo');
    return { quien: p.i, boton: 'confirmar-terminar', peticion: /\/terminar$/, quedaron: async () => (await p.a.pide(() => listarAcuerdos('arrendador', p.id))).acuerdos[0].terminar_pedido_por, esperado: 'INQUILINO' };
  },
  'aceptar que el acuerdo termine': async () => {
    const p = await conTresVencidos();
    const { id } = await acuerdo(p, 'arrendador');
    await p.i.pide(() => aceptarAcuerdo('inquilino', p.id, id));
    await p.i.pide(() => terminarAcuerdo('inquilino', p.id, id));
    await p.a.abrir(`/contrato/${p.id}/acuerdo`, { deCero: true });
    await marcar(p.a, 'casilla-entiendo');
    return { quien: p.a, boton: 'boton-decision', peticion: /terminar/, quedaron: async () => (await cuentaDe(p)).acuerdo_vigente, esperado: null };
  },
  'pagar una cuota': async () => {
    const p = await conTresVencidos();
    const { id } = await acuerdo(p, 'arrendador');
    await p.i.pide(() => aceptarAcuerdo('inquilino', p.id, id));
    await p.i.abrir(`/mi-contrato/${p.id}/abonar?cuotaId=${(await cuentaDe(p)).acuerdo_vigente!.cuota_que_toca}`, { deCero: true });
    await p.i.escribir('¿Cuánto pagaste?', '250000');
    elegir('comprobante.jpg');
    await p.i.tocar('Tomar foto');
    return { quien: p.i, boton: 'enviar-abono', peticion: /POST \/pagos$/, campo: ['¿Cuánto pagaste?', '250.000'], quedaron: () => estados(p), esperado: ['PENDIENTE'] };
  },
  'decir quién paga un servicio': async () => {
    const p = await conTresVencidos();
    await p.a.abrir(`/inmueble/${p.inmuebleId}/unidad/${p.unidadId}/quien-paga?servicio=LUZ`, { deCero: true });
    await marcar(p.a, 'modo-QUIEN_VIVE_AHI');
    return { quien: p.a, boton: 'guardar-servicio', peticion: /(PUT|POST|PATCH) .*servicios/, quedaron: async () => (await p.a.pide(() => obtenerServicios(p.inmuebleId, p.unidadId))).servicios.find((s) => s.servicio === 'LUZ')?.actual?.modo, esperado: 'QUIEN_VIVE_AHI' };
  },
  'subir un recibo': async () => {
    const p = await conServicios();
    await p.i.abrir(`/mi-contrato/${p.id}/subir-recibo?servicio=LUZ&mes=${MES}`, { deCero: true });
    elegir('factura.jpg');
    await p.i.tocar('Tomar foto');
    await p.i.escribir('Valor', '85321');
    await marcar(p.i, 'Todavía no');
    return { quien: p.i, boton: 'guardar-recibo', peticion: /POST .*facturas/, campo: ['Valor', '85.321'], quedaron: async () => (await p.facturas()).length, esperado: 1 };
  },
  'anotar que se pagó un recibo': async () => {
    const p = await conServicios();
    const f = await subir(p.i, { rol: 'inquilino', contratoId: p.id }, 'LUZ');
    await p.i.abrir(`/mi-contrato/${p.id}/pago-recibo?servicio=LUZ&mes=${MES}&facturaId=${f.id}`, { deCero: true });
    return { quien: p.i, boton: 'guardar-pago-recibo', peticion: /\/pago$/, quedaron: async () => (await p.facturas()).map((x) => x.estado), esperado: ['POR_CONFIRMAR'] };
  },
  'confirmar que se pagó un recibo': async () => {
    const p = await conServicios();
    const f = await subir(p.i, { rol: 'inquilino', contratoId: p.id }, 'LUZ');
    await p.i.pide(() => pagarFactura('inquilino', p.id, f.id, enDias(0), null));
    await p.a.abrir(`/contrato/${p.id}/servicio?servicio=LUZ&mes=${MES}`, { deCero: true });
    return { quien: p.a, boton: `confirmar-${f.id}`, peticion: /\/pago$/, quedaron: async () => (await p.facturas()).map((x) => x.estado), esperado: ['PAGADO'] };
  },
  'anular un recibo': async () => {
    const p = await conServicios();
    const f = await subir(p.i, { rol: 'inquilino', contratoId: p.id }, 'LUZ');
    await p.a.abrir(`/contrato/${p.id}/anular-recibo?servicio=LUZ&mes=${MES}&facturaId=${f.id}`, { deCero: true });
    await marcar(p.a, 'motivo-REPETIDA');
    await marcar(p.a, 'casilla-entiendo');
    return { quien: p.a, boton: 'Anular el recibo', peticion: /\/anular$/, quedaron: async () => (await p.facturas()).filter((x) => !x.anulada_en).length, esperado: 0 };
  },
  'decir cómo se reparte': async () => {
    const r = await conReparto();
    await r.a.abrir(`/inmueble/${r.inmuebleId}/regla?servicio=INTERNET`, { deCero: true });
    await marcar(r.a, 'metodo-PARTES_IGUALES');
    return { quien: r.a, boton: 'guardar-regla', peticion: /POST .*reglas/, quedaron: async () => (await r.a.pide(() => listarReglas(r.inmuebleId))).filter((x) => x.servicio === 'INTERNET').length, esperado: 1 };
  },
  'subir un recibo que se reparte': async () => {
    const r = await conReparto();
    await r.a.abrir(`/inmueble/${r.inmuebleId}/repartir?servicio=AGUA&mes=${MES}`, { deCero: true });
    await r.a.escribir('Valor', '77000');
    await marcar(r.a, 'Todavía no');
    return { quien: r.a, boton: 'guardar-recibo', peticion: /POST .*facturas/, campo: ['Valor', '77.000'], quedaron: async () => (await r.a.pide(() => listarFacturasDeInmueble(r.inmuebleId, MES))).length, esperado: 2 };
  },
  'enviar el reparto': async () => {
    const r = await conReparto(false);
    await r.a.abrir(r.ruta('/repartir'), { deCero: true });
    return { quien: r.a, boton: 'enviar-reparto', peticion: /POST .*\/reparto$/, quedaron: async () => (await r.a.pide(() => obtenerReparto(r.facturaId))).version, esperado: 1 };
  },
  'ya di mi parte': async () => {
    const r = await conReparto();
    await r.i.abrir(`/mi-contrato/${r.id}/parte?facturaId=${r.facturaId}`, { deCero: true });
    return { quien: r.i, boton: 'ya-di-mi-parte', peticion: /\/dada$/, quedaron: async () => (await r.parte()).estado, esperado: 'DICE_QUE_DIO' };
  },
  'me dieron la parte': async () => {
    const r = await conReparto();
    await r.a.abrir(r.ruta('/parte', `&contratoId=${r.id}`), { deCero: true });
    return { quien: r.a, boton: 'ya-me-la-dio', peticion: /\/recibida$/, quedaron: async () => (await r.parte()).estado, esperado: 'RECIBIDA' };
  },
  'reclamar la parte': async () => {
    const r = await conReparto();
    await r.i.abrir(`/mi-contrato/${r.id}/reclamar?facturaId=${r.facturaId}`, { deCero: true });
    await marcar(r.i, 'motivo-VALOR_NO_COINCIDE');
    await r.i.escribir('Cuéntale', 'En la foto dice otra cosa');
    return { quien: r.i, boton: 'enviar-reclamo', peticion: /POST .*reclam/, campo: ['Cuéntale', 'En la foto dice otra cosa'], quedaron: async () => (await r.parte()).reclamos.length, esperado: 1 };
  },
  'dejar igual un reclamo': async () => {
    const r = await conReparto();
    await r.a.abrir(r.ruta('/reclamo', `&reclamoId=${(await reclamo(r)).id}`), { deCero: true });
    await r.a.tocar('Dejarlo así');
    await r.a.escribir('¿Por qué queda igual?', 'El valor es ese');
    return { quien: r.a, boton: 'dejarlo-igual', peticion: /\/rechazar$/, campo: ['¿Por qué queda igual?', 'El valor es ese'], quedaron: async () => (await r.parte()).reclamos.map((x) => x.resolucion), esperado: ['RECHAZADO'] };
  },
  'corregir por un reclamo': async () => {
    const r = await conReparto();
    await r.a.abrir(r.ruta('/reclamo', `&reclamoId=${(await reclamo(r)).id}`), { deCero: true });
    await r.a.tocar('Corregirlo');
    await r.a.escribir('Valor del recibo', '50000');
    await dejarDeEscribir(r.a);
    return { quien: r.a, boton: 'corregir-reparto', peticion: /\/aceptar$/, campo: ['Valor del recibo', '50.000'], quedaron: async () => (await r.a.pide(() => obtenerReparto(r.facturaId))).version, esperado: 2 };
  },
  'el mes está bien': async () => {
    const p = await conTresVencidos();
    const mes = p.P[0].slice(0, 7);
    await p.i.abrir(`/mi-contrato/${p.id}/mes/${mes}`, { deCero: true });
    return { quien: p.i, boton: 'de-acuerdo', peticion: /\/conforme$/, quedaron: async () => (await p.i.pide(() => obtenerCierre('inquilino', p.id, mes))).conformes.inquilino.estado, esperado: 'VIGENTE' };
  },
  'el paz y salvo': async () => {
    const p = await alDia();
    await p.a.abrir(`/contrato/${p.id}/paz-y-salvo`, { deCero: true });
    return { quien: p.a, pregunta: 'Crear', boton: 'Crear paz y salvo', peticion: /POST .*paz-y-salvo$/, quedaron: () => paces(p), esperado: 1 };
  },
  'el paz y salvo completo': async () => {
    const p = await alDia();
    await p.a.abrir(`/contrato/${p.id}/paz-completo`, { deCero: true });
    await marcar(p.a, 'llaves-no');
    await p.a.escribir('¿Cómo recibiste el lugar?', 'Limpio y pintado');
    await marcar(p.a, 'casilla-entiendo');
    return { quien: p.a, antes: 'casilla-entiendo', boton: 'Crear paz y salvo', peticion: /POST .*paz-y-salvo$/, campo: ['¿Cómo recibiste el lugar?', 'Limpio y pintado'], quedaron: () => paces(p), esperado: 1 };
  },
  'pedir anular el paz y salvo': async () => {
    const p = await alDia();
    const paz = (await p.a.pide(() => emitirPazYSalvo(p.id))).documento.id;
    await p.a.abrir(`/contrato/${p.id}/anular-paz?documentoId=${paz}`, { deCero: true });
    await marcar(p.a, 'motivo-OTRO');
    await p.a.escribir('Escribe la razón', 'Tenía un error');
    return { quien: p.a, boton: 'pedir-anulacion', peticion: /pedir-anulacion$/, campo: ['Escribe la razón', 'Tenía un error'], quedaron: async () => (await p.a.pide(() => listarPazYSalvo(p.id)))[0].anulacion?.estado, esperado: 'PEDIDA' };
  },
  'aceptar que se anule el paz y salvo': async () => {
    const p = await alDia();
    const paz = (await p.a.pide(() => emitirPazYSalvo(p.id))).documento.id;
    await p.a.pide(() => pedirAnulacion(p.id, paz, 'OTRO', 'No era'));
    await p.i.abrir(`/mi-contrato/${p.id}/anular-paz?documentoId=${paz}`, { deCero: true });
    await marcar(p.i, 'casilla-entiendo');
    return { quien: p.i, boton: 'acepto-anular', peticion: /responder-anulacion$/, quedaron: async () => Boolean((await p.a.pide(() => listarPazYSalvo(p.id)))[0].anulado_en), esperado: true };
  },
};

const boton = (e: Envio) => {
  const nodo = e.quien.raiz!.root.findAll((n) => (n.props.testID === e.boton || n.props.titulo === e.boton) && typeof n.props.onPress === 'function')[0];
  return nodo ? { ocupado: Boolean(nodo.props.cargando ?? nodo.props.enviando), apagado: Boolean(nodo.props.deshabilitado) } : null;
};
/** Lo toca, y confirma en la ventana del teléfono si pregunta; sin esperar la respuesta. */
async function enviarYa(e: Envio, veces = 1) {
  await tocarYa(e.quien, e.boton, veces);
  if (!e.pregunta) return;
  const confirmar = preguntas.at(-1)?.botones.find((b) => b.text === e.pregunta)?.onPress;
  await act(async () => {
    for (let v = 0; v < veces; v += 1) confirmar?.();
  });
}
async function enviar(e: Envio) {
  await e.quien.tocar(e.boton);
  if (e.pregunta) await contestar(e.quien, e.pregunta);
}
const otraVez = async (e: Envio) => {
  if (e.antes) await marcar(e.quien, e.antes);
  await enviar(e);
};
const DE_CONEXION = /No hay conexión|No pudimos conectar|No sabemos si|No alcanzó|No se aplicó|No se creó|No pudimos confirmar|Revisa tu conexión|no se repite|no se duplicará/;
const cuales = Object.keys(preparar).filter((c) => c.includes(process.env.SOLO ?? ''));
describe.each(cuales)('%s', (cual) => {
  it('apagado: lo dice, conserva lo escrito y cuando vuelve queda una sola vez', async () => {
    const e = await preparar[cual]();
    red.apagar();
    await enviarYa(e);
    await pasar(300);
    if (e.campo && e.quien.hayCampo(e.campo[0])) expect(e.quien.valorDe(e.campo[0])).toBe(e.campo[1]);
    await vuelveLaSenal(e.quien);
    anotar(e.quien, `${cual}, vuelve`);
    expect(e.quien.dice()).toMatch(DE_CONEXION);
    if (e.campo) expect(e.quien.valorDe(e.campo[0])).toBe(e.campo[1]);
    if (e.quien.hayBoton('Verificar')) await e.quien.tocar('Verificar');
    if (!e.antes) expect(boton(e)).toEqual({ ocupado: false, apagado: false });
    await otraVez(e);
    anotar(e.quien, `${cual}, hecho`);
    expect(e.quien.dice()).not.toMatch(DE_CONEXION);
    expect(await e.quedaron()).toEqual(e.esperado);
  }, 60_000);
  it('se cae después de guardarlo: queda una sola vez', async () => {
    const e = await preparar[cual]();
    red.cortarDespues(e.peticion);
    await enviar(e);
    await vuelveLaSenal(e.quien);
    anotar(e.quien, `${cual}, cortado`);
    if (e.campo && e.quien.hayCampo(e.campo[0])) expect(e.quien.valorDe(e.campo[0])).toBe(e.campo[1]);
    // Si la app no lo resolvió sola, la persona hace lo que le dicen: verificar o tocar otra vez.
    if (!e.quien.salto && DE_CONEXION.test(e.quien.dice())) await (e.quien.hayBoton('Verificar') ? e.quien.tocar('Verificar') : otraVez(e));
    anotar(e.quien, `${cual}, cortado y otra vez`);
    if (!e.quien.salto) expect(e.quien.dice()).not.toMatch(DE_CONEXION);
    expect(await e.quedaron()).toEqual(e.esperado);
  }, 60_000);
  it('lento, con dos toques: dice que va y se manda una vez', async () => {
    const e = await preparar[cual]();
    red.olvidar();
    red.lenta(8000);
    await enviarYa(e, 2);
    await pasar(1000);
    anotar(e.quien, `${cual}, lento`);
    expect(boton(e)?.ocupado).toBe(true);
    // El envío sigue tardando lo suyo; lo que se vuelva a leer después, no.
    red.lenta(0);
    const llego = () => red.peticiones.some((x) => e.peticion.test(`${x.metodo} ${x.ruta}`) && x.estado !== null);
    for (let n = 0; n < 150 && !llego(); n += 1) await pasar(200);
    expect(llego()).toBe(true);
    red.normal();
    await e.quien.calma();
    expect(red.lineas().filter((l) => e.peticion.test(l))).toHaveLength(1);
    expect(await e.quedaron()).toEqual(e.esperado);
  }, 90_000);
});
