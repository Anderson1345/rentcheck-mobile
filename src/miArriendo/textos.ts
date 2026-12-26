// Cómo se dice lo que anota quien vive ahí. Nunca «debes», «vencido» ni «confirmado»: aquí solo está lo que escribió.
import type { InvitacionArriendo, MesPropio, PagoPropio } from '../api/miArriendo';
import type { ClaseVentana, VentanaDeFachada } from '../componentes/v6/Escena';
import { diaYMes } from '../componentes/v6/inquilino/formato';
import { conMayuscula, mesDelPeriodo } from '../pagos/presentacion';
import { diasEntre, formatearFechaLarga } from '../utilidades/fechas';

export const MAXIMO_ARRIENDOS = 5;

export const TEXTO_VENTANA_PROPIA: Record<ClaseVentana, string> = {
  pago: 'Anotado',
  futuro: 'Sin anotar',
  // Ninguna de estas dos sale aquí: no se sabe si algo se debe ni si se revisó.
  debe: 'Sin anotar',
  revision: 'Anotado',
};

/** Con luz si hay algo anotado; oscura si no. Nunca la de quien debe. */
export const ventanaDeMes = (m: MesPropio): ClaseVentana =>
  m.estado === 'ANOTADO' ? 'pago' : 'futuro';

/** Del más viejo al más nuevo. El año solo si se repite el mes. */
export function ventanasPropias(meses: readonly MesPropio[]): VentanaDeFachada[] {
  const conAnio = meses.length > 12;
  return [...meses].reverse().map((m) => {
    const nombre = mesDelPeriodo(`${m.mes}-01`);
    return {
      clave: m.mes,
      nombre: conAnio ? `${nombre} ${m.mes.slice(0, 4)}` : nombre,
      clase: ventanaDeMes(m),
    };
  });
}

/** El día de pago de ese mes: el 31 en un mes corto es el último. */
export function diaDePago(mes: string, dia: number): string {
  const [anio, m] = mes.split('-').map(Number);
  const ultimo = new Date(Date.UTC(anio, m, 0)).getUTCDate();
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, '0')}`;
}

/** Lo del mes en curso. Si ya pasó el día, solo se dice cuándo paga: no se sabe si pagó. */
export function mesQueToca(
  mes: MesPropio | undefined,
  dia: number,
  hoy: string,
): { frase: string; explicacion: string; anotado: boolean } {
  const clave = mes?.mes ?? hoy.slice(0, 7);
  const nombre = mesDelPeriodo(`${clave}-01`);
  const cuando = diaDePago(clave, dia);
  if (mes?.estado === 'ANOTADO') {
    return {
      frase: `Ya anotaste ${nombre}`,
      explicacion: `Pagas el ${dia} de cada mes`,
      anotado: true,
    };
  }
  const faltan = diasEntre(hoy, cuando);
  if (faltan < 0) {
    return {
      frase: `${conMayuscula(nombre)}, sin anotar`,
      explicacion: `Pagas el ${dia} de cada mes`,
      anotado: false,
    };
  }
  return {
    frase: `Te toca pagar ${nombre}`,
    explicacion:
      faltan === 0
        ? 'Es hoy'
        : `${faltan === 1 ? 'Falta 1 día' : `Faltan ${faltan} días`}, hasta el ${diaYMes(cuando)}`,
    anotado: false,
  };
}

/** Lo que se sabe de un pago fuera de esta cuenta. Lo del enlace no dice quién fue, porque no se sabe. */
export function comoVaElPago(p: PagoPropio): string {
  if (p.anulado_en) return `Lo anulaste el ${formatearFechaLarga(p.anulado_en)}`;
  if (p.pago_id) return 'Pasó a tu contrato';
  if (p.desde_el_enlace === 'MARCADO') return 'Se marcó desde el enlace';
  if (p.desde_el_enlace === 'SIN_MARCAR') return 'Desde el enlace no lo marcaron';
  return 'Lo anotaste tú';
}

const MEDIO: Record<PagoPropio['medio'], string> = {
  EFECTIVO: 'En efectivo',
  TRANSFERENCIA: 'Transferencia',
  CONSIGNACION: 'Consignación',
  OTRO: 'Otro medio',
};

/** Dentro de una frase. Uno que la app no conozca no tumba la pantalla. */
export const medioDe = (medio: PagoPropio['medio']): string =>
  MEDIO[medio]?.toLowerCase() ?? 'otro medio';

/** Una abierta que ya pasó sus 14 días no abre: cuenta como vencida. */
export const invitacionAbierta = (i: InvitacionArriendo | null | undefined) =>
  i?.estado === 'ABIERTA' && !i.vencida;

/** Alguien más puede ver lo que se escogió compartir. */
export const estaCompartido = (i: InvitacionArriendo | null | undefined) =>
  invitacionAbierta(i) || i?.estado === 'TOMADA';

export function comoVaLaInvitacion(i: InvitacionArriendo): { titulo: string; detalle: string } {
  const creada = `La creaste el ${formatearFechaLarga(i.creado_en)}`;
  switch (i.estado) {
    case 'ABIERTA':
      if (i.vencida)
        return {
          titulo: 'Se venció',
          detalle: `Abría hasta el ${formatearFechaLarga(i.vence_en)}`,
        };
      return i.respondida_en
        ? {
            titulo: 'Respondieron desde el enlace',
            detalle: `El ${formatearFechaLarga(i.respondida_en)}. No se sabe quién lo abrió`,
          }
        : {
            titulo: 'Sin respuesta todavía',
            detalle: `Abre hasta el ${formatearFechaLarga(i.vence_en)}`,
          };
    case 'TOMADA':
      return { titulo: 'Alguien la tomó', detalle: 'Di si es quien te arrienda' };
    case 'ACEPTADA':
      return { titulo: 'La aceptaste', detalle: 'Ya tienes tu contrato' };
    case 'NO_ES':
      return { titulo: 'Dijiste que no era', detalle: creada };
    case 'ANULADA':
      return { titulo: 'La anulaste', detalle: creada };
    default:
      return { titulo: 'Por verificar', detalle: creada };
  }
}

/** Cómo le dice a quien le arrienda; si no lo escribió, «quien te arrienda». */
export const quienArrienda = (nombre: string | null | undefined) =>
  nombre?.trim() || 'quien te arrienda';

export const mensajeDeInvitacion = (nombre: string | null | undefined, url: string) =>
  `Hola${nombre?.trim() ? `, ${nombre.trim()}` : ''}. Anoté los pagos del arriendo para que los dos tengamos la misma cuenta. ¿Los puedes mirar? ${url}`;
