import { useLocalSearchParams } from 'expo-router';

import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { UnDano } from '@/componentes/v6/propio/DanosPropios';

export default function UnDanoRuta() {
  const { danoId } = useLocalSearchParams<{ danoId?: string }>();
  return (
    <ConPropio titulo="Un arreglo">
      {({ arriendo }) => <UnDano arriendo={arriendo} danoId={danoId} />}
    </ConPropio>
  );
}
