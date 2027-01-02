import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { AnuncioPropio } from '@/api/anuncios';
import { comoVaElAnuncio } from '@/anuncio/textos';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { Fila } from '@/componentes/v6/Listas';
import { Lugar } from '@/componentes/v6/Lugar';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { ConPortal } from '@/componentes/v6/portal/ConPortal';
import { PorTandas } from '@/componentes/v6/PorTandas';
import { Seccion } from '@/componentes/v6/Textos';
import { useMisAnuncios } from '@/consultas/anuncios';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmueblesEnMemoria } from '@/consultas/inmuebles';
import { rutaMiAnuncio } from '@/portal/rutas';

/** Todos los anuncios: primero los que siguen abiertos, como los manda el servidor. */
export default function MisAnuncios() {
  return (
    <ConPortal>
      <Lista />
    </ConPortal>
  );
}

function Lista() {
  const router = useRouter();
  const volver = useVolver('/inmuebles');
  const consulta = useMisAnuncios();
  useRefrescarAlEnfocar(consulta);
  const [refrescando, setRefrescando] = useState(false);
  async function arrastrar() {
    setRefrescando(true);
    await consulta.refetch();
    setRefrescando(false);
  }
  const { data } = consulta;
  // «Unidad principal» puede haber varias: si ya se sabe, se dice dónde queda. No se pide nada por eso.
  const inmuebles = useInmueblesEnMemoria();
  const nombreDe = (a: AnuncioPropio) => {
    const donde = inmuebles?.find((i) => i.id === a.inmueble_id);
    if (!donde) return a.unidad_nombre;
    return donde.unidades.length === 1 ? donde.direccion : `${a.unidad_nombre}, ${donde.direccion}`;
  };
  const fila = (a: AnuncioPropio) => {
    const { texto, tono } = comoVaElAnuncio(a);
    return (
      <Fila
        key={a.id}
        testID={`anuncio-${a.id}`}
        imagen={
          <Lugar
            uri={a.foto?.miniatura_url}
            dibujo="letrero"
            renovar={async () =>
              (await consulta.refetch({ cancelRefetch: false })).data?.find((x) => x.id === a.id)?.foto?.miniatura_url
            }
          />
        }
        titulo={nombreDe(a)}
        detalle={texto}
        tono={tono}
        onPress={() => router.push(rutaMiAnuncio(a.id))}
      />
    );
  };
  const abiertos = data?.filter((a) => a.situacion !== 'CERRADO') ?? [];
  const cerrados = data?.filter((a) => a.situacion === 'CERRADO') ?? [];
  return (
    <Pantalla
      testID="mis-anuncios"
      refrescando={refrescando}
      onRefrescar={() => void arrastrar()}
      cabecera={<CabeceraTitulo titulo="Mis anuncios" onVolver={volver} />}
    >
      <AvisoSinConexion hayDatos={data !== undefined} />
      {data === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="tus anuncios" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : data.length === 0 ? (
        <EstadoVacio
          dibujo="letrero"
          titulo="No tienes anuncios"
          detalle="Abre un lugar que esté libre y toca «Publicar anuncio»."
        />
      ) : (
        <>
          {abiertos.length > 0 ? <View>{abiertos.map(fila)}</View> : null}
          {cerrados.length > 0 ? (
            <Grupo testID="anuncios-cerrados">
              <Seccion>Cerrados</Seccion>
              <View>
                <PorTandas filas={cerrados}>{(aLaVista) => aLaVista.map(fila)}</PorTandas>
              </View>
            </Grupo>
          ) : null}
        </>
      )}
    </Pantalla>
  );
}
