import { useLocalSearchParams } from 'expo-router';

import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { TodoAlDia } from '@/componentes/v6/servicios/TodoAlDia';

export default function AlDiaArrendador() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Todo al día">
      {(arriendo) => <TodoAlDia arriendo={arriendo} />}
    </ConArriendo>
  );
}
