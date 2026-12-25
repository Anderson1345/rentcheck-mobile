import { useLocalSearchParams } from 'expo-router';

import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { AnulacionDelRecibo } from '@/componentes/v6/servicios/PantallasRecibo';

export default function AnularReciboInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="El recibo">
      {(arriendo) => <AnulacionDelRecibo arriendo={arriendo} />}
    </ConArriendo>
  );
}
