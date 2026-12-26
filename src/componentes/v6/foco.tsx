// Al abrir una respuesta puesta, el lector de pantalla pasa a la primera opción que apareció. Un campo que se llama igual
// que la pregunta no repite su nombre y queda listo para escribir.
import { createContext, type ReactNode, type RefObject, useCallback, useContext, useEffect, useRef } from 'react';
import { AccessibilityInfo, type HostInstance } from 'react-native';

/** Devuelve `true` una sola vez: a la primera opción que lo pide. */
type Turno = () => boolean;
const Contexto = createContext<Turno | null>(null);

export function FocoAlAbrir({ activo, children }: { activo: boolean; children: ReactNode }) {
  const falta = useRef(activo);
  const pedir = useCallback(() => {
    const mio = falta.current;
    falta.current = false;
    return mio;
  }, []);
  return <Contexto.Provider value={pedir}>{children}</Contexto.Provider>;
}

interface PreguntaAbierta {
  texto: string;
  /** La abrió la persona, no porque falte. */
  tocada: boolean;
}
export const Pregunta = createContext<PreguntaAbierta | null>(null);

export function useEsLaPregunta(etiqueta: string): { es: boolean; escribir: boolean } {
  const pregunta = useContext(Pregunta);
  const es = pregunta?.texto === etiqueta;
  return { es, escribir: es && pregunta.tocada };
}

/** Va en lo primero que se puede tocar de cada pieza de escoger; solo la primera que aparece toma el foco. */
export function usePrimeraOpcion(): RefObject<HostInstance | null> {
  const ref = useRef<HostInstance | null>(null);
  const pedir = useContext(Contexto);
  useEffect(() => {
    if (ref.current && pedir?.()) AccessibilityInfo.sendAccessibilityEvent(ref.current, 'focus');
  }, [pedir]);
  return ref;
}
