import { type Href, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorConReintento } from '@/componentes/v6/ErrorConReintento';
import { Aviso } from '@/componentes/Aviso';
import { OpcionesFoto } from '@/componentes/inmuebles/OpcionesFoto';
import { PortadaInmueble } from '@/componentes/inmuebles/PortadaInmueble';
import { useVolver } from '@/componentes/navegacion/useVolver';
import { Enlace } from '@/componentes/v6/Acciones';
import { AvisoSinConexion } from '@/componentes/v6/AvisoSinConexion';
import { CabeceraTitulo } from '@/componentes/v6/Cabeceras';
import { EscogerZona } from '@/componentes/v6/contratos/EscogerZona';
import { textoFotos } from '@/componentes/v6/contratos/FotosPorZona';
import { Esqueleto } from '@/componentes/v6/Esqueleto';
import { EstadoVacio } from '@/componentes/v6/EstadoVacio';
import { AvisoV6, Celda, Cuadricula, Fila } from '@/componentes/v6/Listas';
import { Grupo, Pantalla } from '@/componentes/v6/Pantalla';
import { Seccion } from '@/componentes/v6/Textos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useFicha } from '@/consultas/ficha';
import { validarZona, type ZonaChip } from '@/contratos/zonas';
import { esFicha } from '@/ficha/reglas';
import { type FotoPorSubir, useSubidaDeFotos } from '@/ficha/useSubidaDeFotos';

/** Las que recibe el servidor en una ficha. Si cambia, él responde LIMITE_DE_FOTOS. */
const MAXIMO = 20;

const ESTADO: Record<FotoPorSubir['estado'], string> = {
  pendiente: 'En espera',
  subiendo: 'Subiendo…',
  error: 'No se subió',
  incierta: 'No sabemos si se subió',
};

/** Las fotos del lugar, por espacio (v6, pantalla 93). Suben solas al escogerlas; cada una se abre para cambiarla. */
export default function FotosDelLugar() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const router = useRouter();
  const volver = useVolver({
    pathname: '/inmueble/[id]/unidad/[unidadId]',
    params: { id, unidadId },
  } as unknown as Href);
  const consulta = useFicha(id, unidadId);
  useRefrescarAlEnfocar(consulta);
  const [chip, setChip] = useState<ZonaChip | null>(null);
  const [otra, setOtra] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { cola, agregar, quitar, reintentar } = useSubidaDeFotos(id, unidadId, () =>
    consulta.refetch(),
  );
  const ficha = esFicha(consulta.data) ? consulta.data : undefined;

  const espacio = () => {
    const resultado = validarZona(chip, otra);
    setError(resultado.error ?? null);
    return resultado.zona ?? null;
  };
  const caben = Math.max(0, MAXIMO - (ficha?.fotos.length ?? 0) - cola.length);

  return (
    <Pantalla
      cabecera={
        <CabeceraTitulo
          titulo="Fotos del lugar"
          bajada="Las tomas una vez y te sirven para cada entrega"
          onVolver={volver}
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
          {ficha.fotos.length === 0 ? (
            <EstadoVacio
              dibujo="camara"
              titulo="Aún no hay fotos"
              detalle="Empieza por la sala y sigue con los demás espacios."
            />
          ) : (
            <Grupo testID="fotos-ficha">
              <Seccion>{textoFotos(ficha.fotos.length)}</Seccion>
              <Cuadricula>
                {ficha.fotos.map((f) => (
                  <Celda
                    key={f.id}
                    testID={`foto-${f.id}`}
                    titulo={f.espacio}
                    detalle={f.visible ? 'Se ve' : 'Oculta'}
                    tono={f.visible ? 'verde' : 'apoyo'}
                    imagen={
                      <PortadaInmueble
                        url={f.foto_url}
                        variante="cuadro"
                        inmuebleId={`ficha:${f.id}`}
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

          {caben > 0 ? (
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
                  if (donde !== null) agregar(foto, donde);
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
          <AvisoV6
            dibujo="candado"
            titulo="Solo tú ves la ficha"
            texto="Quien vive ahí solo ve las que pongas en su entrega."
          />
        </>
      )}
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 },
});
