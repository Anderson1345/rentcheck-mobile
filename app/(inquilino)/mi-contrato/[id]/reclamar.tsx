import { useLocalSearchParams } from 'expo-router';

import { ReclamarMiParte } from '@/componentes/v6/reparto/MisPartes';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function ReclamarParte() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="¿Qué no te cuadra?">
      {(arriendo) => <ReclamarMiParte arriendo={arriendo} />}
    </ConArriendo>
  );
}
