import { useLocalSearchParams } from 'expo-router';

import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { AnulacionDelRecibo } from '@/componentes/v6/servicios/PantallasRecibo';

export default function AnularReciboArrendador() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="El recibo">
      {(arriendo) => <AnulacionDelRecibo arriendo={arriendo} />}
    </ConArriendo>
  );
}
