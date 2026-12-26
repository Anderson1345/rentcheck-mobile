import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ErrorApi, sanearCausa } from '@/api/cliente';
import { DetalleTecnico } from '@/componentes/DetalleTecnico';
import { EstadoMensaje } from '@/componentes/v6/EstadoMensaje';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace, Pildora } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraLugar, CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { AvisoV6, CeldaAgregar, Cuadricula } from '@/componentes/v6/Listas';
import { dibujoDeInmueble } from '@/componentes/v6/lugares';
import { CeldaUnidad } from '@/componentes/v6/inmuebles/CeldaUnidad';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { PorTandas } from '@/componentes/v6/PorTandas';
import { Tira } from '@/componentes/v6/Tira';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmueble } from '@/consultas/inmuebles';
import { useSolicitudes } from '@/consultas/mantenimiento';
import { usePagos } from '@/consultas/pagos';
import { usePanelArrendador } from '@/consultas/panel';
import { esActivo } from '@/contratos/lectura';
import { claveCachePortada } from '@/inmuebles/claveImagen';
import { fotoRenovada } from '@/inmuebles/fotoRenovada';
import {
  porNombre,
  senalDeUnidad,
  unidadesConEstado,
} from '@/inmuebles/presentacion';
import { textoArreglosAbiertos } from '@/mantenimiento/presentacion';
import { primerNombre } from '@/pagos/presentacion';

/** Un inmueble: sus unidades, quién vive en cada una y qué falta. Los datos, la foto y eliminar viven en Editar. */
export default function DetalleInmueble() {
  const router = useRouter();
  const { id, foto, detalle } = useLocalSearchParams<{
    id: string;
    foto?: string;
    detalle?: string;
  }>();
  const consulta = useInmueble(id);
  const panel = usePanelArrendador();
  const contratos = useContratos();
  const pagos = usePagos('PENDIENTE');
  const solicitudes = useSolicitudes({});
  const { data: inmueble, isPending, error, refetch } = consulta;
  const [refrescando, setRefrescando] = useState(false);
  // Llega por la ruta desde el formulario: se vuelve a sanear por si la ruta vino de otro lado.
  const detalleAviso = typeof detalle === 'string' ? (sanearCausa(detalle) ?? null) : null;
  useRefrescarAlEnfocar(consulta);
  const volver = useVolver('/inmuebles');

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([
        refetch(),
        panel.refetch(),
        contratos.refetch(),
        pagos.refetch(),
        solicitudes.refetch(),
      ]);
    } finally {
      setRefrescando(false);
    }
  }

  if (inmueble === undefined) {
    const inexistente = error instanceof ErrorApi && error.status === 404;
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo="Tu inmueble" onVolver={volver} />}>
        {isPending ? (
          <Esqueleto filas={3} />
        ) : inexistente ? (
          <EstadoMensaje
            titulo="No encontrado"
            mensaje="Este inmueble no existe o no tienes acceso a él."
          />
        ) : (
          <ErrorConReintento que="tu inmueble" error={error} onReintentar={() => void refetch()} />
        )}
      </Pantalla>
    );
  }

  const datosPanel = panel.data;
  const unidades = unidadesConEstado(inmueble, datosPanel).sort(porNombre);
  const porRevisar = new Set((pagos.data ?? []).map((p) => p.contrato.unidad.id));
  const quienTiene = (unidadId: string) => {
    const nombre = contratos.data?.find((c) => c.unidad_id === unidadId && esActivo(c))?.inquilino.nombre;
    return nombre ? primerNombre(nombre) : undefined;
  };
  const ids = new Set(inmueble.unidades.map((u) => u.id));
  const arreglos = solicitudes.data?.filter((a) => ids.has(a.unidad_id) && a.estado !== 'RESUELTO');
  const porHacer = arreglos && arreglos.length > 0 ? textoArreglosAbiertos(arreglos).texto : null;
  const editar = () => router.push({ pathname: '/inmueble/[id]/editar', params: { id } });
  const agregarUnidad = () =>
    router.push({ pathname: '/inmueble/[id]/unidad/nueva', params: { id } });

  return (
    <Pantalla
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraLugar
          testID="portada-inmueble"
          tema="cielo"
          uri={inmueble.foto_portada_url}
          claveCache={claveCachePortada(inmueble.id, inmueble.foto_portada_url)}
          dibujo={dibujoDeInmueble(inmueble.unidades)}
          descripcion={`Foto de portada de ${inmueble.direccion}`}
          renovar={async () =>
            fotoRenovada(
              inmueble.foto_portada_url,
              (await refetch({ cancelRefetch: false })).data?.foto_portada_url,
            )
          }
          onVolver={volver}
          derecha={
            <Pildora
              titulo="Editar"
              icono="editar"
              sobreColor
              testID="editar-inmueble"
              accessibilityLabel="Editar inmueble"
              onPress={editar}
            />
          }
          titulo={inmueble.direccion}
          bajada={inmueble.ciudad}
        />
      }
    >
      {/* Se creó, pero su foto no subió. Con la foto ya puesta, el aviso sobra. */}
      {foto === 'fallida' && !inmueble.foto_portada_url ? (
        <AvisoV6
          testID="aviso-foto-fallida"
          tono="ambar"
          dibujo="camara"
          titulo="El inmueble quedó guardado, pero la foto no se pudo subir"
        >
          <DetalleTecnico detalle={detalleAviso} />
          <Enlace alInicio titulo="Poner la foto otra vez" onPress={editar} />
        </AvisoV6>
      ) : null}

      {unidades.length === 0 ? (
        <Grupo>
          <AvisoV6
            dibujo="letrero"
            titulo="Este inmueble aún no tiene unidades."
            texto="Agrega lo que arriendas: un apartamento, un local, un parqueadero."
          />
          <Boton titulo="Agregar unidad" icono="mas" onPress={agregarUnidad} />
        </Grupo>
      ) : (
        <PorTandas filas={unidades}>
          {(aLaVista) => (
            <Cuadricula>
              {[
                ...aLaVista.map((u, i) => (
                  <CeldaUnidad
                    key={u.unidad.id}
                    unidad={u.unidad}
                    orden={i}
                    quien={quienTiene(u.unidad.id)}
                    senal={senalDeUnidad(u, {
                      panel: datosPanel,
                      porRevisar,
                      contratos: contratos.data,
                    })}
                    renovar={async () =>
                      fotoRenovada(
                        u.unidad.foto_principal_url,
                        (await refetch({ cancelRefetch: false })).data?.unidades.find(
                          (nueva) => nueva.id === u.unidad.id,
                        )?.foto_principal_url,
                      )
                    }
                    onPress={() =>
                      router.push({
                        pathname: '/inmueble/[id]/unidad/[unidadId]',
                        params: { id, unidadId: u.unidad.id },
                      })
                    }
                  />
                )),
                <CeldaAgregar key="agregar" titulo="Agregar unidad" onPress={agregarUnidad} />,
              ]}
            </Cuadricula>
          )}
        </PorTandas>
      )}

      {inmueble.unidades.length > 0 ? (
        <Tira
          testID="recibos-compartidos"
          dibujo="factura"
          titulo="Recibos que se reparten"
          onPress={() =>
            router.push({
              pathname: '/inmueble/[id]/compartidos',
              params: { id },
            } as unknown as Href)
          }
        />
      ) : null}
      <View style={{ gap: 8 }}>
        <Enlace
          testID="arreglos-inmueble"
          titulo={porHacer ? `Arreglos: ${porHacer}` : 'Arreglos'}
          onPress={() => router.push('/mantenimiento')}
        />
        <Enlace
          titulo="Nuevo contrato"
          onPress={() => router.push({ pathname: '/contrato/nuevo', params: { inmuebleId: id } })}
        />
      </View>
    </Pantalla>
  );
}
