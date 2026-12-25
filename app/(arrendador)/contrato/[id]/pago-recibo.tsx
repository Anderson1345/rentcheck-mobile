import { useLocalSearchParams } from 'expo-router';

import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { PagoDelRecibo } from '@/componentes/v6/servicios/PantallasRecibo';

export default function PagoReciboArrendador() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="El recibo">
      {(arriendo) => <PagoDelRecibo arriendo={arriendo} />}
    </ConArriendo>
  );
}
