import { useLocalSearchParams } from 'expo-router';

import { VerAcuerdo } from '@/componentes/v6/acuerdos/VerAcuerdo';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function AcuerdoDePago() {
  const { id, acuerdoId } = useLocalSearchParams<{ id: string; acuerdoId?: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Acuerdo de pago">
      {(arriendo) => <VerAcuerdo arriendo={arriendo} acuerdoId={acuerdoId} />}
    </ConArriendo>
  );
}
