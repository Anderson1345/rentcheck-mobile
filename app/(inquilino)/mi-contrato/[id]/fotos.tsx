import { useLocalSearchParams } from 'expo-router';

import { CargaContrato } from '@/componentes/contratos/AccionesContrato';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { FotosPorZona, textoFotos } from '@/componentes/v6/contratos/FotosPorZona';
import { AvisoV6 } from '@/componentes/v6/Listas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Cuerpo } from '@/componentes/v6/Textos';
import { useDetalleInquilino } from '@/consultas/inquilino';

// Cómo se recibió el lugar (v6, pantalla 79): las fotos de entrega, zona por zona. Solo se miran.
export default function FotosDeEntrega() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/mi-panel');
  const { refetch } = useDetalleInquilino(id);
  return (
    <CargaContrato
      id={id}
      titulo="Así recibiste el lugar"
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado />}
    >
      {({ fotos_entrega: fotos }) => (
        <Pantalla
          cabecera={
            <CabeceraTitulo
              titulo="Así recibiste el lugar"
              bajada={fotos.length > 0 ? textoFotos(fotos.length) : undefined}
              onVolver={volver}
            />
          }
        >
          {fotos.length === 0 ? <Cuerpo>Aún no hay fotos.</Cuerpo> : null}
          <FotosPorZona
            fotos={fotos}
            onRenovar={() => void refetch({ cancelRefetch: false })}
          />
          <AvisoV6
            dibujo="escudo"
            titulo="Las dos partes las ven"
            texto="Sirven si al final hay un desacuerdo."
          />
        </Pantalla>
      )}
    </CargaContrato>
  );
}
