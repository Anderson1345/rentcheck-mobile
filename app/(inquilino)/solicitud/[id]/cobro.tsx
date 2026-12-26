import { useLocalSearchParams } from 'expo-router';

import { ConArregloInquilino } from '@/componentes/v6/arreglos/CargaArreglo';
import { CobroDeArreglo } from '@/componentes/v6/arreglos/CobroDeArreglo';

// Quién paga este arreglo: responder lo que propusieron, o ver cómo quedó.
export default function QuienPagaElArreglo() {
  const { cobroId } = useLocalSearchParams<{ cobroId?: string }>();
  return (
    <ConArregloInquilino titulo="Quién paga el arreglo">
      {(cargado) => <CobroDeArreglo {...cargado} rol="inquilino" cobroId={cobroId} />}
    </ConArregloInquilino>
  );
}
