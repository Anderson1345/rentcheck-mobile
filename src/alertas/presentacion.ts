import type { TipoAlerta } from '../api/alertas';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import type { TonoEstado } from '../tema';

export interface PresentacionAlerta {
  /** El objeto de su tema. */
  dibujo: NombreDibujo;
  tono: TonoEstado;
  /** Título corto sobre el mensaje del servidor (máx. 32 caracteres). */
  titulo: string;
}

/**
 * Cómo se ve cada tipo de alerta. `Record<TipoAlerta, …>` exige los 19 valores: si el backend agrega
 * uno y se regeneran los tipos, la compilación falla hasta que se le dé presentación. El tono sigue el
 * significado: peligro lo que ya salió mal (mora, rechazo), advertencia lo que pide atención pronto,
 * éxito lo resuelto, información lo que cambió y neutro lo que se canceló.
 */
export const PRESENTACION_ALERTA: Record<TipoAlerta, PresentacionAlerta> = {
  AJUSTE_IPC_PENDIENTE: { dibujo: 'grafica', tono: 'advertencia', titulo: 'Ya se puede subir el arriendo' },
  INQUILINO_EN_MORA: { dibujo: 'calendario_x', tono: 'peligro', titulo: 'Arriendo atrasado' },
  CONTRATO_PROXIMO_A_VENCER: { dibujo: 'calendario', tono: 'advertencia', titulo: 'El contrato termina pronto' },
  RECORDATORIO_PAGO_PROXIMO: { dibujo: 'calendario', tono: 'advertencia', titulo: 'Se acerca el día de pago' },
  SOLICITUD_MANTENIMIENTO_SIN_ATENDER: { dibujo: 'herramientas', tono: 'advertencia', titulo: 'Un arreglo espera respuesta' },
  TERMINACION_ANTICIPADA_SOLICITADA: { dibujo: 'caja', tono: 'advertencia', titulo: 'Terminación solicitada' },
  TERMINACION_ANTICIPADA_CANCELADA: { dibujo: 'contrato', tono: 'neutro', titulo: 'Terminación cancelada' },
  TERMINACION_ANTICIPADA_CONFIRMADA: { dibujo: 'caja', tono: 'informacion', titulo: 'Terminación confirmada' },
  AVISO_NO_RENOVACION_DADO: { dibujo: 'sobre', tono: 'advertencia', titulo: 'Aviso de no renovación' },
  AVISO_NO_RENOVACION_CANCELADO: { dibujo: 'sobre', tono: 'neutro', titulo: 'Aviso cancelado' },
  CONTRATO_PRORROGADO_AUTOMATICAMENTE: { dibujo: 'calendario_ok', tono: 'informacion', titulo: 'Prórroga automática' },
  CONTRATO_VINCULADO_POR_INQUILINO: { dibujo: 'llave', tono: 'exito', titulo: 'Ya entró a su contrato' },
  PAGO_APROBADO: { dibujo: 'recibo', tono: 'exito', titulo: 'Pago aprobado' },
  PAGO_RECHAZADO: { dibujo: 'calendario_x', tono: 'peligro', titulo: 'Pago no aprobado' },
  PAGO_ANULADO: { dibujo: 'alerta', tono: 'advertencia', titulo: 'Pago anulado' },
  SOLICITUD_MANTENIMIENTO_CREADA: { dibujo: 'herramientas', tono: 'informacion', titulo: 'Nuevo arreglo' },
  MANTENIMIENTO_CAMBIO_ESTADO: { dibujo: 'herramientas', tono: 'informacion', titulo: 'Novedad en un arreglo' },
  PRORROGA_APLICADA: { dibujo: 'calendario_ok', tono: 'informacion', titulo: 'Contrato prorrogado' },
  INCREMENTO_APLICADO: { dibujo: 'grafica', tono: 'informacion', titulo: 'Subió el arriendo' },
};

const GENERICA: PresentacionAlerta = {
  dibujo: 'campana',
  tono: 'neutro',
  titulo: 'Aviso',
};

/** Un tipo que el servidor agregue después de esta versión de la app se ve como un aviso genérico. */
export function presentacionDeAlerta(tipo: string): PresentacionAlerta {
  return Object.prototype.hasOwnProperty.call(PRESENTACION_ALERTA, tipo)
    ? PRESENTACION_ALERTA[tipo as TipoAlerta]
    : GENERICA;
}
