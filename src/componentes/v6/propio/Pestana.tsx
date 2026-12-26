// Sin contrato, las pestañas de siempre muestran «Mi arriendo». Con contrato, el contrato manda y esto queda en Cuenta.
import type { ReactNode } from 'react';

import type { MiArriendo } from '../../../api/miArriendo';
import { useContratoSeleccionado } from '../../../inquilino/ContratoSeleccionado';
import { useArriendoPropio } from '../../../miArriendo/elegido';
import { CargaPropio } from './ConPropio';

/** `sin`: lo que se ve si no lleva ninguno, o mientras no se sabe. */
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
  const { arriendo, varios } = useArriendoPropio(sinContratos);
  if (!sinContratos || !arriendo) return sin;
  return (
    <CargaPropio key={arriendo.id} id={arriendo.id} titulo={arriendo.lugar} marco={marco}>
      {({ arriendo: completo }) => children(completo, varios)}
    </CargaPropio>
  );
}
