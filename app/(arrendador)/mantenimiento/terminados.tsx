import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { FilaDeArreglo } from '@/componentes/v6/arreglos/FilaDeArreglo';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { PorTandas } from '@/componentes/v6/PorTandas';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useSolicitudes } from '@/consultas/mantenimiento';
import { filtrarPorEstado, filtrosAParametros, SIN_FILTROS } from '@/mantenimiento/reglas';

/** Los arreglos que ya quedaron (v6, pantalla 34). El servidor no dice cuándo se terminó: se dice cuándo se reportó. */
export default function ArreglosTerminados() {
  const router = useRouter();
  const { unidadId } = useLocalSearchParams<{ unidadId?: string }>();
  const unidad = typeof unidadId === 'string' && unidadId !== '' ? unidadId : null;
  const consulta = useSolicitudes(filtrosAParametros({ ...SIN_FILTROS, unidadId: unidad }));
  useRefrescarAlEnfocar(consulta);
  const [refrescando, setRefrescando] = useState(false);
  const volver = useVolver('/mantenimiento');
  const terminados = consulta.data ? filtrarPorEstado(consulta.data, 'RESUELTO') : undefined;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await consulta.refetch();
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
          titulo="Arreglos terminados"
          bajada={
            terminados?.length
              ? unidad
                ? `${terminados.length} de ${terminados[0].unidad.nombre}`
                : `${terminados.length} en total`
              : undefined
          }
          onVolver={volver}
        />
      }
    >
      {terminados === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento que="los arreglos terminados" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : terminados.length === 0 ? (
        <EstadoVacio
          dibujo="herramientas"
          titulo="Todavía no hay arreglos terminados"
          detalle="Cuando marques uno como arreglado, queda aquí."
        />
      ) : (
        <View>
          <PorTandas filas={terminados}>
            {(aLaVista) =>
              aLaVista.map((s) => (
                <FilaDeArreglo
                  key={s.id}
                  arreglo={s}
                  renovar={() => void consulta.refetch({ cancelRefetch: false })}
                  onPress={() =>
                    router.push({ pathname: '/mantenimiento/[id]', params: { id: s.id } })
                  }
                />
              ))
            }
          </PorTandas>
        </View>
      )}
    </Pantalla>
  );
}
