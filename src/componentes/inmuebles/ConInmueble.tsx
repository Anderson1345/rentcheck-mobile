import type { ReactNode } from 'react';

import { ErrorApi } from '../../api/cliente';
import type { Inmueble } from '../../api/inmuebles';
import { useInmueble } from '../../consultas/inmuebles';
import { EsqueletoCarga } from '../EsqueletoCarga';
import { EstadoMensaje } from '../EstadoMensaje';
import { Boton } from '../v5/Boton';
import { ErrorConReintento } from '../v5/ErrorConReintento';
import { PantallaV5, useVolver } from '../v5/PantallaV5';

interface Props {
  id: string;
  /** El titular mientras carga o si falla: el mismo que tendrá la pantalla. */
  titulo: string;
  /** Contenido cuando el inmueble ya cargó (pone su propia pantalla). */
  children: (inmueble: Inmueble) => ReactNode;
  /** Mensaje del "No encontrado" (por ejemplo, si falta la unidad dentro del inmueble). */
  faltaAlgo?: (inmueble: Inmueble) => boolean;
  mensajeNoEncontrado?: string;
}

/** Carga el inmueble y resuelve cargando, "No encontrado" (404) y errores con Reintentar. */
export function ConInmueble({
  id,
  titulo,
  children,
  faltaAlgo,
  mensajeNoEncontrado = 'Esto no existe o no tienes acceso a ello.',
}: Props) {
  const { data: inmueble, isPending, error, refetch } = useInmueble(id);
  const volver = useVolver('/inmuebles');

  const noEncontrado =
    inmueble === undefined
      ? error instanceof ErrorApi && error.status === 404
      : faltaAlgo?.(inmueble) === true;
  if (inmueble !== undefined && !noEncontrado) return <>{children(inmueble)}</>;
  return (
    <PantallaV5 titulo={titulo} respaldo="/inmuebles">
      {noEncontrado ? (
        <EstadoMensaje titulo="No encontrado" mensaje={mensajeNoEncontrado}>
          <Boton titulo="Volver" onPress={volver} />
        </EstadoMensaje>
      ) : isPending ? (
        <EsqueletoCarga filas={3} />
      ) : (
        <ErrorConReintento error={error} onReintentar={() => void refetch()} />
      )}
    </PantallaV5>
  );
}
