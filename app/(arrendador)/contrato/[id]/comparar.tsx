import { useLocalSearchParams } from 'expo-router';

import { Comparar } from '@/componentes/v6/entrega/Comparar';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function CompararEntrega() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Así se entregó y así quedó">
      {(arriendo) => <Comparar arriendo={arriendo} />}
    </ConArriendo>
  );
}
