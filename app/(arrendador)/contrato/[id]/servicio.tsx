import { useLocalSearchParams } from 'expo-router';

import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { DetalleServicio } from '@/componentes/v6/servicios/DetalleServicio';

export default function ServicioArrendador() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="El servicio">
      {(arriendo) => <DetalleServicio arriendo={arriendo} />}
    </ConArriendo>
  );
}
