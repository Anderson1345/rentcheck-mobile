import { useLocalSearchParams } from 'expo-router';

import { obtenerPazYSalvoInquilino } from '@/api/recibos';
import { ContratoNoEncontrado } from '@/componentes/inquilino/PortalInquilino';
import { ListaPazYSalvo } from '@/componentes/recibos/PazYSalvo';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraMomento } from '@/componentes/v6/Cabeceras';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Apoyo } from '@/componentes/v6/Textos';
import { useNombreDeQuienArrienda } from '@/componentes/v6/arreglos/CargaArreglo';
import { AnulacionDeQuienVive } from '@/componentes/v6/papeles/AnularPaz';
import { useRefrescarSiNoEncontrado } from '@/consultas/inquilino';
import { usePazYSalvoInquilino } from '@/consultas/recibos';

// El paz y salvo del lado del inquilino (N1-A; v6): solo lectura, lo crea el arrendador (regla 37).
export default function PazYSalvoDelInquilino() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const volver = useVolver('/mi-panel');
  const consulta = usePazYSalvoInquilino(id);
  const otra = useNombreDeQuienArrienda(id);
  const noEncontrado = useRefrescarSiNoEncontrado(consulta.error);
  return (
    <Pantalla
      cabecera={
        <CabeceraMomento
          tema="menta"
          titulo="Paz y salvo"
          bajada="Dice que estás al día con el arriendo"
          dibujo="medalla"
          onVolver={volver}
        />
      }
    >
      {noEncontrado ? (
        <ContratoNoEncontrado />
      ) : (
        <>
          <ListaPazYSalvo
            consulta={consulta}
            obtener={(documentoId) => obtenerPazYSalvoInquilino(id, documentoId)}
            bajoCada={(documento) => (
              <AnulacionDeQuienVive contratoId={id} otra={otra} documento={documento} />
            )}
            textoVacio="Tu arrendador puede crearte uno cuando estés al día."
          />
          <Apoyo>No cubre servicios públicos, administración, daños ni depósito.</Apoyo>
        </>
      )}
    </Pantalla>
  );
}
