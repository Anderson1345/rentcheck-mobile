import { useRef, useState } from 'react';

/** Pide el recurso otra vez y entrega la URL nueva, o solo avisa que hay que volver a pedir la lista. */
export type RenovarFoto = () => Promise<string | null | undefined> | void;

/**
 * La URL firmada de una foto caduca. Si falla, se renueva una sola vez; si vuelve a fallar (o llega la misma),
 * se devuelve null y se ve el dibujo. La URL solo vive en memoria.
 */
export function useFotoConRelevo(uri: string | null | undefined, renovar?: RenovarFoto) {
  const [rotas, setRotas] = useState<readonly string[]>([]);
  const [relevo, setRelevo] = useState<string | null>(null);
  const renovada = useRef(false);
  const candidatas = [uri, relevo].filter((u): u is string => Boolean(u));
  const mostrada = candidatas.find((u) => !rotas.includes(u)) ?? null;

  async function alFallar() {
    if (mostrada) setRotas((antes) => [...antes, mostrada]);
    if (renovada.current || !renovar) return;
    renovada.current = true;
    try {
      const nueva = await renovar();
      if (nueva) setRelevo(nueva);
    } catch {
      // Sin URL nueva se queda el dibujo.
    }
  }

  return { mostrada, alFallar: () => void alFallar() };
}
