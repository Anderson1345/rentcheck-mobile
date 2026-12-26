import { type QueryCache, QueryClientContext } from '@tanstack/react-query';
import { useCallback, useContext, useEffect, useState, useSyncExternalStore } from 'react';

import { esFallaDeConexion } from '../api/cliente';
import { conexionDeLaApp } from '../api/conexion';

/** Una espera más corta que esto no se le cuenta a nadie: con el servidor despierto no parpadea nada. */
export const ESPERA_SIN_DECIR_NADA_MS = 2_000;

/** ¿Hay algo esperando a que el servidor despierte, hace más de 2 s? */
export function useConectando(): boolean {
  const { esperandoDesde } = useSyncExternalStore(conexionDeLaApp.suscribir, conexionDeLaApp.leer);
  const [avisada, setAvisada] = useState<number | null>(null);
  useEffect(() => {
    if (esperandoDesde === null) return undefined;
    const falta = Math.max(0, esperandoDesde + ESPERA_SIN_DECIR_NADA_MS - Date.now());
    const temporizador = setTimeout(() => setAvisada(esperandoDesde), falta);
    return () => clearTimeout(temporizador);
  }, [esperandoDesde]);
  return esperandoDesde !== null && avisada === esperandoDesde;
}

/** ¿La espera (o lo que no cargó) es porque falta internet? Solo no dice nada: matiza a `useConectando`. */
export const useSinInternet = () =>
  useSyncExternalStore(conexionDeLaApp.suscribir, () => conexionDeLaApp.leer().sinInternet);

/**
 * ¿Lo último que respondió alguna consulta fue una falla de conexión? Se lee de la caché, sin sondear la red:
 * se enciende cuando una consulta que está a la vista falla por conexión y se apaga en cuanto cualquiera vuelve a
 * funcionar.
 */
export function sinConexion(cache: QueryCache): boolean {
  let fallo = 0;
  let exito = 0;
  for (const consulta of cache.getAll()) {
    const { state } = consulta;
    if (esFallaDeConexion(state.error) && consulta.isActive()) fallo = Math.max(fallo, state.errorUpdatedAt);
    exito = Math.max(exito, state.dataUpdatedAt);
  }
  return fallo > 0 && fallo >= exito;
}

/** Sin consultas alrededor (una pantalla suelta) no hay nada que se haya dejado de cargar. */
export function useSinConexion(): boolean {
  const cache = useContext(QueryClientContext)?.getQueryCache();
  const suscribir = useCallback(
    (avisar: () => void) => cache?.subscribe(avisar) ?? (() => undefined),
    [cache],
  );
  return useSyncExternalStore(suscribir, () => cache !== undefined && sinConexion(cache));
}
