import { ConRecibo } from '@/componentes/v6/reparto/ConRecibo';
import { AnularRecibo } from '@/componentes/v6/servicios/PagoDeRecibo';
import { Apoyo } from '@/componentes/v6/Textos';

export default function AnularReciboCompartido() {
  return (
    <ConRecibo>
      {({ factura, reparto }, volver) => (
        <AnularRecibo
          factura={factura}
          rol="arrendador"
          contratoId=""
          otra={null}
          onVolver={volver}
          avisos={
            reparto ? (
              <Apoyo>
                Les avisamos a quienes tenían una parte. Lo que ya te dieron lo arreglan entre ustedes.
              </Apoyo>
            ) : undefined
          }
        />
      )}
    </ConRecibo>
  );
}
