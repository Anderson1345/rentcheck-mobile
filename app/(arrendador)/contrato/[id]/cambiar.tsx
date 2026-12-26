import { useLocalSearchParams } from 'expo-router';

import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { CambiarOTerminar } from '@/componentes/v6/contratos/CambiarOTerminar';

/** Cambiar o terminar: cuánto falta y lo que el servidor permite hoy. */
export default function CambiarContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo="Cambiar o terminar">
      {(contrato) => <CambiarOTerminar contrato={contrato} />}
    </CargaContrato>
  );
}
