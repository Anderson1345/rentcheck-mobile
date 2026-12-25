import { ConRecibo } from '@/componentes/v6/reparto/ConRecibo';
import { ResponderReclamo } from '@/componentes/v6/reparto/ResponderReclamo';

export default function ReclamoDelRecibo() {
  return (
    <ConRecibo>
      {(recibo, volver) => <ResponderReclamo recibo={recibo} onVolver={volver} />}
    </ConRecibo>
  );
}
