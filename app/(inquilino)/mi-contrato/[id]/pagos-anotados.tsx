import { useLocalSearchParams } from 'expo-router';

import { PagosAnotados } from '@/componentes/v6/inquilino/PagosAnotados';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function VariosPagosAnotados() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="Pagos que te anotaron">
      {(arriendo) => <PagosAnotados arriendo={arriendo} />}
    </ConArriendo>
  );
}
