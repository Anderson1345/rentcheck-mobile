import { useLocalSearchParams } from 'expo-router';

import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { AnotarPagoPropio } from '@/componentes/v6/propio/PagosPropios';

export default function AnotarPagoPropioRuta() {
  const { mes } = useLocalSearchParams<{ mes?: string }>();
  return (
    <ConPropio titulo="Anota tu pago">
      {({ arriendo }) => <AnotarPagoPropio arriendo={arriendo} mes={mes} />}
    </ConPropio>
  );
}
