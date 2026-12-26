import { ConPropio } from '@/componentes/v6/propio/ConPropio';
import { QuienArrienda } from '@/componentes/v6/propio/QuienArrienda';

export default function QuienArriendaRuta() {
  return (
    <ConPropio titulo="¿Es quien te arrienda?">
      {({ arriendo }) => <QuienArrienda arriendo={arriendo} />}
    </ConPropio>
  );
}
