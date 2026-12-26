// Un solo mensaje de conexión por pantalla. Los bloques (Esqueleto, ErrorConReintento, AvisoSinConexion) no explican la
// conexión por su cuenta: le cuentan a su Pantalla cómo están y ella decide qué se ve, una vez.
import { QueryClientContext } from '@tanstack/react-query';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import { probarOtraVez } from '../../consultas/cliente-consultas';
import { useConectando, useSinConexion, useSinInternet } from '../../consultas/conexion';

export type Bloque =
  /** Hay algo cargado a la vista, aunque a otro bloque le falte lo suyo. */
  | { clase: 'datos' }
  /** Sin esto no hay nada que mostrar, y viene en camino. */
  | { clase: 'esperando' }
  /** No llegó por la conexión. */
  | { clase: 'fallo'; que: string; reintentar: () => void }
  /** El botón de una pantalla de acceso, que dice él mismo que está conectando. */
  | { clase: 'boton' };

export type QueSeVe =
  | { modo: 'normal'; conDatos: boolean }
  /** Nada que mostrar todavía: el mensaje va en el centro, en lugar del contenido. */
  | { modo: 'conectando' | 'no-cargo' | 'sin-internet'; conDatos: false; que: string }
  /** Lo que ya se ve se deja, con una barra arriba. */
  | { modo: 'barra-conectando' | 'barra-no-cargo' | 'barra-sin-internet'; conDatos: true; que: string | null };

interface Marco {
  registrar: (id: string, bloque: Bloque) => () => void;
  ve: QueSeVe;
}

export const ContextoMarco = createContext<Marco | null>(null);

interface Conexion {
  /** Algo espera a que el servidor despierte. */
  conectando: boolean;
  /** Lo último que se pidió no llegó. */
  sinSenal: boolean;
  /** Ni siquiera hay red: lo que se diga, dice eso. */
  sinInternet: boolean;
}

/** Con los bloques en el orden en que están en la pantalla. */
export function queSeVe(
  bloques: readonly Bloque[],
  { conectando, sinSenal, sinInternet }: Conexion,
): QueSeVe {
  const fallo = bloques.find((b) => b.clase === 'fallo');
  const esperando = bloques.some((b) => b.clase === 'esperando');
  // Una pantalla que no espera ni le falló nada (un formulario) ya muestra lo suyo.
  const conDatos = bloques.some((b) => b.clase === 'datos') || (!esperando && !fallo);
  const que = fallo ? fallo.que : null;
  if (!conDatos) {
    if (esperando) {
      return conectando
        ? { modo: sinInternet ? 'sin-internet' : 'conectando', conDatos, que: que ?? '' }
        : { modo: 'normal', conDatos };
    }
    return { modo: sinInternet ? 'sin-internet' : 'no-cargo', conDatos, que: que ?? '' };
  }
  if (bloques.some((b) => b.clase === 'boton')) return { modo: 'normal', conDatos };
  const algoFalta = fallo !== undefined || sinSenal;
  if (sinInternet && (conectando || algoFalta)) return { modo: 'barra-sin-internet', conDatos, que };
  if (conectando) return { modo: 'barra-conectando', conDatos, que };
  if (algoFalta) return { modo: 'barra-no-cargo', conDatos, que };
  return { modo: 'normal', conDatos };
}

/** Lo que usa Pantalla: el contexto para sus bloques, qué mostrar y «Probar otra vez». */
export function useMarcoConexion(): { marco: Marco; ve: QueSeVe; reintentar: () => void } {
  const [bloques, setBloques] = useState<ReadonlyMap<string, Bloque>>(() => new Map());
  const conectando = useConectando();
  const sinSenal = useSinConexion();
  const sinInternet = useSinInternet();
  const cliente = useContext(QueryClientContext);
  const registrar = useCallback((id: string, bloque: Bloque) => {
    setBloques((antes) => new Map(antes).set(id, bloque));
    return () =>
      setBloques((antes) => {
        const quedan = new Map(antes);
        quedan.delete(id);
        return quedan;
      });
  }, []);
  const ve = useMemo(
    () => queSeVe([...bloques.values()], { conectando, sinSenal, sinInternet }),
    [bloques, conectando, sinSenal, sinInternet],
  );
  const marco = useMemo(() => ({ registrar, ve }), [registrar, ve]);
  const reintentar = () => {
    for (const b of bloques.values()) if (b.clase === 'fallo') b.reintentar();
    // Y lo demás que falló; se salta lo que ya va en camino.
    probarOtraVez(cliente);
  };
  return { marco, ve, reintentar };
}

/** Un bloque le cuenta a su Pantalla cómo está. Devuelve qué se está mostrando; null fuera de una Pantalla. */
export function useBloque(bloque: Bloque | null): QueSeVe | null {
  const marco = useContext(ContextoMarco);
  const id = useId();
  const reintentar = useRef<() => void>(() => undefined);
  const suyo = bloque?.clase === 'fallo' ? bloque.reintentar : undefined;
  useEffect(() => {
    reintentar.current = suyo ?? (() => undefined);
  });
  const registrar = marco?.registrar;
  const clase = bloque?.clase;
  const que = bloque?.clase === 'fallo' ? bloque.que : '';
  useLayoutEffect(() => {
    if (!registrar || !clase) return undefined;
    return registrar(
      id,
      clase === 'fallo' ? { clase, que, reintentar: () => reintentar.current() } : { clase },
    );
  }, [registrar, id, clase, que]);
  return marco?.ve ?? null;
}
