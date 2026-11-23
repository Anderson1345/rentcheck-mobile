import { useCallback, useEffect, useRef, useState } from 'react';

import { enviarMensajeAsistente } from '../api/asistente';
import type { RolSesion } from '../sesion/tipos';
import { prepararAcciones } from './acciones';
import {
  armarCuerpo,
  LARGO_MAXIMO_MENSAJE,
  type MensajeChat,
  rolParaEnviar,
} from './conversacion';
import { mensajeDeErrorAsistente } from './errores';

interface Opciones {
  /** El rol activo: el del grupo de rutas desde el que se abrió el asistente. */
  rol: RolSesion;
  /** Los roles de la sesión. Hoy una sesión tiene uno solo; con ambos, el rol se manda al servidor. */
  rolesDeLaSesion?: readonly RolSesion[];
}

/**
 * La conversación del asistente, SOLO en memoria: no se guarda en disco, ni en la caché de consultas, ni
 * en logs (ni el texto de la persona ni el de las respuestas). Vive mientras viva la pantalla: se borra al
 * cerrar sesión (el grupo de rutas se desmonta) y con "Nueva conversación".
 */
export function useConversacion({ rol, rolesDeLaSesion }: Opciones) {
  const [mensajes, setMensajes] = useState<MensajeChat[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // La lista "de verdad" va en una referencia para armar el historial con lo último, sin esperar al render.
  const lista = useRef<MensajeChat[]>([]);
  const siguienteId = useRef(1);
  const enCurso = useRef(false);
  /** Sube con cada "Nueva conversación": una respuesta que llega después ya no pertenece a la conversación. */
  const generacion = useRef(0);
  const montado = useRef(true);

  useEffect(() => {
    montado.current = true;
    return () => {
      montado.current = false;
    };
  }, []);

  const actualizar = useCallback((cambio: (anterior: MensajeChat[]) => MensajeChat[]) => {
    lista.current = cambio(lista.current);
    setMensajes(lista.current);
  }, []);

  /**
   * Manda un mensaje con el historial de la conversación. Devuelve true si el asistente respondió; si
   * falla, el mensaje de la persona se quita de la conversación (para que no quede un turno sin
   * respuesta en el historial) y la pantalla puede devolverlo al campo.
   */
  const enviar = useCallback(
    async (textoCrudo: string): Promise<boolean> => {
      const texto = textoCrudo.trim().slice(0, LARGO_MAXIMO_MENSAJE);
      if (texto === '' || enCurso.current) return false;
      enCurso.current = true;
      const mia = generacion.current;

      const cuerpo = armarCuerpo(texto, lista.current, rolParaEnviar(rol, rolesDeLaSesion ?? [rol]));
      const idPersona = siguienteId.current++;
      actualizar((anterior) => [
        ...anterior,
        { id: idPersona, autor: 'USUARIO', texto, acciones: [] },
      ]);
      setEnviando(true);
      setError(null);

      try {
        const respuesta = await enviarMensajeAsistente(cuerpo);
        if (generacion.current !== mia || !montado.current) return false;
        actualizar((anterior) => [
          ...anterior,
          {
            id: siguienteId.current++,
            autor: 'ASISTENTE',
            texto: respuesta.respuesta,
            acciones: prepararAcciones(respuesta.acciones, rol),
          },
        ]);
        return true;
      } catch (falla) {
        if (generacion.current !== mia || !montado.current) return false;
        actualizar((anterior) => anterior.filter((mensaje) => mensaje.id !== idPersona));
        setError(mensajeDeErrorAsistente(falla));
        return false;
      } finally {
        if (generacion.current === mia) {
          enCurso.current = false;
          if (montado.current) setEnviando(false);
        }
      }
    },
    [actualizar, rol, rolesDeLaSesion],
  );

  const nuevaConversacion = useCallback(() => {
    generacion.current += 1;
    enCurso.current = false;
    lista.current = [];
    setMensajes([]);
    setEnviando(false);
    setError(null);
  }, []);

  return { mensajes, enviando, error, enviar, nuevaConversacion };
}
