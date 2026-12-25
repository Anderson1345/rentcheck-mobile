import { useLocalSearchParams } from 'expo-router';

import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { Decidir } from '@/componentes/v6/decidir/Decidir';

export default function DecidirContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo="¿Sigue o no?">
      {(contrato) => <Decidir contrato={contrato} />}
    </CargaContrato>
  );
}
