import { useLocalSearchParams, useRouter } from 'expo-router';

import { ErrorApi, esFallaDeConexion } from '@/api/cliente';
import { mensajeDeError } from '@/api/errores';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { CabeceraUnidad, type PropsUnidad } from '@/componentes/v6/inmuebles/CabeceraUnidad';
import { UnidadLibre, UnidadPorEmpezar } from '@/componentes/v6/inmuebles/UnidadLibre';
import { UnidadOcupada } from '@/componentes/v6/inmuebles/UnidadOcupada';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmueble } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import { esActivo, esCerrado } from '@/contratos/lectura';
import { fotoRenovada } from '@/inmuebles/fotoRenovada';
import { porNombre, unidadesConEstado } from '@/inmuebles/presentacion';

/** Una unidad: con contrato, con uno por empezar o libre. Cada cara pone su propia pantalla. */
export default function DetalleUnidad() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const router = useRouter();
  const consulta = useInmueble(id);
  const contratos = useContratos();
  const panel = usePanelArrendador();
  useRefrescarAlEnfocar(consulta);
  useRefrescarAlEnfocar(contratos);
  useRefrescarAlEnfocar(panel);

  const inmueble = consulta.data;
  const unidad = inmueble?.unidades.find((u) => u.id === unidadId);
  function volver() {
    if (router.canGoBack()) router.back();
    // Con una sola unidad la lista abre directo aquí: volver al inmueble sobraría.
    else if (inmueble?.unidades.length === 1) router.replace('/inmuebles');
    else router.replace({ pathname: '/inmueble/[id]', params: { id } });
  }

  if (!inmueble || !unidad) {
    const inexistente =
      inmueble !== undefined ||
      (consulta.error instanceof ErrorApi && consulta.error.status === 404);
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Tu unidad" onVolver={volver} />}>
        {inexistente ? (
          <EstadoVacio
            dibujo="llave"
            titulo="No encontrado"
            detalle="Esta unidad no existe o no tienes acceso a ella."
          />
        ) : consulta.isPending ? (
          <Esqueleto filas={3} />
        ) : (
          <ErrorConReintento
            que="tu unidad"
            error={consulta.error}
            onReintentar={() => void consulta.refetch()}
          />
        )}
      </Pantalla>
    );
  }

  const props: PropsUnidad = {
    inmuebleId: id,
    direccion: inmueble.direccion,
    unidad,
    orden: unidadesConEstado(inmueble, undefined)
      .sort(porNombre)
      .findIndex((u) => u.unidad.id === unidadId),
    unica: inmueble.unidades.length === 1,
    renovar: async () =>
      fotoRenovada(
        unidad.foto_principal_url,
        (await consulta.refetch({ cancelRefetch: false })).data?.unidades.find(
          (u) => u.id === unidadId,
        )?.foto_principal_url,
      ),
    onVolver: volver,
    onEditar: () =>
      router.push({
        pathname: '/inmueble/[id]/unidad/[unidadId]/editar',
        params: { id, unidadId },
      }),
  };

  // Sin la lista de contratos no se sabe si está libre: no se ofrece arrendarla.
  if (contratos.data === undefined) {
    return (
      <Pantalla cabecera={<CabeceraUnidad {...props} tema="cielo" frase={null} />}>
        {contratos.isPending ? (
          <Esqueleto filas={3} />
        ) : esFallaDeConexion(contratos.error) ? (
          <ErrorConReintento
            que="el contrato de esta unidad"
            error={contratos.error}
            onReintentar={() => void contratos.refetch()}
          />
        ) : (
          <EstadoVacio
            dibujo="contrato"
            titulo="No pudimos consultar el contrato"
            detalle={mensajeDeError(contratos.error)}
            accion={{ titulo: 'Reintentar', onPress: () => void contratos.refetch() }}
          />
        )}
      </Pantalla>
    );
  }

  const suyos = contratos.data.filter((c) => c.unidad_id === unidadId);
  const activo = suyos.find(esActivo);
  const programado = suyos.find((c) => c.estado === 'PROGRAMADO');
  const anteriores = suyos.filter(esCerrado);
  if (activo) {
    return <UnidadOcupada key={activo.id} {...props} contrato={activo} siguiente={programado} />;
  }
  if (programado) {
    return <UnidadPorEmpezar {...props} contrato={programado} anteriores={anteriores} />;
  }
  const libreDesde =
    panel.data?.ocupacion.unidades_detalle.find((u) => u.unidad_id === unidadId)?.libre_desde ?? null;
  return <UnidadLibre {...props} libreDesde={libreDesde} anteriores={anteriores} />;
}
