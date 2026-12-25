import { useLocalSearchParams } from 'expo-router';

import { MisPartes } from '@/componentes/v6/reparto/MisPartes';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function PartesDelInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="Los recibos que se reparten">
      {(arriendo) => <MisPartes arriendo={arriendo} />}
    </ConArriendo>
  );
}
