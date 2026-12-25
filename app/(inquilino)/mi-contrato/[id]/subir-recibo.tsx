import { useLocalSearchParams } from 'expo-router';

import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { SubirReciboDelArriendo } from '@/componentes/v6/servicios/PantallasRecibo';

export default function SubirReciboInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="El recibo">
      {(arriendo) => <SubirReciboDelArriendo arriendo={arriendo} />}
    </ConArriendo>
  );
}
