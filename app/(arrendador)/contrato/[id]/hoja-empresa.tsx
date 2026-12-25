import { useLocalSearchParams } from 'expo-router';

import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { HojaEmpresa } from '@/componentes/v6/decidir/HojaEmpresa';

export default function HojaParaLaEmpresa() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <CargaContrato id={id} titulo="Hoja para la empresa">
      {(contrato) => <HojaEmpresa contrato={contrato} />}
    </CargaContrato>
  );
}
