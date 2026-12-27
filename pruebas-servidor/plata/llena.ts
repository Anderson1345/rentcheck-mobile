// Un arriendo con de todo en la plata: pagos en cada estado, saldo de antes, acuerdo vigente, partes de arreglos, servicios,
// un recibo repartido con reclamo y otra casa con su paz y salvo. Lo usan el paseo por las rutas (mapa) y el visor.
import { aceptarAcuerdo, listarAcuerdos, previaDeAcuerdo, proponerAcuerdo } from '../../src/api/acuerdos';
import { cambiarEstadoSolicitud, pedirDescuento, proponerCobro, responderCobro } from '../../src/api/mantenimiento';
import { anotarPago, anularPago, aprobarPago, rechazarPago, reportarPago } from '../../src/api/pagos';
import { emitirPazYSalvo } from '../../src/api/recibos';
import { pedirAnulacion } from '../../src/api/papeles';
import { confirmarReparto, crearRegla, listarMisPartes, marcarParteDada, reclamarParte, vistaPreviaReparto } from '../../src/api/reparto';
import { configurarServicios, pagarFactura, subirFacturaServicio, type DestinoFactura, type TipoServicio } from '../../src/api/servicios';
import { archivo } from '../archivos';
import { activar, arrendador, clave, contrato, enDias, existente, lugar, mesHace, otraUnidad, type Pareja, type Persona } from '../personas';
import { arreglo, cobroDe, cuentaDe, MILLON } from './ayudas';

export interface Llena {
  a: Persona;
  /** Quien vive en la primera, con de todo. */
  i: Persona;
  /** Quien vive en la segunda: reclamó su parte. */
  dos: Persona;
  /** Quien está al día, en otra casa y con paz y salvo. */
  tres: Persona;
  c: Record<'uno' | 'dos' | 'tres', string>;
  inmuebleId: string;
  unidadId: string;
  pagos: Record<'aprobado' | 'anulado' | 'rechazado' | 'transferencia' | 'efectivo' | 'anotado', string>;
  arreglos: Record<'conCosto' | 'aceptado' | 'descuento' | 'sinCobro' | 'propuesto', string>;
  cobros: Record<'aceptado' | 'descuento' | 'propuesto', string>;
  facturas: Record<'luz' | 'gas' | 'agua' | 'sinRepartir', string>;
  acuerdoId: string;
  cuotaId: string;
  reclamoId: string;
  pazId: string;
  /** El mes en curso y uno que ya terminó: «2026-12». */
  mes: string;
  mesViejo: string;
}

export async function llena(): Promise<Llena> {
  const a = await arrendador();
  const { inmueble, unidad } = await lugar(a, { direccion: 'Carrera 7 # 45-10' });
  const segunda = await otraUnidad(a, inmueble.id, 'Apto 2');
  const dia_pago = Number(enDias(-5).slice(8));
  const uno = await existente(a, { unidad_id: unidad.id, saldo_anterior_centavos: 80_000_000, dia_pago, cuentas_desde: mesHace(8) });
  const i = await activar(uno.codigo_acceso!.codigo);
  const otro = await contrato(a, { unidad_id: segunda.id, dia_pago, fecha_inicio: enDias(-80) }, 'Julia Mora');
  const dos = await activar(otro.codigo_acceso!.codigo, 'Julia Mora');
  const p: Pareja = { a, i, id: uno.id, unidadId: unidad.id, inmuebleId: inmueble.id };
  const meses = (await cuentaDe(p)).periodos.map((m) => m.periodo.slice(0, 10));
  const mes = mesHace(0).slice(0, 7);

  // Los pagos, uno en cada estado.
  const reportar = async (periodo: string, medio: 'EFECTIVO' | 'TRANSFERENCIA' = 'TRANSFERENCIA', montoCentavos = MILLON) =>
    (await i.pide(() =>
      reportarPago({ contratoId: p.id, periodo, montoCentavos, fechaReportada: enDias(0), comprobante: medio === 'EFECTIVO' ? null : archivo('comprobante.jpg'), medio, claveIdempotencia: clave() }),
    )).id;
  const anotar = async (contratoId: string, cuerpo: Partial<Parameters<typeof anotarPago>[1]>) =>
    (await a.pide(() => anotarPago(contratoId, { monto_centavos: MILLON, fecha: enDias(0), medio: 'TRANSFERENCIA', ...cuerpo }, clave()))).id;
  const aprobado = await reportar(meses[0]);
  await a.pide(() => aprobarPago(aprobado));
  const anulado = await anotar(p.id, { periodo: meses[1], monto_centavos: 90_000_000 });
  await a.pide(() => anularPago(anulado, { motivo: 'VALOR_EQUIVOCADO' }));
  const anotado = await anotar(p.id, { periodo: meses[1], monto_centavos: 60_000_000, medio: 'EFECTIVO' });
  const rechazado = await reportar(meses[2]);
  await a.pide(() => rechazarPago(rechazado, { motivo: 'MONTO_NO_COINCIDE', mensaje: 'Llegaron $900.000' }));
  const transferencia = await reportar(meses[2]);
  const efectivo = await reportar(meses[3], 'EFECTIVO', 40_000_000);
  await a.pide(() => anotarPago(p.id, { monto_centavos: 20_000_000, fecha: enDias(-1), concepto: 'SALDO_ANTERIOR', medio: 'EFECTIVO' }, clave()));

  // El acuerdo cubre dos meses y va con una cuota pagada en parte.
  const acuerdoId = await a.pide(async () => {
    const { se_puede_cubrir } = await listarAcuerdos('arrendador', p.id);
    const cubre = se_puede_cubrir.filter((d) => d.periodo && [meses[4], meses[5]].includes(d.periodo.slice(0, 10))).map((d) => ({ concepto: d.concepto, periodo: d.periodo!.slice(0, 10) }));
    const pedido = { cubre, iguales: { cantidad: 3, primera: enDias(10) } };
    const { huella } = await previaDeAcuerdo('arrendador', p.id, pedido);
    return (await proponerAcuerdo('arrendador', p.id, { ...pedido, huella })).id;
  });
  await i.pide(() => aceptarAcuerdo('inquilino', p.id, acuerdoId));
  const cuotaId = (await cuentaDe(p)).acuerdo_vigente!.cuota_que_toca!;
  await anotar(p.id, { concepto: 'CUOTA_ACUERDO', cuota_id: cuotaId, monto_centavos: 10_000_000 });

  // Arreglos: con costo y sin cobrar, propuesto, aceptado con un abono, un descuento pedido y uno sin nada.
  const conCosto = await arreglo(p, 20_000_000, 'La puerta no cierra');
  const propuesto = await arreglo(p, 30_000_000, 'Se rompió el vidrio de la ventana de la sala');
  await a.pide(() => proponerCobro(propuesto, 15_000_000, 'Se rompió de un golpe'));
  const aceptado = await arreglo(p, 20_000_000);
  await a.pide(() => proponerCobro(aceptado, 10_000_000, 'Se dañó por un golpe'));
  const cobroAceptado = (await cobroDe(i, aceptado)).id;
  await i.pide(() => responderCobro('inquilino', aceptado, cobroAceptado, 'ACEPTO'));
  await anotar(p.id, { concepto: 'ARREGLO', cobro_arreglo_id: cobroAceptado, monto_centavos: 3_000_000 });
  const descuento = await arreglo(p, undefined, 'El calentador no prende');
  await i.pide(() => pedirDescuento(descuento, 45_000_000, 'Lo pagué yo', archivo('factura.jpg')));
  const sinCobro = await arreglo(p, undefined, 'La ducha gotea');
  await a.pide(() => cambiarEstadoSolicitud(sinCobro, 'EN_PROCESO', {}));

  // Servicios: la luz pagada por confirmar, el gas por pagar, el agua repartida (con un reclamo) y la administración sin nada.
  for (const u of [unidad.id, segunda.id]) {
    await a.pide(() =>
      configurarServicios(inmueble.id, u, [
        { servicio: 'LUZ', modo: 'QUIEN_VIVE_AHI', numero_cuenta: '12345678' },
        { servicio: 'GAS', modo: 'QUIEN_VIVE_AHI' },
        { servicio: 'AGUA', modo: 'SE_REPARTE' },
        { servicio: 'INTERNET', modo: 'NO_HAY' },
      ]),
    );
  }
  const factura = async (quien: Persona, destino: DestinoFactura, servicio: TipoServicio, valorCentavos: number, extra = {}) =>
    (await quien.pide(() => subirFacturaServicio(destino, { servicio, mes, valorCentavos, foto: archivo('factura.jpg'), comprobante: null, ...extra }, clave()))).id;
  const mio: DestinoFactura = { rol: 'inquilino', contratoId: p.id };
  const luz = await factura(i, mio, 'LUZ', 8_532_100, { vence: enDias(6) });
  await i.pide(() => pagarFactura('inquilino', p.id, luz, enDias(0), archivo('comprobante.jpg')));
  const gas = await factura(i, mio, 'GAS', 3_110_000, { deudaAnteriorCentavos: 1_200_000, vence: enDias(-2), numeroFactura: 'G-1' });
  await a.pide(() =>
    crearRegla(inmueble.id, { servicio: 'AGUA', metodo: 'PERSONAS', participantes: [{ unidad_id: unidad.id, peso: 2 }, { unidad_id: segunda.id, peso: 1 }] }),
  );
  const suyo: DestinoFactura = { rol: 'arrendador', inmuebleId: inmueble.id };
  const agua = await factura(a, suyo, 'AGUA', 10_000_100, { vence: enDias(4) });
  await a.pide(async () => confirmarReparto(agua, (await vistaPreviaReparto(agua)).huella));
  const miParte = (await i.pide(() => listarMisPartes(p.id)))[0];
  await i.pide(() => marcarParteDada(p.id, miParte.id, 'EFECTIVO'));
  const suParte = (await dos.pide(() => listarMisPartes(otro.id)))[0];
  const reclamo = await dos.pide(() => reclamarParte(otro.id, suParte.id, 'VALOR_NO_COINCIDE', 'En la foto dice 90.000', archivo('factura.jpg')));
  const sinRepartir = await factura(a, suyo, 'AGUA', 7_000_000, { confirmarRepetida: true });

  // Otra casa, al día y con paz y salvo por anular.
  const { unidad: tercera } = await lugar(a, { direccion: 'Diagonal 4 # 20-31' });
  const alDia = await contrato(a, { unidad_id: tercera.id, dia_pago, fecha_inicio: enDias(-40) }, 'Sara Díaz');
  const tres = await activar(alDia.codigo_acceso!.codigo, 'Sara Díaz');
  for (const m of (await cuentaDe({ a, i: tres, id: alDia.id })).periodos) {
    await anotar(alDia.id, { periodo: m.periodo.slice(0, 10), monto_centavos: m.aPagarCentavos ?? MILLON });
  }
  const pazId = (await a.pide(() => emitirPazYSalvo(alDia.id))).documento.id;
  await a.pide(() => pedirAnulacion(alDia.id, pazId, 'OTRO', 'Quedó con la fecha que no era'));

  return {
    a, i, dos, tres,
    c: { uno: p.id, dos: otro.id, tres: alDia.id },
    inmuebleId: inmueble.id, unidadId: unidad.id,
    pagos: { aprobado, anulado, rechazado, transferencia, efectivo, anotado },
    arreglos: { conCosto, aceptado, descuento, sinCobro, propuesto },
    cobros: { aceptado: cobroAceptado, descuento: (await cobroDe(i, descuento)).id, propuesto: (await cobroDe(i, propuesto)).id },
    facturas: { luz, gas, agua, sinRepartir },
    acuerdoId, cuotaId, reclamoId: reclamo.reclamos.at(-1)!.id, pazId,
    mes, mesViejo: meses[1].slice(0, 7),
  };
}
