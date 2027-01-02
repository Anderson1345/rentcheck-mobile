// La historia y el cierre de un mes, en palabras. Qué pasó lo dice el servidor; aquí va quién, el dibujo y a dónde lleva.
import type { Href } from 'expo-router';

import type { CierreMes, EntradaHistoria, GrupoHistoria, TipoEntradaHistoria } from '../api/historia';
import type { Rol } from '../api/servicios';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import { plural } from '../panel/presentacion';
import { formatearFechaLarga } from '../utilidades/fechas';

export type FiltroHistoria = GrupoHistoria | 'TODO';
const FILTRO: Record<FiltroHistoria, string> = {
  TODO: 'Todo',
  PAGOS: 'Pagos',
  ARREGLOS: 'Arreglos',
  CONTRATO: 'Contrato',
  SERVICIOS: 'Servicios',
};
export const FILTROS_HISTORIA = (Object.keys(FILTRO) as FiltroHistoria[]).map((clave) => ({
  clave,
  etiqueta: FILTRO[clave],
}));

// ---- Las entradas ----

type Destino =
  | 'PAGO'
  | 'CUENTA'
  | 'SALDO'
  | 'CIERRE'
  | 'PAZ'
  | 'ENLACES'
  | 'ARREGLO'
  | 'CONTRATO'
  | 'FOTOS'
  | 'FICHA'
  | 'SERVICIOS'
  | 'SERVICIO'
  | 'REGLA'
  | 'PARTE'
  | 'ACUERDO'
  | 'PAPELES'
  | 'ANUNCIO'
  | null;

const ENTRADA: Record<TipoEntradaHistoria, readonly [NombreDibujo, Destino]> = {
  PAGOS_A_TIEMPO: ['calendario_ok', 'CUENTA'],
  PAGO_REPORTADO: ['recibosolo', 'PAGO'],
  PAGO_REEMPLAZADO: ['recibosolo', 'PAGO'],
  PAGO_APROBADO: ['recibo', 'PAGO'],
  PAGO_NO_APROBADO: ['recibosolo', 'PAGO'],
  PAGO_ANOTADO: ['billetes', 'PAGO'],
  PAGO_RESPONDIDO: ['billetes', 'PAGO'],
  PAGO_ANULADO: ['alerta', 'PAGO'],
  RECIBO_EMITIDO: ['recibo', 'PAGO'],
  PAZ_Y_SALVO_EMITIDO: ['medalla', 'PAZ'],
  // Sin pago, el desacuerdo es del saldo de antes.
  DESACUERDO_ABIERTO: ['balanza', 'SALDO'],
  DESACUERDO_VERSION_AGREGADA: ['balanza', 'SALDO'],
  DESACUERDO_RESUELTO: ['balanza', 'SALDO'],
  SALDO_ANTERIOR_CORREGIDO: ['carpeta', 'SALDO'],
  CIERRE_ACEPTADO: ['calendario_ok', 'CIERRE'],
  ENLACE_CREADO: ['enlace', 'ENLACES'],
  ENLACE_ANULADO: ['enlace', 'ENLACES'],
  ARREGLO_PEDIDO: ['herramientas', 'ARREGLO'],
  ARREGLO_CAMBIO_ESTADO: ['herramientas', 'ARREGLO'],
  CONTRATO_CREADO: ['contrato', 'CONTRATO'],
  CONTRATO_VINCULADO: ['celular', 'CONTRATO'],
  CONTRATO_CORREGIDO: ['contrato', 'CONTRATO'],
  CONTRATO_ACTIVADO: ['llave', 'CONTRATO'],
  CONTRATO_VENCIDO: ['bandera', 'CONTRATO'],
  CONTRATO_CANCELADO: ['calendario_x', 'CONTRATO'],
  CONTRATO_TERMINADO: ['bandera', 'CONTRATO'],
  CONTRATO_APORTADO: ['carpeta', 'CONTRATO'],
  INCREMENTO_APLICADO: ['grafica', 'CONTRATO'],
  PRORROGA_APLICADA: ['calendario_ok', 'CONTRATO'],
  AVISO_NO_RENOVACION_DADO: ['sobre', 'CONTRATO'],
  AVISO_NO_RENOVACION_CANCELADO: ['sobre', 'CONTRATO'],
  TERMINACION_SOLICITADA: ['caja', 'CONTRATO'],
  TERMINACION_CONFIRMADA: ['caja', 'CONTRATO'],
  TERMINACION_CANCELADA: ['caja', 'CONTRATO'],
  FOTO_INVENTARIO_AGREGADA: ['camara', 'FOTOS'],
  CODIGO_ACCESO_REGENERADO: ['llave', 'CONTRATO'],
  CUENTA_CERRADA: ['cedula', null],
  FICHA_CAMBIADA: ['regla', 'FICHA'],
  FOTO_FICHA_AGREGADA: ['camara', 'FICHA'],
  FOTO_FICHA_CAMBIADA: ['camara', 'FICHA'],
  FOTO_FICHA_RETIRADA: ['camara', 'FICHA'],
  SERVICIO_CONFIGURADO: ['contador', 'SERVICIOS'],
  FACTURA_SUBIDA: ['factura', 'SERVICIO'],
  FACTURA_PAGO_ANOTADO: ['factura', 'SERVICIO'],
  FACTURA_PAGO_CONFIRMADO: ['factura', 'SERVICIO'],
  FACTURA_ANULADA: ['factura', 'SERVICIO'],
  FACTURA_VALOR_CORREGIDO: ['factura', 'SERVICIO'],
  REGLA_REPARTO_CAMBIADA: ['regla', 'REGLA'],
  PARTE_ENVIADA: ['monedas', 'PARTE'],
  PARTE_DADA: ['monedas', 'PARTE'],
  PARTE_RECIBIDA: ['monedas', 'PARTE'],
  PARTE_NO_RECIBIDA: ['monedas', 'PARTE'],
  PARTE_RECLAMADA: ['chat', 'PARTE'],
  RECLAMO_RESUELTO: ['chat', 'PARTE'],
  ANULACION_PAZ_Y_SALVO_PEDIDA: ['medalla', 'PAZ'],
  ANULACION_PAZ_Y_SALVO_RETIRADA: ['medalla', 'PAZ'],
  ANULACION_PAZ_Y_SALVO_NO_ACEPTADA: ['medalla', 'PAZ'],
  PAZ_Y_SALVO_ANULADO: ['medalla', 'PAZ'],
  ARREGLO_ANOTADO: ['herramientas', 'ARREGLO'],
  ARREGLO_VISITA: ['calendario', 'ARREGLO'],
  ARREGLO_DATOS_CAMBIADOS: ['herramientas', 'ARREGLO'],
  ARREGLO_SEGUIMIENTO: ['lapiz', 'ARREGLO'],
  ARREGLO_QUEDO_BIEN: ['calendario_ok', 'ARREGLO'],
  ARREGLO_REABIERTO: ['herramientas', 'ARREGLO'],
  COBRO_ARREGLO_PROPUESTO: ['monedas', 'ARREGLO'],
  COBRO_ARREGLO_RESPONDIDO: ['monedas', 'ARREGLO'],
  COBRO_ARREGLO_RETIRADO: ['monedas', 'ARREGLO'],
  DESCUENTO_QUITAR_PEDIDO: ['monedas', 'ARREGLO'],
  DESCUENTO_QUITAR_RESPONDIDO: ['monedas', 'ARREGLO'],
  ENTREGA_ENVIADA: ['camara', 'FOTOS'],
  ENTREGA_RESPONDIDA: ['camara', 'FOTOS'],
  ACUERDO_PROPUESTO: ['monedas', 'ACUERDO'],
  ACUERDO_CAMBIO_ESTADO: ['monedas', 'ACUERDO'],
  ACUERDO_TERMINAR_PEDIDO: ['monedas', 'ACUERDO'],
  ACUERDO_TERMINAR_NO_ACEPTADO: ['monedas', 'ACUERDO'],
  AVISO_COBRO_ABIERTO: ['chat', 'CUENTA'],
  SOPORTE_GUARDADO: ['sobre', 'PAPELES'],
  SOPORTE_RETIRADO: ['sobre', 'PAPELES'],
  EXPEDIENTE_PEDIDO: ['carpeta', null],
  COBRO_ARREGLO_PERDONADO: ['monedas', 'ARREGLO'],
  ANUNCIO_PUBLICADO: ['letrero', 'ANUNCIO'],
  ANUNCIO_CAMBIADO: ['letrero', 'ANUNCIO'],
  ANUNCIO_PAUSADO: ['letrero', 'ANUNCIO'],
  ANUNCIO_ACTIVADO: ['letrero', 'ANUNCIO'],
  ANUNCIO_CONFIRMADO: ['letrero', 'ANUNCIO'],
  ANUNCIO_OCULTO: ['letrero', 'ANUNCIO'],
  ANUNCIO_REVISADO: ['letrero', 'ANUNCIO'],
  ANUNCIO_CERRADO: ['letrero', 'ANUNCIO'],
  CONVERSACION_ABIERTA: ['mensajes', 'ANUNCIO'],
  CONVERSACION_CERRADA: ['mensajes', 'ANUNCIO'],
  WHATSAPP_COMPARTIDO: ['celular', 'ANUNCIO'],
  VISITA_PROPUESTA: ['calendario', 'ANUNCIO'],
  VISITA_CAMBIO_ESTADO: ['calendario', 'ANUNCIO'],
};

/** Uno que esta versión no conoce se cuenta igual: el texto es del servidor. */
export const dibujoDeEntrada = (tipo: TipoEntradaHistoria): NombreDibujo =>
  ENTRADA[tipo]?.[0] ?? 'cuaderno';

export const SIN_REGISTRO = 'No hay registro de quién lo hizo';

/** Quién y por dónde. Lo que no se sabe se dice; lo que son varios meses no tiene un solo quién. */
export function quienLoHizo(e: EntradaHistoria, rol: Rol, otra: string): string | null {
  if (e.tipo === 'PAGOS_A_TIEMPO') return null;
  if (e.reconstruido) return SIN_REGISTRO;
  if (e.actor === null) return null;
  if (e.actor === 'SISTEMA') return 'Quedó solo, por la fecha o por RentCheck';
  const quien = (e.actor === 'ARRENDADOR') === (rol === 'arrendador') ? 'Tú' : otra;
  return e.medio === 'ENLACE' ? `${quien}, desde un enlace` : quien;
}

const texto = (datos: EntradaHistoria['despues'], campo: string): string | null => {
  const valor = datos?.[campo];
  return typeof valor === 'string' && valor !== '' ? valor : null;
};

/** La pantalla de esa cosa, si existe para ese rol y se sabe cuál es. */
export function destinoDeEntrada(
  e: EntradaHistoria,
  {
    rol,
    contratoId,
    inmuebleId,
    unidadId,
  }: { rol: Rol; contratoId: string | null; inmuebleId: string | null; unidadId: string },
): Href | null {
  const suyo = rol === 'arrendador';
  const ruta = (pathname: string, params: Record<string, string> = {}) =>
    ({ pathname, params }) as unknown as Href;
  // Lo de la ficha de un lugar no es de ningún arriendo.
  const contrato = (pantalla = '', params: Record<string, string> = {}) =>
    contratoId
      ? ruta(`/${suyo ? 'contrato' : 'mi-contrato'}/[id]${pantalla}`, { id: contratoId, ...params })
      : null;
  if (e.pago_id) {
    return suyo
      ? ruta('/pago/[id]', { id: e.pago_id })
      : ruta('/enviado/[id]', { id: e.pago_id, ...(contratoId ? { contratoId } : {}) });
  }
  if (e.solicitud_id) {
    return ruta(suyo ? '/mantenimiento/[id]' : '/solicitud/[id]', { id: e.solicitud_id });
  }
  const mes = texto(e.despues, 'mes');
  const servicio = texto(e.despues, 'servicio');
  const factura = texto(e.despues, 'factura');
  switch (ENTRADA[e.tipo]?.[1]) {
    // Cada uno llega a su pantalla en su fase; mientras tanto, a donde se ve.
    case 'ACUERDO':
      return contrato('/acuerdo');
    case 'CUENTA':
      return contrato('/estado-cuenta');
    case 'SALDO':
      return contrato('/saldo');
    case 'CIERRE':
      return mes ? contrato('/mes/[periodo]', { periodo: mes }) : null;
    case 'PAPELES':
      return contrato('/cartas');
    case 'PAZ':
      return contrato('/paz-y-salvo');
    case 'ANUNCIO':
      return suyo && inmuebleId
        ? ruta('/inmueble/[id]/unidad/[unidadId]', { id: inmuebleId, unidadId })
        : null;
    case 'ENLACES':
      return suyo ? ruta('/enlaces') : null;
    case 'CONTRATO':
      return contrato();
    case 'FOTOS':
      return contrato(suyo ? '/inventario' : '/fotos');
    case 'FICHA':
      return suyo && inmuebleId
        ? ruta('/inmueble/[id]/unidad/[unidadId]/ficha', { id: inmuebleId, unidadId })
        : null;
    case 'SERVICIOS':
      return suyo && inmuebleId
        ? ruta('/inmueble/[id]/unidad/[unidadId]/servicios', { id: inmuebleId, unidadId })
        : contrato('/al-dia');
    case 'SERVICIO':
      return mes && servicio ? contrato('/servicio', { servicio, mes }) : null;
    case 'REGLA':
      if (!suyo) return contrato('/partes');
      return inmuebleId && servicio ? ruta('/inmueble/[id]/regla', { id: inmuebleId, servicio }) : null;
    case 'PARTE':
      if (!factura) return null;
      return suyo
        ? ruta('/recibo-compartido/[id]/parte', { id: factura, ...(contratoId ? { contratoId } : {}) })
        : contrato('/parte', { facturaId: factura });
    default:
      return null;
  }
}

// ---- El cierre de un mes ----

/** Los que se pidieron ese mes; null si no hubo. */
export function arreglosDelCierre({ arreglos }: CierreMes): { titulo: string; detalle: string } | null {
  const n = arreglos.length;
  if (n === 0) return null;
  const sinResolver = arreglos.filter((a) => a.estado !== 'RESUELTO').length;
  return {
    titulo: `${n} ${plural(n, 'arreglo', 'arreglos')}`,
    detalle:
      sinResolver === 0
        ? plural(n, 'Quedó resuelto', 'Quedaron resueltos')
        : `${sinResolver} sin resolver al terminar el mes`,
  };
}

/** Lo que no coincidía de los pagos y los recibos de ese mes; null si no hubo. */
export function desacuerdosDelCierre({ desacuerdos }: CierreMes): { titulo: string; detalle: string } | null {
  const n = desacuerdos.length;
  if (n === 0) return null;
  const abiertos = desacuerdos.filter((d) => d.abierto).length;
  return {
    titulo: `En ${n} ${plural(n, 'cosa', 'cosas')} no coincidían`,
    detalle:
      abiertos === 0
        ? 'Ya se aclaró'
        : `${abiertos} ${plural(abiertos, 'sigue', 'siguen')} sin aclarar`,
  };
}

export function textoConforme(
  { estado, aceptado_en }: CierreMes['conformes']['arrendador'],
  mio: boolean,
): string {
  const dia = aceptado_en ? formatearFechaLarga(aceptado_en) : null;
  switch (estado) {
    case 'VIGENTE':
      return ['De acuerdo', dia].filter(Boolean).join(', ');
    case 'CAMBIO':
      return `${mio ? 'Estuviste' : 'Estuvo'} de acuerdo${dia ? ` el ${dia}` : ''}, pero después algo cambió`;
    case 'SIN_RESPONDER':
      return mio ? 'Falta tu respuesta' : 'Falta que responda';
    default:
      return 'Por verificar';
  }
}

export const esCierre = (x: unknown): x is CierreMes => {
  const cierre = x as Partial<CierreMes> | null | undefined;
  return !!cierre?.arriendo && !!cierre.conformes && Array.isArray(cierre.servicios) && Array.isArray(cierre.arreglos);
};
