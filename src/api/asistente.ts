// Asistente de chat (ASIS-A1). Los tipos son los GENERADOS desde el OpenAPI (MensajeAsistenteDto,
// RespuestaAsistenteDto, AccionAsistenteDto, TurnoHistorialDto); aquí solo se les da un nombre corto.
// El servidor no guarda la conversación: la app reenvía el historial en cada mensaje. Ni el texto de la
// persona ni el de la respuesta se registran en ningún lado (la traducción de errores está en
// src/asistente/errores.ts).

import { api } from './cliente';
import type { components } from './tipos.gen';

export type MensajeAsistente = components['schemas']['MensajeAsistenteDto'];
export type RespuestaAsistente = components['schemas']['RespuestaAsistenteDto'];
export type AccionAsistente = components['schemas']['AccionAsistenteDto'];
export type TurnoHistorial = components['schemas']['TurnoHistorialDto'];
export type RolAsistente = NonNullable<MensajeAsistente['rol']>;

/**
 * Un mensaje puede gastar hasta 4 llamadas al modelo (herramientas y respuesta): más que el plazo normal
 * de 20 s, y lo mismo que la primera petición a un servidor dormido.
 */
export const TIEMPO_ASISTENTE_MS = 60_000;

/**
 * POST /asistente/mensaje. Errores: 400 ROL_REQUERIDO o VALIDACION, 401, 403, 429 (IA_CUOTA_AGOTADA o
 * límite por minuto) y 503 IA_NO_DISPONIBLE (IA apagada o proveedor caído).
 */
export const enviarMensajeAsistente = (cuerpo: MensajeAsistente) =>
  api.post<RespuestaAsistente>('/asistente/mensaje', cuerpo, { tiempo: TIEMPO_ASISTENTE_MS });
