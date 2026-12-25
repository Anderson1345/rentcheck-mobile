import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisosAlCelular } from '@/componentes/v6/cuenta/AvisosAlCelular';

export default function AvisosInquilino() {
  const volver = useVolver('/mas');
  return <AvisosAlCelular rol="inquilino" onVolver={volver} />;
}
