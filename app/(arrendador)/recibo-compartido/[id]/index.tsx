import { ComoVa } from '@/componentes/v6/reparto/ComoVa';
import { ConRecibo } from '@/componentes/v6/reparto/ConRecibo';

export default function ReciboQueSeReparte() {
  return (
    <ConRecibo propia>
      {(recibo, volver) => <ComoVa recibo={recibo} onVolver={volver} />}
    </ConRecibo>
  );
}
