import { useLocalSearchParams } from 'expo-router';

import { VerCarta } from '@/componentes/v6/papeles/Cartas';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function VerCartaPantalla() {
  const { id, soporteId = '' } = useLocalSearchParams<{ id: string; soporteId?: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Un papel">
      {(arriendo) => <VerCarta arriendo={arriendo} soporteId={soporteId} />}
    </ConArriendo>
  );
}
