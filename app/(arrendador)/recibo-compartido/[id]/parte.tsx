import { ConRecibo } from '@/componentes/v6/reparto/ConRecibo';
import { ParteDeAlguien } from '@/componentes/v6/reparto/ParteDeAlguien';

export default function ParteDelRecibo() {
  return (
    <ConRecibo>
      {(recibo, volver) => <ParteDeAlguien recibo={recibo} onVolver={volver} />}
    </ConRecibo>
  );
}
