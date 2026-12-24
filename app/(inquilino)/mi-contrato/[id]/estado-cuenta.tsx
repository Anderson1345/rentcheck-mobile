import { useLocalSearchParams } from 'expo-router';

import { IrAMisPagos } from '@/componentes/v6/inquilino/IrAMisPagos';

// Enlace viejo: el estado de cuenta es la pestaña «Mis pagos» de ese contrato.
export default function EstadoCuentaInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <IrAMisPagos contratoId={id} />;
}
