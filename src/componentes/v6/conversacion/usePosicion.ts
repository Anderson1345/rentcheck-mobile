import { useRef, useState } from 'react';
import type { LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent, ScrollViewInstance } from 'react-native';

import { useReducirMovimiento } from '../useReducirMovimiento';

/** A menos de esto del final, lo nuevo se ve solo. */
const CERCA_DEL_FINAL = 80;
/** A menos de esto del principio se traen los de más atrás. */
const CERCA_DEL_PRINCIPIO = 160;

/**
 * Dónde va leyendo: abre en el último mensaje y se queda ahí mientras lleguen otros. Si la persona subió a leer, no la mueve:
 * cuenta cuántos hay sin ver.
 */
export function usePosicion(mensajes: readonly { id: string; mio: boolean }[], alPrincipio: () => void) {
  const lista = useRef<ScrollViewInstance>(null);
  const reducir = useReducirMovimiento();
  const [alFinal, setAlFinal] = useState(true);
  const ultimo = mensajes.at(-1)?.id;
  /** El último que alcanzó a ver. */
  const [visto, setVisto] = useState(ultimo);
  if (alFinal && visto !== ultimo) setVisto(ultimo);
  /** Ya se puso en el final al abrir. */
  const puesto = useRef(false);
  const siguiendo = useRef(true);

  const bajar = (animado: boolean) => lista.current?.scrollToEnd({ animated: animado && !reducir });
  const desde = mensajes.findIndex((m) => m.id === visto);
  return {
    lista,
    alFinal,
    sinVer: alFinal || desde < 0 ? 0 : mensajes.slice(desde + 1).filter((m) => !m.mio).length,
    irAlFinal: () => {
      siguiendo.current = true;
      setAlFinal(true);
      bajar(true);
    },
    alMedir: (_: LayoutChangeEvent) => {
      // El teclado la hizo más corta: el final sigue a la vista.
      if (puesto.current && siguiendo.current) bajar(false);
    },
    alCrecer: () => {
      if (siguiendo.current) bajar(puesto.current);
      puesto.current = true;
    },
    alMover: ({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) => {
      const falta = contentSize.height - contentOffset.y - layoutMeasurement.height;
      siguiendo.current = falta < CERCA_DEL_FINAL;
      setAlFinal(siguiendo.current);
      if (puesto.current && !siguiendo.current && contentOffset.y < CERCA_DEL_PRINCIPIO) alPrincipio();
    },
  };
}
