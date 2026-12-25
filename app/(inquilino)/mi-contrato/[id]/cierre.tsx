import { useLocalSearchParams } from 'expo-router';

import { CierreDelMes } from '@/componentes/v6/historia/CierreDelMes';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function CierreInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="Cierre del mes">
      {(arriendo) => <CierreDelMes arriendo={arriendo} />}
    </ConArriendo>
  );
}
