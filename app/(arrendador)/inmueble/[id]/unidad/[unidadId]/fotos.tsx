import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Aviso } from '@/componentes/Aviso';
import { OpcionesFoto } from '@/componentes/inmuebles/OpcionesFoto';
import { PortadaInmueble } from '@/componentes/inmuebles/PortadaInmueble';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace, Pildora } from '@/componentes/v6/Acciones';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { EscogerZona } from '@/componentes/v6/contratos/EscogerZona';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { FotoDeLaLista } from '@/componentes/v6/inmuebles/FotoDeLaLista';
import { FotosEntrega } from '@/componentes/v6/inmuebles/FotosEntrega';
import { rutaUnidad } from '@/componentes/v6/inmuebles/puertas';
import { AvisoV6, Celda, Cuadricula, Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { useAnuncioDeUnidad } from '@/consultas/anuncios';
import { usePortalActivo } from '@/consultas/capacidades';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useFicha } from '@/consultas/ficha';
import { esActivo } from '@/contratos/lectura';
import { validarZona, type ZonaChip } from '@/contratos/zonas';
import { esFicha } from '@/ficha/reglas';
import { type FotoPorSubir, useSubidaDeFotos } from '@/ficha/useSubidaDeFotos';
import { textoFotoNoSale } from '@/portal/textos';

/** Las que recibe el servidor en una ficha. Si cambia, él responde LIMITE_DE_FOTOS. */
const MAXIMO = 20;

const ESTADO: Record<FotoPorSubir['estado'], string> = {
  pendiente: 'En espera',
  subiendo: 'Subiendo…',
  error: 'No se subió',
  incierta: 'No sabemos si se subió',
};

/**
 * Las fotos del lugar, por espacio. Suben solas al escogerlas; cada una se abre para cambiarla. Debajo, la que se ve en
 * la lista de inmuebles y, si alguien vive ahí, las de cuando se le entregó.
 */
export default function FotosDelLugar() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const router = useRouter();
  const volver = useVolver(rutaUnidad(id, unidadId));
  const consulta = useFicha(id, unidadId);
  useRefrescarAlEnfocar(consulta);
  const [chip, setChip] = useState<ZonaChip | null>(null);
  const [otra, setOtra] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { cola, agregar, quitar, reintentar } = useSubidaDeFotos(id, unidadId, () =>
    consulta.refetch(),
  );
  const ficha = esFicha(consulta.data) ? consulta.data : undefined;
  const portal = usePortalActivo();
  const delAnuncio = useAnuncioDeUnidad(id, unidadId, portal);
  useRefrescarAlEnfocar(delAnuncio);
  const publicar = portal ? delAnuncio.data : undefined;
  const publicado = Boolean(publicar?.anuncio);
  /** Por qué no sale en el anuncio. La ubicación se le quita al publicar: antes no es un problema. */
  const noSale = (fotoId: string) => {
    const razon = publicar?.fotos_que_no_salen?.find((f) => f.id === fotoId)?.razon;
    return razon && (publicado || razon !== 'CON_UBICACION') ? textoFotoNoSale(razon) : null;
  };

  const espacio = () => {
    const resultado = validarZona(chip, otra);
    setError(resultado.error ?? null);
    return resultado.zona ?? null;
  };
  const activo = useContratos().data?.find((c) => c.unidad_id === unidadId && esActivo(c));
  const [agregando, setAgregando] = useState(false);
  const vacia = ficha?.fotos.length === 0;
  const caben = Math.max(0, MAXIMO - (ficha?.fotos.length ?? 0) - cola.length);

  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="Fotos del lugar"
          bajada={portal ? 'Las que ocultes no salen en la entrega ni en el anuncio' : 'Las que ocultes no salen en la entrega'}
          onVolver={volver}
          derecha={
            ficha && !vacia && !agregando ? (
              <Pildora
                titulo="Agregar"
                icono="mas"
                testID="agregar-fotos"
                accessibilityLabel="Agregar fotos"
                onPress={() => setAgregando(true)}
              />
            ) : undefined
          }
        />
      }
    >
      <AvisoSinConexion hayDatos={ficha !== undefined} />
      {ficha === undefined ? (
        consulta.isPending ? (
          <Esqueleto filas={4} />
        ) : (
          <ErrorConReintento que="las fotos del lugar" error={consulta.error} onReintentar={() => void consulta.refetch()} />
        )
      ) : (
        <>
          {vacia ? (
            <EstadoVacio
              dibujo="camara"
              titulo="Aún no hay fotos"
              detalle="Empieza por la sala y sigue con los demás espacios."
            />
          ) : null}
          {!vacia && !agregando ? null : caben > 0 ? (
            <Grupo>
              <Seccion>Toca un lugar y agrega sus fotos</Seccion>
              <EscogerZona
                elegida={chip}
                onElegir={(zona) => {
                  setChip(zona);
                  setError(null);
                }}
                otra={otra}
                onOtra={setOtra}
                error={error}
                lugares={ficha.fotos.map((f) => f.espacio)}
              />
              <OpcionesFoto
                varias={caben}
                antesDeElegir={() => espacio() !== null}
                onElegida={(foto) => {
                  const donde = espacio();
                  if (donde === null) return;
                  agregar(foto, donde);
                  // Al subir la primera ya no está vacía: se sigue agregando.
                  setAgregando(true);
                }}
              />
            </Grupo>
          ) : (
            <AvisoV6
              dibujo="camara"
              titulo={`Ya están las ${MAXIMO} que caben`}
              texto="Quita una para agregar otra."
            />
          )}
          {cola.length > 0 ? (
            <Grupo testID="cola-fotos">
              <Seccion>Por subir</Seccion>
              {cola.map((item) => (
                <View key={item.clave} accessibilityLiveRegion="polite">
                  <Fila
                    titulo={item.espacio}
                    detalle={ESTADO[item.estado]}
                    tono={item.estado === 'error' ? 'rojo' : undefined}
                    imagen={<PortadaInmueble url={item.foto.uri} variante="miniatura" />}
                  />
                  {item.error ? (
                    <>
                      <Aviso
                        tono={item.estado === 'incierta' ? 'advertencia' : 'peligro'}
                        mensaje={item.error}
                      />
                      <View style={estilos.acciones}>
                        <Enlace alInicio titulo="Reintentar" onPress={() => reintentar(item)} />
                        <Enlace alInicio titulo="Quitar" onPress={() => quitar(item.clave)} />
                      </View>
                    </>
                  ) : null}
                </View>
              ))}
            </Grupo>
          ) : null}
          {vacia ? null : (
            <Grupo testID="fotos-ficha">
              <Cuadricula>
                {ficha.fotos.map((f) => (
                  <Celda
                    key={f.id}
                    testID={`foto-${f.id}`}
                    titulo={f.espacio}
                    detalle={noSale(f.id) ?? (f.visible ? 'Se ve' : 'Oculta')}
                    tono={f.visible && !noSale(f.id) ? 'verde' : 'apoyo'}
                    imagen={
                      <PortadaInmueble
                        url={f.miniatura_url ?? f.foto_url}
                        variante="cuadro"
                        // La pequeña y la grande no comparten lo guardado: al abrirla se vería borrosa.
                        inmuebleId={f.miniatura_url ? `ficha-chica:${f.id}` : `ficha:${f.id}`}
                        alFallarUrl={() => void consulta.refetch({ cancelRefetch: false })}
                      />
                    }
                    onPress={() =>
                      router.push({
                        pathname: '/inmueble/[id]/unidad/[unidadId]/foto',
                        params: { id, unidadId, fotoId: f.id },
                      } as unknown as Href)
                    }
                  />
                ))}
              </Cuadricula>
            </Grupo>
          )}
          {publicado ? (
            <AvisoV6
              dibujo="letrero"
              titulo="En el anuncio salen las que dicen «Se ve»"
              texto="Quien vive ahí solo ve las que pongas en su entrega."
            />
          ) : portal && publicar === undefined ? null : (
            <AvisoV6
              dibujo="candado"
              titulo="Solo tú ves estas fotos"
              texto={`Quien vive ahí solo ve las que pongas en su entrega.${portal ? ' Si publicas el lugar, salen las que dicen «Se ve».' : ''}`}
            />
          )}
        </>
      )}
      <FotoDeLaLista inmuebleId={id} unidadId={unidadId} />
      {activo ? <FotosEntrega contratoId={activo.id} /> : null}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 },
});
