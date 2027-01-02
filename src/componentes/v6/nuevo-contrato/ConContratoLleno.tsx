import { Redirect } from 'expo-router';
import { type ReactNode, useState } from 'react';

import { esCodigo } from '../../../api/errores';
import { contratoQueYaSalio, useContratoLleno } from '../../../consultas/contratoPortal';
import { type BorradorGuardado, origenDe } from '../../../contratos/borrador';
import { borradorDeConversacion } from '../../../contratos/borradorConversacion';
import { rutaCharla } from '../../../portal/rutas';
import { hoyBogota } from '../../../utilidades/fechas';
import { useVolver } from '../../navegacion/useVolver';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { Pantalla } from '../Pantalla';
import { ConPortal } from '../portal/ConPortal';
import { useBorradorContrato } from './useBorradorContrato';

interface Props {
  /** La conversación. */
  id: string;
  /** Desde cuándo dijo que se quiere mudar. */
  mudanza: string | null;
  children: (borrador: BorradorGuardado) => ReactNode;
}

/** El formulario de siempre, con lo que ya se sabe de la conversación. Si se había dejado a medias, sigue donde iba. */
export const ConContratoLleno = (props: Props) => (
  <ConPortal>
    <Carga {...props} />
  </ConPortal>
);

function Carga({ id, mudanza, children }: Props) {
  const volver = useVolver(rutaCharla('arrendador', id));
  // Lo que haya al abrir: si después se vuelve a pedir, lo que la persona lleva escrito no cambia.
  const [inicial, setInicial] = useState<BorradorGuardado | null>(null);
  // Con eso basta: al crearlo no hace falta preguntar otra vez (ya diría que salió un contrato).
  const lleno = useContratoLleno(id, inicial === null);
  const { borrador } = useBorradorContrato();
  if (!inicial && borrador !== undefined && lleno.data) {
    const nuevo = borradorDeConversacion(lleno.data, { mudanza, hoy: hoyBogota() });
    setInicial(borrador && origenDe(borrador) === origenDe(nuevo) ? borrador : nuevo);
  }
  const yaSalio = contratoQueYaSalio(lleno.error);

  if (inicial) return <>{children(inicial)}</>;
  if (yaSalio) return <Redirect href={{ pathname: '/contrato/[id]', params: { id: yaSalio } }} />;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="Nuevo contrato" onVolver={volver} />}>
      {lleno.isPending || lleno.data ? <Esqueleto filas={3} /> : <NoSePuedeLlenar falla={lleno.error} reintentar={() => void lleno.refetch()} />}
    </Pantalla>
  );
}

export function NoSePuedeLlenar({ falla, reintentar }: { falla: unknown; reintentar: () => void }) {
  if (esCodigo(falla, 'NO_PUEDES_ESCRIBIR') || esCodigo(falla, 'NO_ENCONTRADO')) {
    return (
      <EstadoVacio
        dibujo="contrato"
        titulo="De esta conversación ya no sale un contrato"
        detalle="Puedes hacerlo desde el lugar, como cualquier otro."
      />
    );
  }
  return <ErrorConReintento que="lo que ya se sabe del contrato" error={falla} onReintentar={reintentar} />;
}
