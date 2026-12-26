import { type Href, useLocalSearchParams, useRouter } from 'expo-router';

import type { ServiciosDeUnidad } from '@/api/servicios';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Puertas } from '@/componentes/v6/Puertas';
import { Apoyo } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmueble } from '@/consultas/inmuebles';
import { useServicios } from '@/consultas/servicios';
import { mesYAnio } from '@/panel/presentacion';
import { textoModo, textoServicio } from '@/servicios/textos';

/** Lo que rige y, si ya está dicho, lo que viene. */
function detalleDe({ actual, proximos }: ServiciosDeUnidad['servicios'][number]): string {
  const viene = proximos.at(0);
  return [
    actual ? textoModo(actual.modo) : 'Falta decirlo',
    viene ? `Desde ${mesYAnio(viene.desde).toLowerCase()}: ${textoModo(viene.modo).toLowerCase()}` : null,
  ]
    .filter(Boolean)
    .join('\n');
}

/** ¿Quién paga cada cosa? (v6, pantalla 157): se dice una vez y vale todos los meses. */
export default function ServiciosDeLaUnidad() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const router = useRouter();
  const volver = useVolver({
    pathname: '/inmueble/[id]/unidad/[unidadId]',
    params: { id, unidadId },
  } as unknown as Href);
  const consulta = useServicios(id, unidadId);
  useRefrescarAlEnfocar(consulta);
  const servicios = consulta.data?.servicios;
  const unidad = useInmueble(id).data?.unidades.find((u) => u.id === unidadId)?.nombre;
  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="¿Quién paga cada cosa?"
          bajada={[unidad, 'Vale para todos los meses'].filter(Boolean).join('. ')}
          onVolver={volver}
        />
      }
    >
      <AvisoSinConexion hayDatos={servicios !== undefined} />
      {servicios === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={5} />
        ) : (
          <ErrorConReintento que="quién paga cada cosa" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <>
          <Puertas
            porFila={3}
            alInicio
            puertas={servicios.map((s) => ({
              clave: `servicio-${s.servicio}`,
              dibujo: textoServicio(s.servicio).dibujo,
              titulo: textoServicio(s.servicio).nombre,
              dato: detalleDe(s),
              tono: s.actual ? 'apoyo' : 'azul',
              onPress: () =>
                router.push({
                  pathname: '/inmueble/[id]/unidad/[unidadId]/quien-paga',
                  params: { id, unidadId, servicio: s.servicio },
                } as unknown as Href),
            }))}
          />
          <Apoyo>
            Déjalo escrito también en el contrato. Así puedes pedir el recibo pagado cada mes.
          </Apoyo>
        </>
      )}
    </Pantalla>
  );
}
