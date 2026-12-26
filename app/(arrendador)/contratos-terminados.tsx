import { useRouter } from 'expo-router';
import { useState } from 'react';

import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { FilasDeContratos } from '@/componentes/v6/contratos/FilaContrato';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useContratos } from '@/consultas/contratos';
import { useInmuebles } from '@/consultas/inmuebles';
import { esCerrado } from '@/contratos/lectura';

/** Los contratos que ya terminaron, o que se cancelaron antes de empezar. */
export default function ContratosTerminados() {
  const router = useRouter();
  const volver = useVolver('/contratos-arrendador');
  const contratos = useContratos();
  const inmuebles = useInmuebles();
  const [refrescando, setRefrescando] = useState(false);
  const terminados = contratos.data?.filter(esCerrado);

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([contratos.refetch(), inmuebles.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo="Terminados"
          bajada="Sus papeles se guardan siempre"
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos={terminados !== undefined} />
      {terminados === undefined ? (
        contratos.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="los contratos terminados"
            error={contratos.error}
            onReintentar={() => void contratos.refetch()}
          />
        )
      ) : terminados.length === 0 ? (
        <EstadoVacio
          dibujo="carpeta"
          titulo="No hay contratos terminados"
          detalle="Cuando uno termine, lo encuentras aquí."
        />
      ) : (
        <FilasDeContratos
          contratos={terminados}
          casas={inmuebles.data ?? []}
          renovar={async (unidadId) =>
            (await inmuebles.refetch()).data
              ?.flatMap((i) => i.unidades ?? [])
              .find((u) => u.id === unidadId)?.foto_principal_url ?? null
          }
          onElegir={(id) => router.push({ pathname: '/contrato/[id]', params: { id } })}
        />
      )}
    </Pantalla>
  );
}
