// Asistente de chat (ASIS-A1). Los tipos son los GENERADOS desde el OpenAPI (MensajeAsistenteDto,
// RespuestaAsistenteDto, AccionAsistenteDto, TurnoHistorialDto); aquí solo se les da un nombre corto.
// El servidor no guarda la conversación: la app reenvía el historial en cada mensaje. Ni el texto de la
// persona ni el de la respuesta se registran en ningún lado (la traducción de errores está en
// src/asistente/errores.ts).

import { api } from './cliente';
import type { components } from './tipos.gen';

export type MensajeAsistente = components['schemas']['MensajeAsistenteDto'];
type RespuestaCompleta = components['schemas']['RespuestaAsistenteDto'];
/** Lo que agregó IA2-B2. Un servidor anterior no lo manda: aquí es opcional. */
type CamposNuevos = 'calculado_en' | 'tarjetas' | 'fuentes_legales' | 'borrador';
export type RespuestaAsistente = Omit<RespuestaCompleta, CamposNuevos> &
  Partial<Pick<RespuestaCompleta, CamposNuevos>>;
export type AccionAsistente = components['schemas']['AccionAsistenteDto'];
export type TurnoHistorial = components['schemas']['TurnoHistorialDto'];
export type RolAsistente = NonNullable<MensajeAsistente['rol']>;

/**
 * Espera máxima de UNA llamada al asistente: 45 s. Un mensaje puede gastar hasta 4 llamadas al modelo y el
 * servidor puede esperar hasta 12 s al proveedor (peor caso ~15 s), más que el plazo normal de 20 s. Va solo
 * en esta llamada (`opciones.tiempo`): el tiempo global del cliente no cambia.
 */
export const TIEMPO_ASISTENTE_MS = 45_000;

/**
 * POST /asistente/mensaje. Errores: 400 ROL_REQUERIDO o VALIDACION, 401, 403, 429 (IA_PROVEEDOR_OCUPADO:
 * el proveedor limitó el ritmo, con `detalles.reintentar_en_segundos` opcional; IA_CUOTA_AGOTADA: cuota diaria
 * propia; o el límite por minuto, DEMASIADAS_SOLICITUDES) y 503 IA_NO_DISPONIBLE (IA apagada o proveedor caído).
 */
export const enviarMensajeAsistente = (cuerpo: MensajeAsistente) =>
  api.post<RespuestaAsistente>('/asistente/mensaje', cuerpo, { tiempo: TIEMPO_ASISTENTE_MS });
