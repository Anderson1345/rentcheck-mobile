import { useLocalSearchParams } from 'expo-router';

import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { MesPropioPantalla } from '@/componentes/v6/propio/PagosPropios';

export default function MesPropioPantallaRuta() {
  const { mes } = useLocalSearchParams<{ mes?: string }>();
  return (
    <ConPropio titulo="Un mes">
      {({ arriendo }) => <MesPropioPantalla arriendo={arriendo} mes={mes ?? ''} />}
    </ConPropio>
  );
}
