import { type Href, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { Inmueble } from '@/api/inmuebles';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Enlace, Pildora } from '@/componentes/v6/Acciones';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { TarjetaInmueble } from '@/componentes/v6/inmuebles/TarjetaInmueble';
import { BarraOpciones } from '@/componentes/v6/Opciones';
import { Pantalla } from '@/componentes/v6/Pantalla';
import { PorTandas } from '@/componentes/v6/PorTandas';
import { useMisAnuncios } from '@/consultas/anuncios';
import { usePortalActivo } from '@/consultas/capacidades';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmuebles } from '@/consultas/inmuebles';
import { usePagos } from '@/consultas/pagos';
import { usePanelArrendador, useSegunPanel } from '@/consultas/panel';
import { fotoRenovada } from '@/inmuebles/fotoRenovada';
import {
  conteosDeFiltros,
  filtrarInmuebles,
  type FiltroInmuebles,
  senalDeInmueble,
  unidadesConEstado,
} from '@/inmuebles/presentacion';
import { RUTA_MIS_ANUNCIOS } from '@/portal/rutas';

/** Con pocos inmuebles se ven todos de una; los filtros sirven cuando ya no caben a la vista. */
const MINIMO_PARA_FILTRAR = 4;

/** Con una sola unidad se abre la unidad: no hay nada que escoger en el medio. */
function destinoDe({ id, unidades }: Inmueble): Href {
  return unidades.length === 1
    ? {
        pathname: '/inmueble/[id]/unidad/[unidadId]',
        params: { id, unidadId: unidades[0].id },
      }
    : { pathname: '/inmueble/[id]', params: { id } };
}

export default function Inmuebles() {
  const router = useRouter();
  const consulta = useInmuebles();
  const panel = usePanelArrendador();
  // El Panel ya dice si hay alguno: sin ninguno no se piden.
  const hayPorValidar = useSegunPanel((p) => p.comprobantes_por_validar > 0);
  const pagos = usePagos('PENDIENTE', hayPorValidar);
  const contratos = useContratos();
  const { data, isPending, isError, error, refetch } = consulta;
  const [refrescando, setRefrescando] = useState(false);
  const [elegido, setFiltro] = useState<FiltroInmuebles>('TODOS');
  useRefrescarAlEnfocar(consulta);
  const portal = usePortalActivo();
  const hayAnuncios = (useMisAnuncios(portal && (data?.length ?? 0) > 0).data?.length ?? 0) > 0;

  async function arrastrar() {
    setRefrescando(true);
    try {
      await Promise.all([refetch(), panel.refetch(), hayPorValidar ? pagos.refetch() : null, contratos.refetch()]);
    } finally {
      setRefrescando(false);
    }
  }

  const agregar = () => router.push('/inmueble/nuevo');
  const inmuebles = data ?? [];
  const datosPanel = panel.data;
  const porRevisar = new Set(((hayPorValidar && pagos.data) || []).map((p) => p.contrato.unidad.id));
  const conFiltros = datosPanel !== undefined && inmuebles.length >= MINIMO_PARA_FILTRAR;
  const filtro = conFiltros ? elegido : 'TODOS';
  const conteos = conteosDeFiltros(inmuebles, datosPanel, porRevisar);
  const visibles = filtrarInmuebles(inmuebles, datosPanel, filtro, porRevisar);
  const vacia = data !== undefined && inmuebles.length === 0;

  return (
    <Pantalla
      enPestana
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={
        <CabeceraTitulo
          titulo="Inmuebles"
          derecha={
            vacia ? undefined : (
              <Pildora
                titulo="Agregar"
                icono="mas"
                testID="agregar-inmueble"
                accessibilityLabel="Agregar inmueble"
                onPress={agregar}
              />
            )
          }
        />
      }
    >
      <AvisoSinConexion hayDatos={data !== undefined} />
      {data === undefined && isPending ? (
        <Esqueleto filas={4} />
      ) : data === undefined && isError ? (
        <ErrorConReintento que="tus inmuebles" error={error} onReintentar={() => void refetch()} />
      ) : vacia ? (
        <View style={estilos.vacio}>
          <EstadoVacio
            dibujo="edificio"
            titulo="Aún no tienes inmuebles"
            detalle="Agrega el primero para empezar a crear contratos. Su unidad principal se crea sola."
          />
          <Boton titulo="Agregar inmueble" icono="mas" onPress={agregar} />
        </View>
      ) : (
        <>
          {conFiltros ? (
            <BarraOpciones
              activa={filtro}
              onCambiar={setFiltro}
              accessibilityLabel="Filtrar inmuebles"
              opciones={[
                { clave: 'TODOS', etiqueta: 'Todos' },
                {
                  clave: 'PENDIENTES',
                  etiqueta: `Con pendientes · ${conteos.PENDIENTES}`,
                  etiquetaAccesible: `Con pendientes, ${conteos.PENDIENTES}`,
                },
                {
                  clave: 'LIBRES',
                  etiqueta: `Libres · ${conteos.LIBRES}`,
                  etiquetaAccesible: `Libres, ${conteos.LIBRES}`,
                },
              ]}
            />
          ) : null}
          {visibles.length === 0 ? (
            <EstadoVacio
              dibujo={filtro === 'PENDIENTES' ? 'medalla' : 'llave'}
              titulo={filtro === 'PENDIENTES' ? 'Todos están al día' : 'No tienes nada libre'}
              detalle={
                filtro === 'PENDIENTES'
                  ? 'Ningún inmueble tiene atrasos ni pagos por revisar.'
                  : 'Todas tus unidades tienen contrato.'
              }
            />
          ) : (
            <View testID="lista-inmuebles" style={estilos.lista}>
              <PorTandas filas={visibles}>
                {(aLaVista) =>
                  aLaVista.map((inmueble) => (
                    <TarjetaInmueble
                      key={inmueble.id}
                      inmueble={inmueble}
                      senal={senalDeInmueble(unidadesConEstado(inmueble, datosPanel), {
                        panel: datosPanel,
                        porRevisar,
                        contratos: contratos.data,
                      })}
                      renovarUri={async () => {
                        const nuevaLista = await refetch({ cancelRefetch: false });
                        return fotoRenovada(
                          inmueble.foto_portada_url,
                          nuevaLista.data?.find((i) => i.id === inmueble.id)?.foto_portada_url,
                        );
                      }}
                      onPress={() => router.push(destinoDe(inmueble))}
                    />
                  ))
                }
              </PorTandas>
            </View>
          )}
          {portal && hayAnuncios ? (
            <Enlace testID="mis-anuncios" titulo="Mis anuncios" onPress={() => router.push(RUTA_MIS_ANUNCIOS)} />
          ) : null}
        </>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  vacio: { gap: 16 },
  lista: { gap: 26 },
});
