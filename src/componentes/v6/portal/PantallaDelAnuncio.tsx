// Las dos pantallas que salen del anuncio: todas las fotos y toda la historia. También abren solas, desde un enlace.
import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import type { AnuncioDetalle, FotoPublica } from '../../../api/portal';
import { useAnuncio, useHistoriaDelLugar } from '../../../consultas/portal';
import { codigoDeAnuncio, entradasDelLugar } from '../../../portal/anuncio';
import { rutaAnuncio } from '../../../portal/rutas';
import { v6 } from '../../../tema';
import { ImagenAmpliable } from '../../VisorImagen';
import { useVolver } from '../../navegacion/useVolver';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { CabeceraTitulo } from '../Cabeceras';
import { Dibujo } from '../Dibujo';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { EntradaDeHistoria } from '../LineaHistoria';
import { AvisoV6 } from '../Listas';
import { dibujoDeUnidad } from '../lugares';
import { Grupo, Pantalla } from '../Pantalla';
import { PorTandas } from '../PorTandas';
import { Seccion } from '../Textos';
import { useFotoConRelevo } from '../useFotoConRelevo';
import { NoSeVe, porQueNoSeVe } from './NoSeVe';

export function FotosGrandes() {
  const codigo = codigoDeAnuncio(useLocalSearchParams<{ codigo?: string }>().codigo);
  const volver = useVolver(rutaAnuncio(codigo ?? ''));
  const { consulta, renovar } = useAnuncio(codigo);
  const { data: anuncio, error, isPending, refetch } = consulta;
  const porque = porQueNoSeVe(codigo, error);
  if (porque) return <NoSeVe porque={porque} />;
  return (
    <Pantalla
      testID="fotos-del-anuncio"
      cabecera={<CabeceraTitulo titulo="Las fotos" bajada={anuncio?.titulo} onVolver={volver} />}
    >
      <AvisoSinConexion hayDatos={anuncio !== undefined} />
      {anuncio ? (
        anuncio.fotos.length > 0 ? (
          <PorTandas filas={porEspacio(anuncio.fotos)}>
            {(grupos) =>
              grupos.map((g) => (
                <Grupo key={g.desde}>
                  {g.espacio ? <Seccion>{g.espacio}</Seccion> : null}
                  {g.fotos.map((foto, i) => (
                    <FotoGrande
                      key={`${i}-${foto.url}`}
                      foto={foto}
                      descripcion={`Foto ${g.desde + i + 1} de ${anuncio.fotos.length}${g.espacio ? `, ${g.espacio}` : ''}`}
                      tipo={anuncio.tipo}
                      renovar={renovar}
                    />
                  ))}
                </Grupo>
              ))
            }
          </PorTandas>
        ) : (
          <EstadoVacio dibujo="camara" titulo="No hay fotos para mostrar" />
        )
      ) : (
        <Cargando pendiente={isPending} que="las fotos" error={error} reintentar={() => void refetch()} />
      )}
    </Pantalla>
  );
}

/** Las seguidas del mismo espacio van juntas, con su nombre una vez. Sin nombre, cada una suelta. */
function porEspacio(fotos: readonly FotoPublica[]) {
  const grupos: { espacio: string | null; desde: number; fotos: FotoPublica[] }[] = [];
  fotos.forEach((foto, i) => {
    const espacio = foto.espacio ?? null;
    const ultimo = grupos.at(-1);
    if (ultimo && espacio !== null && ultimo.espacio === espacio) ultimo.fotos.push(foto);
    else grupos.push({ espacio, desde: i, fotos: [foto] });
  });
  return grupos;
}

function FotoGrande({
  foto,
  descripcion,
  tipo,
  renovar,
}: {
  foto: FotoPublica;
  descripcion: string;
  tipo: AnuncioDetalle['tipo'];
  renovar: () => void;
}) {
  const { mostrada, alFallar } = useFotoConRelevo(foto.url, renovar);
  return (
    <ImagenAmpliable uri={mostrada} descripcion={descripcion} onError={alFallar} cachePolicy="memory">
      <View accessible={mostrada === null} accessibilityLabel={`${descripcion}. No se pudo abrir`} style={estilos.foto}>
        {mostrada ? (
          <Image
            testID="foto-grande"
            source={{ uri: mostrada }}
            contentFit="cover"
            cachePolicy="memory"
            accessible={false}
            onError={alFallar}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <Dibujo nombre={dibujoDeUnidad(tipo)} tamano={190} alto={170} />
        )}
      </View>
    </ImagenAmpliable>
  );
}

export function HistoriaCompleta() {
  const codigo = codigoDeAnuncio(useLocalSearchParams<{ codigo?: string }>().codigo);
  const volver = useVolver(rutaAnuncio(codigo ?? ''));
  const { data: anuncio } = useAnuncio(codigo).consulta;
  const { data, error, isPending, refetch } = useHistoriaDelLugar(codigo);
  const porque = porQueNoSeVe(codigo, error);
  if (porque) return <NoSeVe porque={porque} />;
  const entradas = data ? entradasDelLugar(data) : [];
  return (
    <Pantalla
      testID="historia-completa"
      cabecera={<CabeceraTitulo titulo="Historia del lugar" bajada={anuncio?.titulo} onVolver={volver} />}
    >
      <AvisoSinConexion hayDatos={data !== undefined} />
      {data ? (
        <>
          {entradas.length > 0 ? (
            <View>
              {entradas.map(({ clave, ...entrada }, i) => (
                <EntradaDeHistoria key={clave} {...entrada} ultima={i === entradas.length - 1} />
              ))}
            </View>
          ) : (
            <EstadoVacio dibujo="cuaderno" titulo="Todavía no hay historia" />
          )}
          <AvisoV6
            dibujo="candado"
            titulo="Sin nombres"
            texto="Sale de lo que quedó registrado en cada arriendo. Quien arrienda no la puede cambiar."
          />
        </>
      ) : (
        <Cargando pendiente={isPending} que="la historia del lugar" error={error} reintentar={() => void refetch()} />
      )}
    </Pantalla>
  );
}

function Cargando({
  pendiente,
  que,
  error,
  reintentar,
}: {
  pendiente: boolean;
  que: string;
  error: unknown;
  reintentar: () => void;
}): ReactNode {
  return pendiente ? <Esqueleto filas={4} /> : <ErrorConReintento que={que} error={error} onReintentar={reintentar} />;
}

const estilos = StyleSheet.create({
  foto: {
    width: '100%',
    aspectRatio: 1.31,
    borderRadius: 26,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v6.colores.gris,
  },
});
