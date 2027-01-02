import { type Href, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { AnuncioDeUnidad } from '@/api/anuncios';
import { destinoDeFalta, dibujoDeFalta, loQueYaEsta, tituloDeFalta } from '@/anuncio/faltan';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { ListaConVistos } from '@/componentes/v6/anuncio/ListaConVistos';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { Boton } from '@/componentes/v6/Boton';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { rutaUnidad } from '@/componentes/v6/inmuebles/puertas';
import { Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { ConPortal } from '@/componentes/v6/portal/ConPortal';
import { Apoyo, Seccion } from '@/componentes/v6/Textos';
import { useAnuncioDeUnidad, useVistaPrevia } from '@/consultas/anuncios';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmueble } from '@/consultas/inmuebles';
import { rutaMiAnuncio, rutaPublicar } from '@/portal/rutas';
import { textoFalta } from '@/portal/textos';

const TITULO = 'Publicar anuncio';

/** Lo que falta para publicar: cada cosa lleva a su campo, y al volver ya no sale. */
export default function LoQueFalta() {
  return (
    <ConPortal>
      <Carga />
    </ConPortal>
  );
}

function Carga() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const consulta = useAnuncioDeUnidad(id, unidadId);
  const volver = useVolver(rutaUnidad(id, unidadId));
  useRefrescarAlEnfocar(consulta);
  const hay = consulta.data;
  const sabido = Array.isArray(hay?.faltan);
  // «No falta nada» manda a otra pantalla: con lo guardado no basta, se espera a lo que diga ahora el servidor.
  const [listo, setListo] = useState(false);
  if (!listo && sabido && (hay.faltan.length > 0 || !consulta.isFetching)) setListo(true);
  if (!sabido || !listo) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        {consulta.isPending || sabido ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="lo que falta" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )}
      </Pantalla>
    );
  }
  return <Faltan hay={hay} donde={[id, unidadId]} volver={volver} />;
}

function Faltan({ hay, donde, volver }: { hay: AnuncioDeUnidad; donde: [string, string]; volver: () => void }) {
  const router = useRouter();
  const [id, unidadId] = donde;
  const { faltan, anuncio } = hay;
  const previa = useVistaPrevia(id, unidadId, faltan.length > 0);
  useRefrescarAlEnfocar(previa);
  const uso = useInmueble(id, faltan.length > 0).data?.unidades.find((u) => u.id === unidadId)?.uso_permitido ?? null;
  // Con todo listo desde el principio no hay nada que mostrar aquí: se pasa derecho.
  const [siguiente] = useState<Href | null>(() =>
    faltan.length > 0 || hay.ocupada ? null : anuncio ? rutaMiAnuncio(anuncio.id) : rutaPublicar(id, unidadId, 'previa'),
  );
  if (siguiente) return <Redirect href={siguiente} />;

  if (hay.ocupada && !anuncio) {
    return (
      <Pantalla cabecera={<CabeceraTitulo titulo={TITULO} onVolver={volver} />}>
        <EstadoVacio
          dibujo="llave"
          titulo="Todavía no se puede publicar"
          detalle="Podrás hacerlo cuando el arriendo tenga fecha de salida."
        />
      </Pantalla>
    );
  }
  const ya = previa.data ? loQueYaEsta(previa.data, hay) : [];
  const verMiAnuncio = anuncio ? () => router.replace(rutaMiAnuncio(anuncio.id)) : null;
  return (
    <Pantalla
      testID="lo-que-falta"
      cabecera={
        <CabeceraTitulo
          titulo={tituloDeFalta(faltan.length)}
          bajada={
            faltan.length === 0
              ? undefined
              : anuncio
                ? 'Mientras tanto nadie ve tu anuncio'
                : 'Con el anuncio completo te preguntan menos'
          }
          onVolver={volver}
        />
      }
      pie={
        <Boton
          testID="ver-como-queda"
          titulo={anuncio ? 'Ver mi anuncio' : 'Ver cómo queda'}
          onPress={verMiAnuncio ?? (() => router.push(rutaPublicar(id, unidadId, 'previa')))}
        />
      }
    >
      <AvisoSinConexion hayDatos />
      {faltan.length > 0 ? (
        <View>
          {faltan.map((falta) => (
            <Fila
              key={falta}
              testID={`falta-${falta}`}
              dibujo={dibujoDeFalta(falta)}
              titulo={textoFalta(falta)}
              onPress={() => router.push(destinoDeFalta(falta, { inmuebleId: id, unidadId, uso }))}
            />
          ))}
          {faltan.includes('matricula_arrendador') ? (
            <>
              {hay.aviso_matricula ? <Apoyo>{hay.aviso_matricula}</Apoyo> : null}
              {/* Lo demás ya quedó guardado en su pantalla. */}
              <Enlace testID="todavia-no-la-tengo" titulo="Todavía no la tengo" onPress={volver} />
            </>
          ) : null}
        </View>
      ) : null}
      {ya.length > 0 ? (
        <Grupo testID="ya-esta">
          <Seccion>Esto ya salió de la ficha</Seccion>
          <ListaConVistos datos={ya.map((texto) => ({ texto }))} />
        </Grupo>
      ) : null}
    </Pantalla>
  );
}
