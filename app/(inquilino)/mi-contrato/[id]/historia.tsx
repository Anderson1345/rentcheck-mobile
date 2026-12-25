import { useLocalSearchParams } from 'expo-router';

import { HistoriaDelArriendo } from '@/componentes/v6/historia/HistoriaDelArriendo';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function HistoriaInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="Historia">
      {(arriendo) => <HistoriaDelArriendo arriendo={arriendo} />}
    </ConArriendo>
  );
}
