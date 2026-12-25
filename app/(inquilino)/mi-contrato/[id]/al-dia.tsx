import { useLocalSearchParams } from 'expo-router';

import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { TodoAlDia } from '@/componentes/v6/servicios/TodoAlDia';

export default function AlDiaInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="Todo al día">
      {(arriendo) => <TodoAlDia arriendo={arriendo} />}
    </ConArriendo>
  );
}
