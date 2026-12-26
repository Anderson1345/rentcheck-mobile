import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { PagosPropios } from '@/componentes/v6/propio/PagosPropios';

export default function PagosPropiosRuta() {
  return (
    <ConPropio titulo="Tus pagos">
      {({ arriendo }) => <PagosPropios arriendo={arriendo} />}
    </ConPropio>
  );
}
