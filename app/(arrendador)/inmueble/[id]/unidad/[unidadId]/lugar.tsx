import { useLocalSearchParams, useRouter } from 'expo-router';

import { respuestasDeFicha } from '@/anuncio/faltan';
import type { Inmueble, UnidadInmueble } from '@/api/inmuebles';
import { ConInmueble } from '@/componentes/inmuebles/ConInmueble';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { DelInmueble, rutaUnidad, usePuertasDelLugar } from '@/componentes/v6/inmuebles/puertas';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { Puertas } from '@/componentes/v6/Puertas';
import { rutaArriendo } from '@/componentes/v6/servicios/ConArriendo';
import { useAnuncioDeUnidad } from '@/consultas/anuncios';
import { useEstadoPortal } from '@/consultas/capacidades';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { esActivo } from '@/contratos/lectura';
import { rutaMiAnuncio, rutaPublicar } from '@/portal/rutas';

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
  const contratos = useContratos();
  const suyos = contratos.data?.filter((c) => c.unidad_id === unidad.id) ?? [];
  const contrato = suyos.find(esActivo) ?? suyos.find((c) => c.estado === 'PROGRAMADO');
  // Con alguien viviendo ahí se puede publicar cuando ya se sabe que se va: lo dice el servidor.
  const estado = useEstadoPortal();
  const portal = estado === 'activo';
  const delAnuncio = useAnuncioDeUnidad(inmueble.id, unidad.id, portal && contrato !== undefined);
  useRefrescarAlEnfocar(delAnuncio);
  const publicar = delAnuncio.data;
  const anuncio = publicar?.anuncio;
  // Lo que falta viene con el anuncio; la ficha se pide solo si no se pudo saber por ahí.
  const esperando = estado === 'cargando' || (portal && (contratos.isPending || (contrato !== undefined && delAnuncio.isPending)));
  const respuestas = portal && publicar?.faltan ? respuestasDeFicha(publicar.faltan) : esperando ? null : undefined;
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
          ...usePuertasDelLugar(inmueble.id, unidad, respuestas),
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
      {portal && contrato && anuncio ? (
        <Enlace
          testID="anuncio-del-lugar"
          titulo="Ver mi anuncio"
          onPress={() => router.push(rutaMiAnuncio(anuncio.id))}
        />
      ) : portal && contrato && publicar?.ocupada === false ? (
        <Enlace
          testID="anuncio-del-lugar"
          titulo="Publicar anuncio"
          onPress={() => router.push(rutaPublicar(inmueble.id, unidad.id, 'faltan'))}
        />
      ) : null}
      {inmueble.unidades.length === 1 ? <DelInmueble inmuebleId={inmueble.id} /> : null}
    </Pantalla>
  );
}
