import { ConRecibo } from '@/componentes/v6/reparto/ConRecibo';
import { Repartir } from '@/componentes/v6/reparto/Repartir';

export default function RepartirElRecibo() {
  return (
    <ConRecibo>
      {(recibo, volver) => <Repartir recibo={recibo} onVolver={volver} />}
    </ConRecibo>
  );
}
