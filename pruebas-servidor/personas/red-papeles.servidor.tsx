// Con mala red, lo que red.servidor.tsx no cubre: contratos, arreglos, la entrega, los enlaces y «Mi arriendo».
import { listarContratos, obtenerContrato } from '../../src/api/contratos';
import { solicitarTerminacionInquilino } from '../../src/api/inquilino';
import { aceptarActa, enviarActa, guardarActa, listarActas, obtenerActa } from '../../src/api/entrega';
import { listarEnlaces } from '../../src/api/enlaces';
import { subirFotoInventario } from '../../src/api/inventario';
import { abrirInvitacion, tomarInvitacion } from '../../src/api/invitaciones';
import { cambiarEstadoSolicitud, crearSolicitud, listarMisSolicitudes, obtenerSolicitud } from '../../src/api/mantenimiento';
import { anotarPagoPropio, crearMiArriendo, invitar, listarDanos, listarMisArriendos, obtenerMiArriendo } from '../../src/api/miArriendo';
import { anotarPago } from '../../src/api/pagos';
import { guardarSoporte, listarSoportes } from '../../src/api/papeles';
import { conMayuscula, mesDelPeriodo } from '../../src/pagos/presentacion';
import { archivo, elegir } from '../archivos';
import { arrendador, clave, enDias, inquilino, lugar, mesHace, pareja, type Pareja, type Persona } from '../personas';
import { marcar, ponerFecha } from './comun';
import { type Envio, probarConMalaRed } from './mala-red';

/** Un arreglo pedido por quien vive ahí. */
async function conArreglo() {
  const p = await pareja();
  const s = await p.i.pide(() =>
    crearSolicitud({ unidadId: p.unidadId, descripcion: 'Gotea', urgencia: 'BAJO', adjunto: null, claveIdempotencia: clave() }),
  );
  return { ...p, s: s.id };
}
/** Las fotos y los datos de una entrega, sin enviar. */
async function conFotos(momento: 'ENTREGA' | 'DEVOLUCION', p?: Pareja) {
  const quienes = p ?? (await pareja());
  await quienes.a.pide(async () => {
    await subirFotoInventario(quienes.id, archivo('sala.jpg'), momento, 'Sala');
    await guardarActa(quienes.id, momento, { juegos_de_llaves: 2, lectura_agua: '10', lectura_luz: null, lectura_gas: null, observacion: null });
  });
  return quienes;
}
const cuantasActas = (p: Pareja, momento: string) => async () =>
  (await p.a.pide(() => listarActas('arrendador', p.id))).filter((x) => x.momento === momento).length;

/** Quien vive ahí con sus anotaciones, y la invitación si se pide. */
async function conPropio(invitacion = false) {
  const quien = await inquilino('Laura Gil');
  const { id } = await quien.pide(() =>
    crearMiArriendo({ lugar: 'La pieza', valor_centavos: 60_000_000, dia_pago: 1, desde: mesHace(3).slice(0, 7) }, clave()),
  );
  await quien.pide(() =>
    anotarPagoPropio(id, { mes: mesHace(1).slice(0, 7), valor_centavos: 60_000_000, fecha: mesHace(1), medio: 'EFECTIVO' }, null, clave()),
  );
  const url = invitacion ? (await quien.pide(() => invitar(id, { con_fotos: false, con_danos: false }))).url : '';
  return { quien, id, url };
}
const suMi = (quien: Persona, id: string) => quien.pide(() => obtenerMiArriendo(id));

const preparar: Record<string, () => Promise<Envio>> = {
  'un contrato nuevo': async () => {
    const a = await arrendador();
    await lugar(a);
    await a.abrir('/contrato/nuevo', { deCero: true });
    await a.tocar('Unidad principal');
    await a.escribir('Nombre completo', 'Camilo Peña');
    await a.escribir('Cédula', `10${Date.now()}`.slice(0, 10));
    await a.escribir('Celular', '3109876543');
    await a.tocar('Siguiente');
    await a.escribir('Arriendo mensual en pesos', '1000000');
    await a.tocar('Siguiente');
    await marcar(a, '5');
    await a.tocar('Siguiente');
    await marcar(a, 'Transferencia');
    await a.escribir('Banco, tipo y número, o llave', 'Banco ahorros 000');
    await a.tocar('Siguiente');
    await a.tocar('Siguiente');
    await a.tocar('Ver el contrato completo');
    return { quien: a, boton: 'Crear contrato', peticion: /POST \/contratos$/, quedaron: async () => (await a.pide(listarContratos)).length, esperado: 1 };
  },
  'un arriendo que ya existe': async () => {
    const a = await arrendador();
    await a.abrir('/contrato/existente', { deCero: true });
    await a.escribir('¿Cómo le dices al lugar?', 'El segundo piso');
    await a.escribir('Dirección', 'Calle 5 # 6-7');
    await a.escribir('Ciudad', 'Tunja');
    await marcar(a, 'Apartamento');
    await a.escribir('Nombre', 'Laura Gil');
    await a.escribir('Celular', '3101112233');
    await a.tocar('seguir-existente');
    await a.escribir('Arriendo mensual', '900000');
    await marcar(a, '5');
    await ponerFecha(a, 'Vive ahí desde', enDias(-200));
    await marcar(a, 'De palabra');
    await a.tocar('seguir-existente');
    return { quien: a, boton: 'seguir-existente', peticion: /POST \/contratos\/existente/, quedaron: async () => (await a.pide(listarContratos)).length, esperado: 1 };
  },
  'el aviso de no seguir, de quien arrienda': async () => {
    const p = await pareja();
    await p.a.abrir(`/contrato/${p.id}/aviso`, { deCero: true });
    await p.a.escribir('Motivo (opcional)', 'Lo voy a vender');
    await marcar(p.a, 'casilla-entiendo');
    return { quien: p.a, boton: 'boton-decision', peticion: /POST .*aviso/, campo: ['Motivo (opcional)', 'Lo voy a vender'], quedaron: async () => (await p.a.pide(() => obtenerContrato(p.id))).aviso_no_renovacion?.estado, esperado: 'DADO' };
  },
  'aceptar que termine antes': async () => {
    const p = await pareja();
    await p.i.pide(() => solicitarTerminacionInquilino(p.id, 'Me voy', enDias(20)));
    await p.a.abrir(`/contrato/${p.id}/terminacion`, { deCero: true });
    await marcar(p.a, 'casilla-entiendo');
    return { quien: p.a, boton: 'Aceptar', peticion: /POST .*confirmar/, quedaron: async () => (await p.a.pide(() => obtenerContrato(p.id))).terminacion_anticipada?.estado, esperado: 'CONFIRMADA' };
  },
  'pedir un arreglo, con foto': async () => {
    const p = await pareja();
    await p.i.abrir('/nueva-solicitud', { deCero: true });
    await marcar(p.i, 'Agua');
    await p.i.escribir('Cuéntale a tu arrendador', 'Gotea el lavaplatos');
    elegir('cocina.jpg');
    await p.i.tocar('Tomar foto');
    return { quien: p.i, boton: 'Enviar', peticion: /POST \/solicitudes-mantenimiento$/, campo: ['Cuéntale a tu arrendador', 'Gotea el lavaplatos'], quedaron: async () => (await p.i.pide(() => listarMisSolicitudes(p.id))).length, esperado: 1 };
  },
  'la visita de un arreglo': async () => {
    const p = await conArreglo();
    await p.a.abrir(`/mantenimiento/${p.s}/datos`, { deCero: true });
    await ponerFecha(p.a, 'El día (opcional)', enDias(2));
    await p.a.escribir('Nombre de quien arregla', 'Don Pedro');
    return { quien: p.a, boton: 'Guardar', peticion: /PATCH .*solicitudes-mantenimiento/, campo: ['Nombre de quien arregla', 'Don Pedro'], quedaron: async () => (await p.a.pide(() => obtenerSolicitud(p.s))).visita_en?.slice(0, 10), esperado: enDias(2) };
  },
  'cómo quedó el arreglo, con foto y costo': async () => {
    const p = await conArreglo();
    await p.a.abrir(`/mantenimiento/${p.s}/como-quedo`, { deCero: true });
    elegir('bano.jpg');
    await p.a.tocar('Tomar foto');
    await p.a.escribir('¿Cuánto costó? (opcional)', '80000');
    return {
      quien: p.a,
      boton: 'Guardar',
      peticion: /PATCH .*estado/,
      campo: ['¿Cuánto costó? (opcional)', '80.000'],
      quedaron: async () => {
        const s = await p.a.pide(() => obtenerSolicitud(p.s));
        return [s.estado, s.costo_centavos, s.seguimientos!.filter((x) => x.tipo === 'FOTO').length];
      },
      esperado: ['RESUELTO', 8_000_000, 1],
    };
  },
  'decir que sigue dañado': async () => {
    const p = await conArreglo();
    await p.a.pide(() => cambiarEstadoSolicitud(p.s, 'RESUELTO'));
    await p.i.abrir(`/solicitud/${p.s}/sigue`, { deCero: true });
    await p.i.escribir('Cuenta qué pasa', 'Volvió a gotear');
    return { quien: p.i, boton: 'Decírselo a Marta', peticion: /POST .*respuesta/, campo: ['Cuenta qué pasa', 'Volvió a gotear'], quedaron: async () => (await p.a.pide(() => obtenerSolicitud(p.s))).estado, esperado: 'EN_PROCESO' };
  },
  'anotar un arreglo propio': async () => {
    const p = await pareja();
    await p.a.abrir(`/mantenimiento/nuevo?contratoId=${p.id}`, { deCero: true });
    await p.a.escribir('¿Qué se dañó?', 'Cambié el bombillo');
    return { quien: p.a, boton: 'Guardar', peticion: /POST .*arreglos/, campo: ['¿Qué se dañó?', 'Cambié el bombillo'], quedaron: async () => (await p.i.pide(() => listarMisSolicitudes(p.id))).length, esperado: 1 };
  },
  'enviar la entrega': async () => {
    const p = await conFotos('ENTREGA');
    await p.a.abrir(`/contrato/${p.id}/entrega?momento=ENTREGA`, { deCero: true });
    await p.a.escribir('Agua', '123');
    return { quien: p.a, boton: 'Enviar a Camilo', peticion: /POST .*entrega\/ENTREGA\/enviar/, campo: ['Agua', '123'], quedaron: cuantasActas(p, 'ENTREGA'), esperado: 1 };
  },
  'aceptar la entrega con una nota': async () => {
    const p = await conFotos('ENTREGA');
    await p.a.pide(() => enviarActa(p.id, 'ENTREGA'));
    const [acta] = await p.i.pide(() => listarActas('inquilino', p.id));
    const { fotos } = await p.i.pide(() => obtenerActa('inquilino', p.id, acta.id));
    await p.i.abrir(`/mi-contrato/${p.id}/acta?actaId=${acta.id}`, { deCero: true });
    await p.i.tocar(`anotar-${fotos[0].id}`);
    await p.i.escribir('Tu nota', 'Tiene una mancha');
    await p.i.tocar('nota-lista');
    await marcar(p.i, 'casilla-entiendo');
    return {
      quien: p.i,
      boton: 'boton-decision',
      peticion: /POST .*aceptar/,
      quedaron: async () => {
        const x = await p.a.pide(() => obtenerActa('arrendador', p.id, acta.id));
        return [x.estado, x.fotos.flatMap((f) => f.notas.map((n) => n.texto))];
      },
      esperado: ['ACEPTADA_CON_NOTAS', ['Tiene una mancha']],
    };
  },
  'enviar la devolución': async () => {
    const p = await conFotos('ENTREGA');
    await p.a.pide(() => enviarActa(p.id, 'ENTREGA'));
    const [acta] = await p.i.pide(() => listarActas('inquilino', p.id));
    await p.i.pide(() => aceptarActa(p.id, acta.id, []));
    await conFotos('DEVOLUCION', p);
    await p.a.abrir(`/contrato/${p.id}/entrega?momento=DEVOLUCION`, { deCero: true });
    return { quien: p.a, boton: 'Enviar a Camilo', peticion: /POST .*entrega\/DEVOLUCION\/enviar/, quedaron: cuantasActas(p, 'DEVOLUCION'), esperado: 1 };
  },
  'retirar una carta': async () => {
    const p = await pareja();
    const carta = await p.i.pide(() =>
      guardarSoporte('inquilino', p.id, { tipo: 'COMUNICACION', titulo: 'Del gas', fecha_documento: enDias(-1) } as never, archivo('factura.jpg'), clave()),
    );
    await p.i.abrir(`/mi-contrato/${p.id}/carta?soporteId=${carta.id}`, { deCero: true });
    await p.i.tocar('retirar-carta');
    await p.i.escribir('El motivo', 'Era de otro mes');
    await marcar(p.i, 'casilla-entiendo');
    return { quien: p.i, boton: 'boton-decision', peticion: /POST .*retirar/, campo: ['El motivo', 'Era de otro mes'], quedaron: async () => (await p.i.pide(() => listarSoportes('inquilino', p.id))).soportes.map((s) => s.motivo_retiro), esperado: ['Era de otro mes'] };
  },
  'un enlace privado': async () => {
    const p = await pareja();
    const pago = await p.a.pide(() =>
      anotarPago(p.id, { periodo: mesHace(2), monto_centavos: 100_000_000, fecha: enDias(-50), medio: 'EFECTIVO' } as never, clave()),
    );
    await p.a.abrir(`/pago/${pago.id}/recibo`, { deCero: true });
    await p.a.tocar('enviar-por-enlace');
    return { quien: p.a, boton: 'enlace-VER_RECIBO', peticion: /POST .*enlaces$/, quedaron: async () => (await p.a.pide(listarEnlaces)).length, esperado: 1 };
  },
  'empezar «Mi arriendo»': async () => {
    const i = await inquilino();
    await i.abrir('/mi-arriendo/nuevo', { deCero: true });
    await i.escribir('¿Cómo le dices al lugar?', 'Mi apartamento');
    await i.escribir('¿Cuánto pagas al mes?', '900000');
    await marcar(i, 'dia-5');
    return { quien: i, boton: 'Empezar', peticion: /POST \/inquilino\/mi-arriendo$/, campo: ['¿Cómo le dices al lugar?', 'Mi apartamento'], quedaron: async () => (await i.pide(listarMisArriendos)).length, esperado: 1 };
  },
  'un pago propio con foto': async () => {
    const { quien, id } = await conPropio();
    await quien.abrir(`/mi-arriendo/${id}/pago?mes=${mesHace(2).slice(0, 7)}`, { deCero: true });
    await marcar(quien, 'Transferencia');
    elegir('comprobante.jpg');
    await quien.tocar('Elegir foto');
    await quien.escribir('Una nota para ti (opcional)', 'Por el banco');
    return { quien, boton: 'Guardar', peticion: /POST .*pagos$/, campo: ['Una nota para ti (opcional)', 'Por el banco'], quedaron: async () => (await suMi(quien, id)).pagos.length, esperado: 2 };
  },
  'un daño propio': async () => {
    const { quien, id } = await conPropio();
    await quien.abrir(`/mi-arriendo/${id}/dano`, { deCero: true });
    await quien.escribir('¿Qué pasó?', 'Gotea la llave');
    return { quien, boton: 'Guardar', peticion: /POST .*danos$/, campo: ['¿Qué pasó?', 'Gotea la llave'], quedaron: async () => (await quien.pide(() => listarDanos(id))).length, esperado: 1 };
  },
  'tomar una invitación': async () => {
    const { quien, id, url } = await conPropio(true);
    const a = await arrendador('Rosa Vera');
    await a.abrir('/invitacion', { deCero: true });
    await a.escribir('El enlace o el código', url);
    await a.tocar('abrir-invitacion');
    await marcar(a, conMayuscula(mesDelPeriodo(mesHace(1))));
    await a.tocar('seguir-invitacion');
    await a.escribir('Dirección', 'Calle 1 # 2-3');
    await a.escribir('Ciudad', 'Cali');
    await marcar(a, 'Habitación');
    await a.escribir('Celular', '3101112233');
    await a.tocar('seguir-existente');
    await marcar(a, 'De palabra');
    await a.tocar('seguir-existente');
    await a.tocar('seguir-existente');
    return { quien: a, boton: 'enviar-invitacion', peticion: /POST .*tomar/, quedaron: async () => (await suMi(quien, id)).invitacion?.estado, esperado: 'TOMADA' };
  },
  'decir que sí a quien arrienda': async () => {
    const { quien, id, url } = await conPropio(true);
    const a = await arrendador('Rosa Vera');
    const codigo = url.split('/i/')[1];
    await a.pide(async () => {
      const abierta = await abrirInvitacion(codigo);
      const x = abierta.para_llenar;
      await tomarInvitacion(abierta.id, {
        codigo,
        lugar_nuevo: { nombre: x.lugar_nombre, direccion: 'Calle 8 # 9-10', ciudad: 'Cali', tipo: 'HABITACION' },
        inquilino_nuevo: { nombre: x.inquilino_nombre, telefono: '3155555555' },
        canon_centavos: x.canon_centavos,
        dia_pago: x.dia_pago,
        fecha_inicio: mesHace(3),
        cuentas_desde: mesHace(1),
        acuerdo: 'DE_PALABRA',
        pagos_recibidos: abierta.pagos.map((y) => y.id),
      });
    });
    await quien.abrir(`/mi-arriendo/${id}/quien-arrienda`, { deCero: true });
    await marcar(quien, 'casilla-entiendo');
    return { quien, boton: 'boton-decision', peticion: /POST .*respuesta/, quedaron: async () => (await a.pide(listarContratos)).length, esperado: 1 };
  },
};
probarConMalaRed(preparar);
