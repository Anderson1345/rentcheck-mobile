import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { InicioPropio } from '@/componentes/v6/propio/InicioPropio';

export default function InicioPropioRuta() {
  return (
    <ConPropio titulo="Mi arriendo">
      {({ arriendo }) => <InicioPropio arriendo={arriendo} />}
    </ConPropio>
  );
}
