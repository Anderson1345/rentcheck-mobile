import { useLocalSearchParams } from 'expo-router';

import { ProponerAcuerdo } from '@/componentes/v6/acuerdos/ProponerAcuerdo';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function ProponerUnAcuerdo() {
  const { id, desde } = useLocalSearchParams<{ id: string; desde?: string }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Pagar en cuotas">
      {(arriendo) => <ProponerAcuerdo arriendo={arriendo} desde={desde} />}
    </ConArriendo>
  );
}
