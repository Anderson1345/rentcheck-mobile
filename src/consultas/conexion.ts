import { type QueryCache, useQueryClient } from '@tanstack/react-query';
import { useCallback, useSyncExternalStore } from 'react';

import { ErrorSinConexion } from '../api/cliente';

/**
 * ¿Lo último que respondió alguna consulta fue «sin conexión»? Se lee de la caché, sin sondear la red:
 * se enciende cuando una consulta falla por conexión y se apaga en cuanto cualquiera vuelve a funcionar.
 */
export function sinConexion(cache: QueryCache): boolean {
  let fallo = 0;
  let exito = 0;
  for (const { state } of cache.getAll()) {
    if (state.error instanceof ErrorSinConexion) fallo = Math.max(fallo, state.errorUpdatedAt);
    exito = Math.max(exito, state.dataUpdatedAt);
  }
  return fallo > 0 && fallo >= exito;
}

export function useSinConexion(): boolean {
  const cache = useQueryClient().getQueryCache();
  const suscribir = useCallback((avisar: () => void) => cache.subscribe(avisar), [cache]);
  return useSyncExternalStore(suscribir, () => sinConexion(cache));
}
