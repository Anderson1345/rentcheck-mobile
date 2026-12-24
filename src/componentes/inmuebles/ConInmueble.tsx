import type { ReactNode } from 'react';

import { ErrorApi } from '../../api/cliente';
import type { Inmueble } from '../../api/inmuebles';
import { useInmueble } from '../../consultas/inmuebles';
import { EstadoMensaje } from '../EstadoMensaje';
import { EsqueletoV2 } from '../v2/EsqueletoV2';
import { ErrorConReintento } from '../v5/ErrorConReintento';
import { useVolver } from '../v5/PantallaV5';
import { CabeceraTitulo } from '../v6/Cabeceras';
import { Pantalla } from '../v6/Pantalla';

interface Props {
  id: string;
  /** El titular mientras carga o si falla: el mismo que tendrá la pantalla. */
  titulo: string;
  /** Contenido cuando el inmueble ya cargó (pone su propia pantalla). */
  children: (inmueble: Inmueble) => ReactNode;
  /** Mensaje del "No encontrado" (por ejemplo, si falta la unidad dentro del inmueble). */
  faltaAlgo?: (inmueble: Inmueble) => boolean;
  mensajeNoEncontrado?: string;
  /** false mientras se elimina: pedirlo otra vez daría 404. */
  habilitada?: boolean;
}

/** Carga el inmueble y resuelve cargando, "No encontrado" (404) y errores con Reintentar. */
export function ConInmueble({
  id,
  titulo,
  children,
  faltaAlgo,
  mensajeNoEncontrado = 'Esto no existe o no tienes acceso a ello.',
  habilitada = true,
}: Props) {
  const { data: inmueble, isPending, error, refetch } = useInmueble(id, habilitada);
  const volver = useVolver('/inmuebles');

  const noEncontrado =
    inmueble === undefined
      ? error instanceof ErrorApi && error.status === 404
      : faltaAlgo?.(inmueble) === true;
  if (inmueble !== undefined && !noEncontrado) return <>{children(inmueble)}</>;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo={titulo} onVolver={volver} />}>
      {noEncontrado ? (
        <EstadoMensaje titulo="No encontrado" mensaje={mensajeNoEncontrado} />
      ) : isPending ? (
        <EsqueletoV2 filas={3} />
      ) : (
        <ErrorConReintento error={error} onReintentar={() => void refetch()} />
      )}
    </Pantalla>
  );
}
