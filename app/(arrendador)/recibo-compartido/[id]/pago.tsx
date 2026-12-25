import { ConRecibo } from '@/componentes/v6/reparto/ConRecibo';
import { PagarRecibo } from '@/componentes/v6/servicios/PagoDeRecibo';

export default function PagoDelReciboCompartido() {
  return (
    <ConRecibo>
      {({ factura }, volver) => (
        <PagarRecibo
          factura={factura}
          rol="arrendador"
          contratoId=""
          otra={null}
          volverA="Volver al recibo"
          onVolver={volver}
        />
      )}
    </ConRecibo>
  );
}
