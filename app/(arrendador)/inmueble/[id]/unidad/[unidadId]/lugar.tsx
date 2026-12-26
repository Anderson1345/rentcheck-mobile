import { useLocalSearchParams, useRouter } from 'expo-router';

import type { Inmueble, UnidadInmueble } from '@/api/inmuebles';
import { ConInmueble } from '@/componentes/inmuebles/ConInmueble';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { DelInmueble, rutaUnidad, usePuertasDelLugar } from '@/componentes/v6/inmuebles/puertas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Puertas } from '@/componentes/v6/Puertas';
import { rutaArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { useContratos } from '@/consultas/contratos';
import { esActivo } from '@/contratos/lectura';

/** El lugar: lo que no depende de quién viva ahí, y la historia del arriendo de hoy. */
export default function ElLugar() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  return (
    <ConInmueble
      id={id}
      titulo="El lugar"
      faltaAlgo={(inmueble) => !inmueble.unidades.some((u) => u.id === unidadId)}
      mensajeNoEncontrado="Esta unidad no existe o no tienes acceso a ella."
    >
      {(inmueble) => (
        <Lugar inmueble={inmueble} unidad={inmueble.unidades.find((u) => u.id === unidadId)!} />
      )}
    </ConInmueble>
  );
}

function Lugar({ inmueble, unidad }: { inmueble: Inmueble; unidad: UnidadInmueble }) {
  const router = useRouter();
  const volver = useVolver(rutaUnidad(inmueble.id, unidad.id));
  const suyos = useContratos().data?.filter((c) => c.unidad_id === unidad.id) ?? [];
  const contrato = suyos.find(esActivo) ?? suyos.find((c) => c.estado === 'PROGRAMADO');
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="El lugar"
          bajada={`${unidad.nombre}, ${inmueble.direccion}`}
          onVolver={volver}
        />
      }
    >
      <Puertas
        puertas={[
          ...usePuertasDelLugar(inmueble.id, unidad),
          {
            clave: 'servicios',
            titulo: 'Servicios',
            dibujo: 'grifo',
            onPress: () => router.push(rutaUnidad(inmueble.id, unidad.id, 'servicios')),
          },
          contrato && {
            clave: 'historia',
            titulo: 'Historia',
            dibujo: 'cuaderno',
            onPress: () =>
              router.push(rutaArriendo({ rol: 'arrendador', contratoId: contrato.id }, 'historia')),
          },
        ]}
      />
      {inmueble.unidades.length === 1 ? <DelInmueble inmuebleId={inmueble.id} /> : null}
    </Pantalla>
  );
}
