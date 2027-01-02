// Lo que comparten las pantallas de una conversación: se busca por su id y cada una pone su título mientras carga. Si ya está
// en memoria no se pide otra vez.
import { useLocalSearchParams, useRouter } from 'expo-router';
import type { ReactNode } from 'react';

import { ErrorApi } from '../../../api/cliente';
import type { RolDeConversacion } from '../../../api/conversaciones';
import { esRutaDesconocida } from '../../../api/errores';
import { useCharla } from '../../../consultas/charla';
import type { CharlaGuardada } from '../../../conversacion/charla';
import { RUTA_MENSAJES, rutaCharla, rutaInteresados } from '../../../portal/rutas';
import { useVolver } from '../../navegacion/useVolver';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { Pantalla } from '../Pantalla';
import { ConPortal } from '../portal/ConPortal';

interface Props<R extends RolDeConversacion> {
  rol: R;
  titulo: string;
  /** Es el chat: trae lo nuevo mientras se ve. */
  preguntando?: boolean;
  /** Es el chat: desde un aviso se vuelve a la lista; desde las demás, al chat. */
  esElChat?: boolean;
  children: (charla: CharlaGuardada<R>, volver: () => void) => ReactNode;
}

export const listaDe = (rol: RolDeConversacion) => (rol === 'arrendador' ? rutaInteresados() : RUTA_MENSAJES);

export function ConCharla<R extends RolDeConversacion>(props: Props<R>) {
  return (
    <ConPortal>
      <Carga {...props} />
    </ConPortal>
  );
}

function Carga<R extends RolDeConversacion>({ rol, titulo, preguntando, esElChat = false, children }: Props<R>) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const consulta = useCharla(rol, id ?? '', { preguntando });
  const volver = useVolver(esElChat ? listaDe(rol) : rutaCharla(rol, id ?? ''));
  const { data, error, isPending } = consulta;
  const noEsta = error instanceof ErrorApi && error.status === 404 && !esRutaDesconocida(error);
  if (data && !noEsta) return <>{children(data, volver)}</>;
  return (
    <Pantalla testID="charla-cargando" cabecera={<CabeceraTitulo titulo={titulo} onVolver={volver} />}>
      {isPending ? (
        <Esqueleto filas={4} />
      ) : noEsta ? (
        <>
          <EstadoVacio dibujo="mensajes" titulo="Esta conversación ya no está" detalle="Puede que sea de otra cuenta." />
          <Boton variante="secundario" titulo="Ver mis conversaciones" onPress={() => router.dismissTo(listaDe(rol))} />
        </>
      ) : (
        <ErrorConReintento que="la conversación" error={error} onReintentar={() => void consulta.refetch()} />
      )}
    </Pantalla>
  );
}
