import { useLocalSearchParams } from 'expo-router';

import { Expediente } from '@/componentes/v6/papeles/Expediente';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function ExpedientePantalla() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Todo en un PDF">
      {(arriendo) => <Expediente arriendo={arriendo} />}
    </ConArriendo>
  );
}
