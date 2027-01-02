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
  const medida = useRef({ lista: 0, contenido: 0 });
  /** Trae los de atrás una vez por cada subida: quedarse arriba no los trae todos. */
  const subio = useRef(false);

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
    alMedir: ({ nativeEvent: { layout } }: LayoutChangeEvent) => {
      medida.current.lista = layout.height;
      // El teclado la hizo más corta: el final sigue a la vista.
      if (puesto.current && siguiendo.current) bajar(false);
    },
    alCrecer: (_ancho: number, alto: number) => {
      medida.current.contenido = alto;
      if (siguiendo.current) bajar(puesto.current);
      puesto.current = true;
    },
    alMover: ({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }: NativeSyntheticEvent<NativeScrollEvent>) => {
      const { lista: antes, contenido } = medida.current;
      const otraMedida = Math.abs(antes - layoutMeasurement.height) > 1 || Math.abs(contenido - contentSize.height) > 1;
      medida.current = { lista: layoutMeasurement.height, contenido: contentSize.height };
      // Lo que cambió es el espacio (el teclado, una barra, otro mensaje), no lo que la persona estaba leyendo.
      if (otraMedida && siguiendo.current) return bajar(false);
      const falta = contentSize.height - contentOffset.y - layoutMeasurement.height;
      siguiendo.current = falta < CERCA_DEL_FINAL;
      setAlFinal(siguiendo.current);
      const arriba = puesto.current && !siguiendo.current && contentOffset.y < CERCA_DEL_PRINCIPIO;
      if (arriba && !subio.current) alPrincipio();
      subio.current = arriba;
    },
  };
}
