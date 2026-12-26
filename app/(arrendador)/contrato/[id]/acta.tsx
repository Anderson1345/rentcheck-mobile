import { useLocalSearchParams } from 'expo-router';

import { VerActa } from '@/componentes/v6/entrega/VerActa';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function ActaDeEntrega() {
  const { id, actaId = '', cambio } = useLocalSearchParams<{
    id: string;
    actaId?: string;
    cambio?: string;
  }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Entrega">
      {(arriendo) => (
        <VerActa key={actaId} arriendo={arriendo} actaId={actaId} cambio={cambio === '1'} />
      )}
    </ConArriendo>
  );
}
