import { useLocalSearchParams } from 'expo-router';

import { HistoriaDelArriendo } from '@/componentes/v6/historia/HistoriaDelArriendo';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function HistoriaArrendador() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Historia">
      {(arriendo) => <HistoriaDelArriendo arriendo={arriendo} />}
    </ConArriendo>
  );
}
