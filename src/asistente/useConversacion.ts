import { useCallback, useSyncExternalStore } from 'react';

import { enviarMensajeAsistente } from '../api/asistente';
import { useSesion } from '../sesion/SesionProvider';
import type { RolSesion } from '../sesion/tipos';
import { armarCuerpo, LARGO_MAXIMO_MENSAJE, rolParaEnviar } from './conversacion';
import { describirErrorAsistente } from './errores';
import {
  cambiarAsistente,
  duenoDe,
  generacionActual,
  leerAsistente,
  limpiarAsistente,
  siguienteId,
  suscribirAsistente,
} from './memoria';
import { prepararRespuesta } from './respuesta';

interface Opciones {
  /** El rol activo: el del grupo de rutas desde el que se abrió el asistente. */
  rol: RolSesion;
  /** Los roles de la sesión. Hoy una sesión tiene uno solo; con ambos, el rol se manda al servidor. */
  rolesDeLaSesion?: readonly RolSesion[];
}

let fallos = 0;

/**
 * La conversación del asistente de la persona que tiene la sesión. Vive en memoria.ts, no en la pantalla: si
 * la respuesta llega con la pantalla cerrada, queda en la conversación, y al volver no se puede enviar otra
 * mientras la anterior siga en curso.
 */
export function useConversacion({ rol, rolesDeLaSesion }: Opciones) {
  const { usuario } = useSesion();
  const dueno = duenoDe(rol, usuario?.id);
  const leer = useCallback(() => leerAsistente(dueno), [dueno]);
  const estado = useSyncExternalStore(suscribirAsistente, leer, leer);

  const escribir = useCallback(
    (campo: string) => cambiarAsistente(dueno, () => ({ campo })),
    [dueno],
  );

  /**
   * Manda un mensaje con el historial de la conversación. Si falla, el mensaje de la persona se quita de la
   * conversación (para que no quede un turno sin respuesta en el historial) y vuelve al campo.
   */
  const enviar = useCallback(
    async (textoCrudo: string): Promise<void> => {
      const texto = textoCrudo.trim().slice(0, LARGO_MAXIMO_MENSAJE);
      const { enviando, mensajes } = leerAsistente(dueno);
      if (texto === '' || enviando) return;
      const cuerpo = armarCuerpo(texto, mensajes, rolParaEnviar(rol, rolesDeLaSesion ?? [rol]));
      const idPersona = siguienteId();
      cambiarAsistente(dueno, (actual) => ({
        mensajes: [...actual.mensajes, { id: idPersona, autor: 'USUARIO', texto, acciones: [] }],
        enviando: true,
        error: null,
        reintento: null,
        textoFallido: null,
        campo: actual.campo.trim() === texto ? '' : actual.campo,
      }));
      const mia = generacionActual();

      try {
        const respuesta = prepararRespuesta(await enviarMensajeAsistente(cuerpo), rol, Date.now());
        if (generacionActual() !== mia) return;
        cambiarAsistente(dueno, (actual) => ({
          mensajes: [...actual.mensajes, { id: siguienteId(), autor: 'ASISTENTE', ...respuesta }],
          enviando: false,
        }));
      } catch (falla) {
        if (generacionActual() !== mia) return;
        const { mensaje, reintentoSegundos } = describirErrorAsistente(falla);
        fallos += 1;
        const reintento =
          reintentoSegundos === null ? null : { segundos: reintentoSegundos, fallo: fallos };
        cambiarAsistente(dueno, (actual) => ({
          mensajes: actual.mensajes.filter((m) => m.id !== idPersona),
          enviando: false,
          error: mensaje,
          reintento,
          textoFallido: texto,
          campo: actual.campo === '' ? texto : actual.campo,
        }));
      }
    },
    [dueno, rol, rolesDeLaSesion],
  );

  /** Reenvía el último mensaje que falló (el servidor lo recibe igual que la primera vez). */
  const reintentar = useCallback(async (): Promise<void> => {
    const { textoFallido } = leerAsistente(dueno);
    if (textoFallido !== null) await enviar(textoFallido);
  }, [dueno, enviar]);

  return { ...estado, escribir, enviar, reintentar, nuevaConversacion: limpiarAsistente };
}
