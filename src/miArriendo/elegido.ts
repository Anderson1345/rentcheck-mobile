// Con varios arriendos propios, cuál se está viendo en las pestañas. Solo en memoria, y solo vale si sigue en la lista.
import { useSyncExternalStore } from 'react';

import type { MiArriendoResumen } from '../api/miArriendo';
import { useMisArriendos } from '../consultas/miArriendo';

let elegido: string | null = null;
const oyentes = new Set<() => void>();
const suscribir = (oyente: () => void) => {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
};

export function elegirArriendoPropio(id: string | null): void {
  elegido = id;
  oyentes.forEach((oyente) => oyente());
}

/** El que se está viendo: el elegido o el más nuevo de los que sigue llevando. */
export const arriendoALaVista = (
  lista: readonly MiArriendoResumen[] | undefined,
  id: string | null,
): MiArriendoResumen | null => {
  const activos = (lista ?? []).filter((a) => a.estado === 'ACTIVO');
  return activos.find((a) => a.id === id) ?? activos[0] ?? null;
};

export function useArriendoPropio(habilitada = true) {
  const consulta = useMisArriendos(habilitada);
  const id = useSyncExternalStore(suscribir, () => elegido);
  const activos = (consulta.data ?? []).filter((a) => a.estado === 'ACTIVO');
  return { consulta, arriendo: arriendoALaVista(consulta.data, id), varios: activos.length > 1 };
}
