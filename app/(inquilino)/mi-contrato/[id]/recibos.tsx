import { type Href, Redirect, useLocalSearchParams } from 'expo-router';

import { IrAMisPagos } from '@/componentes/v6/inquilino/IrAMisPagos';

// Enlace viejo: con `pagoId` (el asistente) va directo a ese recibo; sin él, a «Mis pagos», donde cada mes tiene el
// suyo.
export default function MisRecibos() {
  const { id, pagoId } = useLocalSearchParams<{ id: string; pagoId?: string }>();
  if (pagoId) {
    return (
      <Redirect
        href={{ pathname: '/mi-contrato/[id]/recibo', params: { id, pagoId } } as unknown as Href}
      />
    );
  }
  return <IrAMisPagos contratoId={id} />;
}
