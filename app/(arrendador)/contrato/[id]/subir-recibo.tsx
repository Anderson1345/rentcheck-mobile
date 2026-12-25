import { useLocalSearchParams } from 'expo-router';

import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { SubirReciboDelArriendo } from '@/componentes/v6/servicios/PantallasRecibo';

export default function SubirReciboArrendador() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="El recibo">
      {(arriendo) => <SubirReciboDelArriendo arriendo={arriendo} />}
    </ConArriendo>
  );
}
