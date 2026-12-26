// Los enlaces viejos (estado de cuenta, mis recibos) llegan a «Mis pagos» del contrato que traen. Si ese contrato no
// es de la persona se dice: nunca se muestran los pagos de otro.
import { Redirect } from 'expo-router';
import { useEffect } from 'react';

import { useContratoSeleccionado } from '../../../inquilino/ContratoSeleccionado';
import { ContratoNoEncontrado } from '../../inquilino/PortalInquilino';
import { Esqueleto } from '../Esqueleto';
import { ErrorConReintento } from '../ErrorConReintento';
import { useVolver } from '../../navegacion/useVolver';
import { CabeceraTitulo } from '../Cabeceras';
import { Pantalla } from '../Pantalla';

export function IrAMisPagos({ contratoId }: { contratoId: string }) {
  const { lista, contratoId: elegido, seleccionar } = useContratoSeleccionado();
  const volver = useVolver('/mi-panel');
  const esSuyo = lista.data?.some((c) => c.id === contratoId) ?? false;

  useEffect(() => {
    if (esSuyo) seleccionar(contratoId);
  }, [esSuyo, contratoId, seleccionar]);

  // Se espera a que quede elegido: así «Mis pagos» nunca abre con otro contrato.
  if (esSuyo && elegido === contratoId) return <Redirect href="/pagos" />;
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo="Mis pagos" onVolver={volver} />}>
      {lista.data !== undefined && !esSuyo ? (
        <ContratoNoEncontrado />
      ) : lista.data === undefined && !lista.isPending ? (
        <ErrorConReintento que="tus contratos" error={lista.error} onReintentar={() => void lista.refetch()} />
      ) : (
        <Esqueleto filas={4} />
      )}
    </Pantalla>
  );
}
