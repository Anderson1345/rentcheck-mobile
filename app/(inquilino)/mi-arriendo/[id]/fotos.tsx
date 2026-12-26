import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { FotosPropias } from '@/componentes/v6/propio/FotosPropias';

export default function FotosPropiasRuta() {
  return (
    <ConPropio titulo="Cómo recibiste el lugar">
      {({ arriendo }) => <FotosPropias arriendo={arriendo} />}
    </ConPropio>
  );
}
