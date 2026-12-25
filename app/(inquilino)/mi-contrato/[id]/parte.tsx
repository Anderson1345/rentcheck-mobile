import { useLocalSearchParams } from 'expo-router';

import { MiParteDelRecibo } from '@/componentes/v6/reparto/MisPartes';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function ParteDelInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="Tu parte">
      {(arriendo) => <MiParteDelRecibo arriendo={arriendo} />}
    </ConArriendo>
  );
}
