import { useLocalSearchParams } from 'expo-router';

import { Cartas } from '@/componentes/v6/papeles/Cartas';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function CartasPantalla() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Cartas guardadas">
      {(arriendo) => <Cartas arriendo={arriendo} />}
    </ConArriendo>
  );
}
