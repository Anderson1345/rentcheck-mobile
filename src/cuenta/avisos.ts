// Los grupos de avisos al celular en palabras. Qué grupos tiene cada rol lo dice el servidor.
import type { GrupoAviso } from '../api/avisos';
import type { NombreDibujo } from '../componentes/v6/dibujos';

interface TextoGrupo {
  dibujo: NombreDibujo;
  titulo: string;
  detalle: string;
}
export type RolAvisos = 'arrendador' | 'inquilino';

const GRUPOS: Record<RolAvisos, Record<GrupoAviso, TextoGrupo>> = {
  arrendador: {
    PAGOS: {
      dibujo: 'billetes',
      titulo: 'Pagos',
      detalle: 'Un pago por revisar, un mes vencido o la parte de un recibo',
    },
    URGENTE: {
      dibujo: 'alerta',
      titulo: 'Algo urgente',
      detalle: 'Un arreglo que te piden o un desacuerdo',
    },
    VENCIMIENTOS: {
      dibujo: 'calendario',
      titulo: 'Se vence algo',
      detalle: 'Un contrato por terminar o la fecha para avisar',
    },
    ARREGLOS: { dibujo: 'herramientas', titulo: 'Arreglos', detalle: 'Novedades de un arreglo' },
    CONTRATO: { dibujo: 'contrato', titulo: 'Contrato', detalle: 'Cambios en un contrato' },
    MENSAJES: { dibujo: 'mensajes', titulo: 'Mensajes', detalle: 'Preguntan por tu anuncio o responden una visita' },
  },
  inquilino: {
    PAGOS: {
      dibujo: 'billetes',
      titulo: 'Pagos',
      detalle: 'Se acerca la fecha, te responden un pago o llega tu parte de un recibo',
    },
    ARREGLOS: {
      dibujo: 'herramientas',
      titulo: 'Arreglos',
      detalle: 'Novedades de un arreglo que pediste',
    },
    CONTRATO: {
      dibujo: 'contrato',
      titulo: 'Tu contrato',
      detalle: 'Si termina, si sigue o si cambia el valor',
    },
    URGENTE: { dibujo: 'alerta', titulo: 'Algo urgente', detalle: 'Lo que no da espera' },
    VENCIMIENTOS: { dibujo: 'calendario', titulo: 'Se vence algo', detalle: 'Fechas del contrato' },
    MENSAJES: {
      dibujo: 'mensajes',
      titulo: 'Mensajes',
      detalle: 'Te responden, hay una visita o sale un lugar como el que buscas',
    },
  },
};

/** Un grupo que esta versión no conoce se puede apagar igual. */
export const textoDeGrupo = (rol: RolAvisos, grupo: GrupoAviso): TextoGrupo =>
  GRUPOS[rol][grupo] ?? { dibujo: 'campana', titulo: 'Otros avisos', detalle: 'Lo demás' };

/**
 * Esta versión no registra el celular (eso necesita un APK nuevo). Al agregarlo, pasa a true y solo queda el aviso de
 * Expo Go o el del servidor.
 */
const REGISTRA_EL_CELULAR: boolean = false;

/** Por qué todavía no llega ninguno; null si llegan. */
export function porQueNoLlegan(disponible: boolean, enExpoGo: boolean): string | null {
  if (!disponible) return 'RentCheck todavía no manda avisos al celular.';
  if (enExpoGo) return 'Expo Go no los recibe: hace falta la app instalada.';
  return REGISTRA_EL_CELULAR ? null : 'Esta versión de la app todavía no los recibe.';
}
