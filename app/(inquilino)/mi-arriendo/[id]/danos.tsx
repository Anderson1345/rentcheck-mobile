import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { DanosPropios } from '@/componentes/v6/propio/DanosPropios';

export default function DanosPropiosRuta() {
  return (
    <ConPropio titulo="Arreglos">
      {({ arriendo }) => <DanosPropios arriendo={arriendo} />}
    </ConPropio>
  );
}
