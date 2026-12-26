import { useLocalSearchParams } from 'expo-router';

import { PedirAnulacion } from '@/componentes/v6/papeles/AnularPaz';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function PedirAnulacionPantalla() {
  const { id, documentoId = '' } = useLocalSearchParams<{ id: string; documentoId?: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Anular el paz y salvo">
      {(arriendo) => <PedirAnulacion arriendo={arriendo} documentoId={documentoId} />}
    </ConArriendo>
  );
}
