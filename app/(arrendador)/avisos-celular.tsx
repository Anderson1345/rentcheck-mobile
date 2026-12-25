import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisosAlCelular } from '@/componentes/v6/cuenta/AvisosAlCelular';

export default function AvisosArrendador() {
  const volver = useVolver('/mas-arrendador');
  return <AvisosAlCelular rol="arrendador" onVolver={volver} />;
}
