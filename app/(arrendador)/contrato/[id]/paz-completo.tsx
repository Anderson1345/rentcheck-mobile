import { useLocalSearchParams } from 'expo-router';

import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { PazCompleto } from '@/componentes/v6/decidir/PazCompleto';

export default function PazYSalvoCompleto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo="Paz y salvo completo">
      {(contrato) => <PazCompleto contrato={contrato} />}
    </CargaContrato>
  );
}
