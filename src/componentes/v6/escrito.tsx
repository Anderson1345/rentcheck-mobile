// «Volver» no pierde lo escrito sin preguntar. Los campos avisan cuando la persona cambió algo; `Pantalla` y
// `HojaInferior` preguntan antes de salir. Salir porque ya se guardó no pregunta: solo «Volver» y el atrás del teléfono.
import { createContext, type ReactNode, useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';

interface Anotador {
  anotar: (campo: string, hay: boolean) => void;
  soltar: (campo: string) => void;
  /** Sube al guardar: lo que hay desde ahí ya no está sin guardar. */
  vuelta: number;
}
const LoEscrito = createContext<Anotador | null>(null);

interface Salida {
  /** Sale con `volver`, o pregunta primero si hay algo escrito. */
  pedir: (volver: () => void) => void;
  /** El «Volver» de la cabecera: el atrás del teléfono hace lo mismo. */
  registrar: (volver: (() => void) | undefined) => void;
}
const ContextoSalida = createContext<Salida | null>(null);

/** El «Volver» de una cabecera: pregunta si hace falta. Fuera de una `Pantalla`, sale de una vez. */
export function useSalida(volver: (() => void) | undefined): () => void {
  const salida = useContext(ContextoSalida);
  useEffect(() => {
    salida?.registrar(volver);
  });
  return () => {
    if (!volver) return;
    if (salida) salida.pedir(volver);
    else volver();
  };
}

/**
 * Para un campo: devuelve lo que se llama cuando la persona lo cambia. Lo que llena la app no cuenta, y volver a lo que
 * había tampoco.
 */
export function useAvisaEscrito(valor: unknown): () => void {
  const contexto = useContext(LoEscrito);
  const campo = useId();
  const antes = useRef<{ valor: unknown; vuelta: number } | null>(null);
  const vuelta = contexto?.vuelta ?? 0;
  useEffect(() => {
    if (antes.current?.vuelta === vuelta) contexto?.anotar(campo, antes.current.valor !== valor);
  }, [campo, contexto, valor, vuelta]);
  useEffect(() => () => contexto?.soltar(campo), [campo, contexto]);
  return () => {
    if (antes.current?.vuelta !== vuelta) antes.current = { valor, vuelta };
  };
}

/** Lo escrito en una respuesta que ya se cerró sigue contando mientras la pregunta esté en la pantalla. */
export function ConservaEscrito({ children }: { children: ReactNode }) {
  const contexto = useContext(LoEscrito);
  const campos = useRef(new Set<string>());
  useEffect(() => {
    const vistos = campos.current;
    return () => vistos.forEach((campo) => contexto?.soltar(campo));
  }, [contexto]);
  const propio = useMemo<Anotador | null>(
    () =>
      contexto && {
        vuelta: contexto.vuelta,
        // Al volver a abrirla no se sabe qué había al principio: lo que se cambió una vez sigue contando.
        anotar: (campo, hay) => {
          if (!hay) return;
          campos.current.add(campo);
          contexto.anotar(campo, true);
        },
        soltar: () => undefined,
      },
    [contexto],
  );
  return <LoEscrito.Provider value={propio}>{children}</LoEscrito.Provider>;
}

/** Lo que llevan `Pantalla` y `HojaInferior`. `guardado` pasa a verdadero al guardar sin salir. */
export function useGuardaEscrito({ activa = true, guardado = false }: { activa?: boolean; guardado?: boolean }) {
  const campos = useRef(new Set<string>());
  const volverActual = useRef<(() => void) | undefined>(undefined);
  const [hay, setHay] = useState(false);
  const [vuelta, setVuelta] = useState(0);
  const [pendiente, setPendiente] = useState<{ volver: () => void } | null>(null);

  const [antesGuardado, setAntesGuardado] = useState(guardado);
  if (guardado !== antesGuardado) {
    setAntesGuardado(guardado);
    if (guardado) setVuelta(vuelta + 1);
  }

  const anotador = useMemo<Anotador>(() => {
    const cambiar = (campo: string, esta: boolean) => {
      if (esta) campos.current.add(campo);
      else campos.current.delete(campo);
      setHay(campos.current.size > 0);
    };
    return { vuelta, anotar: cambiar, soltar: (campo) => cambiar(campo, false) };
  }, [vuelta]);

  const preguntar = activa && hay;
  const pedir = useCallback(
    (volver: () => void) => {
      if (preguntar) setPendiente({ volver });
      else volver();
    },
    [preguntar],
  );
  const registrar = useCallback((volver: (() => void) | undefined) => {
    volverActual.current = volver;
  }, []);
  const salida = useMemo<Salida>(() => ({ pedir, registrar }), [pedir, registrar]);

  /** El atrás del teléfono. `false`: que siga lo de siempre. */
  const atras = useCallback(() => {
    if (!volverActual.current) return false;
    pedir(volverActual.current);
    return true;
  }, [pedir]);

  return {
    anotador,
    salida,
    pedir,
    atras,
    preguntar,
    preguntando: pendiente !== null,
    seguir: () => setPendiente(null),
    salir: () => {
      setPendiente(null);
      pendiente?.volver();
    },
  };
}

export function GuardaEscrito({ guarda, children }: { guarda: ReturnType<typeof useGuardaEscrito>; children: ReactNode }) {
  return (
    <ContextoSalida.Provider value={guarda.salida}>
      <LoEscrito.Provider value={guarda.anotador}>{children}</LoEscrito.Provider>
    </ContextoSalida.Provider>
  );
}
