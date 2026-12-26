// Sin contrato, las pestañas de siempre muestran «Mi arriendo». Con contrato, el contrato manda y esto queda en Cuenta.
import type { ReactNode } from 'react';

import type { MiArriendo } from '../../../api/miArriendo';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { esNoEncontrado } from '../../../consultas/inquilino';
import { useContratoSeleccionado } from '../../../inquilino/ContratoSeleccionado';
import { useArriendoPropio } from '../../../miArriendo/elegido';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { CargaPropio } from './ConPropio';

/** `sin`: lo que se ve si no lleva ninguno. Mientras no se sabe, se dice que está cargando: no que no tiene nada. */
export function PestanaPropia({
  marco,
  sin,
  children,
}: {
  marco: (contenido: ReactNode) => ReactNode;
  sin: ReactNode;
  children: (arriendo: MiArriendo, varios: boolean) => ReactNode;
}) {
  const { lista } = useContratoSeleccionado();
  const sinContratos = lista.data !== undefined && lista.data.length === 0;
  const { consulta, arriendo, varios } = useArriendoPropio(sinContratos);
  useRefrescarAlEnfocar(consulta);
  if (!sinContratos) return sin;
  if (consulta.data === undefined) {
    if (consulta.isPending) return marco(<Esqueleto filas={3} />);
    // Un servidor de antes no conoce la ruta.
    if (esNoEncontrado(consulta.error)) return sin;
    return marco(
      <ErrorConReintento
        que="lo que llevas"
        error={consulta.error}
        onReintentar={() => void consulta.refetch()}
      />,
    );
  }
  if (!arriendo) return sin;
  return (
    <CargaPropio key={arriendo.id} id={arriendo.id} titulo={arriendo.lugar} marco={marco}>
      {({ arriendo: completo }) => children(completo, varios)}
    </CargaPropio>
  );
}
