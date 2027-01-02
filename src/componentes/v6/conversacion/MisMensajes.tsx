import { useRouter } from 'expo-router';
import { View } from 'react-native';

import type { ConversacionBusca } from '../../../api/conversaciones';
import { mensajeDeError } from '../../../api/errores';
import { useConversaciones, useListaDeConversaciones } from '../../../consultas/conversaciones';
import { useRenovar } from '../../../consultas/portal';
import { enLaLista } from '../../../conversacion/textos';
import { RUTA_PESTANA_BUSCAR, rutaCharla } from '../../../portal/rutas';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { Fila } from '../Listas';
import { Lugar } from '../Lugar';
import { dibujoDeUnidad } from '../lugares';
import { Pantalla } from '../Pantalla';
import { Apoyo } from '../Textos';
import { AVISA } from './renglon';
import { useAhora } from './useAhora';

/** Los lugares por los que preguntó, el del último mensaje primero. `conVolver`: no es una pestaña, se abrió desde Buscar. */
export function MisMensajes({ conVolver = false }: { conVolver?: boolean }) {
  const router = useRouter();
  const ahora = useAhora();
  const volver = useVolver(RUTA_PESTANA_BUSCAR);
  const consulta = useConversaciones('inquilino');
  const { lista, arrastrar, refrescando, errorDeMas } = useListaDeConversaciones(consulta);
  // Las fotos vencen en 1 hora: varias avisan y se pide una sola vez.
  const renovar = useRenovar(() => consulta.refetch({ cancelRefetch: false }));
  const charlas = lista as ConversacionBusca[] | undefined;
  return (
    <Pantalla
      testID="mis-mensajes"
      enPestana
      refrescando={refrescando}
      onRefrescar={arrastrar}
      cabecera={<CabeceraTitulo titulo="Mensajes" bajada="Lo que has preguntado" onVolver={conVolver ? volver : undefined} />}
    >
      <AvisoSinConexion hayDatos={charlas !== undefined} />
      {charlas === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="tus mensajes" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : charlas.length === 0 ? (
        <EstadoVacio
          dibujo="mensajes"
          titulo="Todavía no has preguntado por ningún lugar"
          detalle="Cuando uno te guste, pregunta ahí mismo."
          accion={{ titulo: 'Buscar arriendo', onPress: () => router.navigate(RUTA_PESTANA_BUSCAR) }}
        />
      ) : (
        <View>
          {charlas.map((c) => (
            <UnaCharla key={c.id} charla={c} ahora={ahora} renovar={renovar} onPress={() => router.push(rutaCharla('inquilino', c.id))} />
          ))}
        </View>
      )}
      {errorDeMas ? <Aviso mensaje={mensajeDeError(errorDeMas)} /> : null}
      {consulta.hasNextPage ? (
        <Boton
          titulo="Ver más"
          tituloCargando="Cargando…"
          variante="secundario"
          cargando={consulta.isFetchingNextPage}
          onPress={() => void consulta.fetchNextPage({ cancelRefetch: false })}
        />
      ) : null}
    </Pantalla>
  );
}

interface PropsCharla {
  charla: ConversacionBusca;
  ahora: number;
  renovar: () => void;
  onPress: () => void;
}

function UnaCharla({ charla: c, ahora, renovar, onPress }: PropsCharla) {
  const { arrienda, titulo, foto_url, tipo, codigo } = c.anuncio;
  const { texto, espera } = enLaLista(c, ahora);
  return (
    <Fila
      testID={`charla-${c.id}`}
      imagen={<Lugar uri={foto_url} dibujo={dibujoDeUnidad(tipo)} claveCache={`anuncio-${codigo}`} renovar={renovar} />}
      titulo={arrienda}
      detalle={titulo}
      accessibilityLabel={[arrienda, titulo, texto, c.sin_leer > 0 ? `${c.sin_leer} sin leer` : null].filter(Boolean).join('. ')}
      onPress={onPress}
    >
      <Apoyo style={espera ? AVISA : undefined}>{texto}</Apoyo>
    </Fila>
  );
}
