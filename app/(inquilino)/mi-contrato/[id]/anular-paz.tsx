import { useLocalSearchParams } from 'expo-router';

import { ResponderAnulacion } from '@/componentes/v6/papeles/AnularPaz';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function ResponderAnulacionPantalla() {
  const { id, documentoId = '' } = useLocalSearchParams<{ id: string; documentoId?: string }>();
  return (
    <ConArriendo rol="inquilino" contratoId={id} titulo="Anular el paz y salvo">
      {(arriendo) => <ResponderAnulacion arriendo={arriendo} documentoId={documentoId} />}
    </ConArriendo>
  );
}
