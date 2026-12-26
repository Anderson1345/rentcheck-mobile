import { useLocalSearchParams } from 'expo-router';

import type { TipoSoporte } from '@/api/papeles';
import { GuardarCarta } from '@/componentes/v6/papeles/Cartas';
import { ConArriendo } from '@/componentes/v6/servicios/ConArriendo';

export default function GuardarCartaPantalla() {
  const { id, tipo } = useLocalSearchParams<{ id: string; tipo?: TipoSoporte }>();
  return (
    <ConArriendo rol="arrendador" contratoId={id} titulo="Guardar un papel">
      {(arriendo) => <GuardarCarta arriendo={arriendo} tipo={tipo} />}
    </ConArriendo>
  );
}
