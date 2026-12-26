import { type Href, useRouter } from 'expo-router';

import type { AccionArrendador } from './acciones';

export const rutaDeQuien = (clave: string): Href =>
  ({ pathname: '/de-quien', params: { accion: clave } }) as unknown as Href;

/** Si necesita un arriendo o un inmueble, primero se pregunta cuál (con uno solo, sigue derecho). */
export function useAbrirAccion() {
  const router = useRouter();
  return (accion: AccionArrendador) =>
    router.push(accion.necesita === null ? accion.ruta : rutaDeQuien(accion.clave));
}
