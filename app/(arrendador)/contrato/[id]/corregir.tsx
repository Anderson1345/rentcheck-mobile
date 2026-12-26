import { useLocalSearchParams } from 'expo-router';

import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { CorregirDatos } from '@/componentes/v6/contratos/CorregirDatos';

/** Corregir un dato de la persona o del arriendo, mientras ella no haya entrado con su código. */
export default function CorregirContrato() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo="Corregir un dato">
      {(contrato) => <CorregirDatos contrato={contrato} />}
    </CargaContrato>
  );
}
