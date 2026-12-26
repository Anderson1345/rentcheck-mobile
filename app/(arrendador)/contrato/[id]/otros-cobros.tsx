import { useLocalSearchParams } from 'expo-router';

import { OtrosCobros } from '@/componentes/v6/acuerdos/OtrosCobros';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function OtrosCobrosYAcuerdos() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Otros cobros y acuerdos">
      {(arriendo) => <OtrosCobros arriendo={arriendo} />}
    </ConArriendo>
  );
}
