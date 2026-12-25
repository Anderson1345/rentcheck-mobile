import type { TipoAlerta } from '../api/alertas';
import type { NombreDibujo } from '../componentes/v6/dibujos';

export interface PresentacionAlerta {
  /** El objeto de su tema. */
  dibujo: NombreDibujo;
  /** Título corto sobre el mensaje del servidor (máx. 32 caracteres). */
  titulo: string;
}

/**
 * Cómo se ve cada tipo de alerta. `Record<TipoAlerta, …>` exige los 33 valores: si el backend agrega
 * uno y se regeneran los tipos, la compilación falla hasta que se le dé presentación.
 */
export const PRESENTACION_ALERTA: Record<TipoAlerta, PresentacionAlerta> = {
  AJUSTE_IPC_PENDIENTE: { dibujo: 'grafica', titulo: 'Ya se puede subir el arriendo' },
  INQUILINO_EN_MORA: { dibujo: 'calendario_x', titulo: 'Arriendo atrasado' },
  CONTRATO_PROXIMO_A_VENCER: { dibujo: 'calendario', titulo: 'El contrato termina pronto' },
  RECORDATORIO_PAGO_PROXIMO: { dibujo: 'calendario', titulo: 'Se acerca el día de pago' },
  SOLICITUD_MANTENIMIENTO_SIN_ATENDER: { dibujo: 'herramientas', titulo: 'Un arreglo espera respuesta' },
  TERMINACION_ANTICIPADA_SOLICITADA: { dibujo: 'caja', titulo: 'Terminación solicitada' },
  TERMINACION_ANTICIPADA_CANCELADA: { dibujo: 'contrato', titulo: 'Terminación cancelada' },
  TERMINACION_ANTICIPADA_CONFIRMADA: { dibujo: 'caja', titulo: 'Terminación confirmada' },
  AVISO_NO_RENOVACION_DADO: { dibujo: 'sobre', titulo: 'Aviso de no renovación' },
  AVISO_NO_RENOVACION_CANCELADO: { dibujo: 'sobre', titulo: 'Aviso cancelado' },
  CONTRATO_PRORROGADO_AUTOMATICAMENTE: { dibujo: 'calendario_ok', titulo: 'Prórroga automática' },
  CONTRATO_VINCULADO_POR_INQUILINO: { dibujo: 'llave', titulo: 'Ya entró a su contrato' },
  PAGO_APROBADO: { dibujo: 'recibo', titulo: 'Pago aprobado' },
  PAGO_RECHAZADO: { dibujo: 'calendario_x', titulo: 'Pago no aprobado' },
  PAGO_ANULADO: { dibujo: 'alerta', titulo: 'Pago anulado' },
  SOLICITUD_MANTENIMIENTO_CREADA: { dibujo: 'herramientas', titulo: 'Nuevo arreglo' },
  MANTENIMIENTO_CAMBIO_ESTADO: { dibujo: 'herramientas', titulo: 'Novedad en un arreglo' },
  PRORROGA_APLICADA: { dibujo: 'calendario_ok', titulo: 'Contrato prorrogado' },
  INCREMENTO_APLICADO: { dibujo: 'grafica', titulo: 'Subió el arriendo' },
  PAGO_REPORTADO: { dibujo: 'recibosolo', titulo: 'Te reportaron un pago' },
  PAGO_ANOTADO: { dibujo: 'billetes', titulo: 'Te anotaron un pago' },
  DESACUERDO_ABIERTO: { dibujo: 'balanza', titulo: 'Algo no coincide' },
  DESACUERDO_NUEVA_VERSION: { dibujo: 'balanza', titulo: 'Agregaron su versión' },
  DESACUERDO_RESUELTO: { dibujo: 'medalla', titulo: 'Quedó aclarado' },
  INQUILINO_CERRO_CUENTA: { dibujo: 'cedula', titulo: 'Cerró su cuenta' },
  REGLA_REPARTO_CAMBIADA: { dibujo: 'regla', titulo: 'Cambió cómo se reparte' },
  PARTE_ENVIADA: { dibujo: 'factura', titulo: 'Te toca una parte del recibo' },
  PARTE_CAMBIO: { dibujo: 'factura', titulo: 'Cambió tu parte del recibo' },
  PARTE_DICHA: { dibujo: 'monedas', titulo: 'Dice que ya te dio su parte' },
  PARTE_RESPONDIDA: { dibujo: 'monedas', titulo: 'Respondieron sobre tu parte' },
  PARTE_RECLAMADA: { dibujo: 'factura', titulo: 'Algo no le cuadra del recibo' },
  RECLAMO_RESPONDIDO: { dibujo: 'chat', titulo: 'Respondieron tu reclamo' },
  CONTRATO_POR_DECIDIR: { dibujo: 'bandera', titulo: 'Hay un contrato por decidir' },
};

const GENERICA: PresentacionAlerta = {
  dibujo: 'campana',
  titulo: 'Aviso',
};

/** Un tipo que el servidor agregue después de esta versión de la app se ve como un aviso genérico. */
export function presentacionDeAlerta(tipo: string): PresentacionAlerta {
  return Object.prototype.hasOwnProperty.call(PRESENTACION_ALERTA, tipo)
    ? PRESENTACION_ALERTA[tipo as TipoAlerta]
    : GENERICA;
}
