import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ErrorApi } from '../../../api/cliente';
import { borrarBusqueda, type BusquedaGuardada, cambiarBusqueda } from '../../../api/portal';
import { useRefrescarAlEnfocar } from '../../../consultas/enfoque';
import { useBusquedas } from '../../../consultas/portal';
import { useEnvio } from '../../../consultas/useEnvio';
import { empezarAviso, ponerFiltros, ponerOrden } from '../../../portal/busqueda';
import { resumenDeBusqueda } from '../../../portal/frase';
import { RUTA_AVISAME, RUTA_PESTANA_BUSCAR, rutaAnuncio } from '../../../portal/rutas';
import { textoFrecuencia } from '../../../portal/textos';
import { v6 } from '../../../tema';
import { Aviso } from '../../Aviso';
import { useVolver } from '../../navegacion/useVolver';
import { Enlace } from '../Acciones';
import { AvisoSinConexion } from '../AvisoSinConexion';
import { Boton } from '../Boton';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { Esqueleto } from '../Esqueleto';
import { EstadoVacio } from '../EstadoVacio';
import { HojaInferior } from '../HojaInferior';
import { Interruptor } from '../Opciones';
import { Grupo, Pantalla } from '../Pantalla';
import { Apoyo, Cuerpo, Seccion } from '../Textos';

/** El máximo del servidor (409 MAXIMO_DE_BUSQUEDAS). */
const MAXIMO = 5;

/** Las búsquedas que avisan: encender, apagar, cambiar y borrar. `?anuncio=` llega de un aviso y abre ese lugar. */
export function MisBusquedas() {
  const router = useRouter();
  const volver = useVolver('/mas');
  const { anuncio } = useLocalSearchParams<{ anuncio?: string }>();
  const consulta = useBusquedas({ alDia: Boolean(anuncio) });
  const { data, error, isPending, isFetching, refetch } = consulta;
  useRefrescarAlEnfocar(consulta);
  const envio = useEnvio('inquilino');
  /** La que se está encendiendo o apagando: responde al instante y se devuelve si falla. */
  const [cambiando, setCambiando] = useState<{ id: string; activa: boolean } | null>(null);
  const [porBorrar, setPorBorrar] = useState<BusquedaGuardada | null>(null);

  const avisado = anuncio ? data?.flatMap((b) => b.avisados).find((a) => a.anuncio_id === anuncio)?.codigo : undefined;
  useEffect(() => {
    if (!avisado) return;
    // En lugar de esta: «Volver» no regresa a una pantalla que vuelve a abrir el anuncio. Un `replace` no sirve con algo
    // detrás: el anuncio es de otro grupo y se llevaría también las pestañas.
    if (router.canGoBack()) {
      router.back();
      router.push(rutaAnuncio(avisado));
    } else router.replace(rutaAnuncio(avisado));
  }, [avisado, router]);

  const alternar = async (b: BusquedaGuardada, activa: boolean) => {
    if (cambiando) return;
    setCambiando({ id: b.id, activa });
    await envio.enviar(async () => {
      await cambiarBusqueda(b.id, { activa });
      await refetch();
    });
    setCambiando(null);
  };
  const borrar = (b: BusquedaGuardada) =>
    envio.enviar(
      async () => {
        try {
          await borrarBusqueda(b.id);
        } catch (falla) {
          // Ya no estaba: se borró antes y la respuesta se perdió.
          if (!(falla instanceof ErrorApi) || falla.status !== 404) throw falla;
        }
      },
      { alExito: () => setPorBorrar(null) },
    );
  const nueva = () => {
    empezarAviso({});
    router.push(RUTA_AVISAME);
  };

  let cuerpo;
  // Con un aviso recién llegado, lo guardado en memoria puede no traerlo: se espera a lo de ahora.
  if (avisado || data === undefined || (anuncio && isFetching && !consulta.isFetchedAfterMount)) {
    cuerpo =
      data !== undefined || isPending ? (
        <Esqueleto filas={3} />
      ) : (
        <ErrorConReintento que="tus búsquedas" error={error} onReintentar={() => void refetch()} />
      );
  } else if (data.length === 0) {
    cuerpo = (
      <>
        <EstadoVacio
          dibujo="lupa"
          titulo="Todavía no tienes búsquedas"
          detalle="Di qué buscas y te avisamos cuando salga."
        />
        <Boton titulo="Agregar una búsqueda" icono="mas" onPress={nueva} />
      </>
    );
  } else {
    cuerpo = (
      <>
        {envio.error && !porBorrar ? <Aviso mensaje={envio.error} /> : null}
        <View>
          {data.map((b) => {
            const { titulo, detalle } = resumenDeBusqueda(b.filtros);
            const activa = cambiando?.id === b.id ? cambiando.activa : b.activa;
            return (
              <View key={b.id} testID={`busqueda-${b.id}`} style={estilos.busqueda}>
                <Interruptor
                  testID={`encender-${b.id}`}
                  titulo={titulo}
                  detalle={[detalle, activa ? textoFrecuencia(b.frecuencia).titulo : 'Apagada'].filter(Boolean).join('. ')}
                  accessibilityLabel={`Avisarme: ${titulo}`}
                  valor={activa}
                  deshabilitado={envio.enviando}
                  onCambiar={(si) => void alternar(b, si)}
                />
                <View style={estilos.acciones}>
                  <Enlace
                    titulo="Ver lugares"
                    accessibilityLabel={`Ver lugares: ${titulo}`}
                    onPress={() => {
                      ponerFiltros('principal', b.filtros);
                      ponerOrden('NUEVOS');
                      router.dismissTo(RUTA_PESTANA_BUSCAR);
                    }}
                  />
                  <Enlace
                    titulo="Cambiar"
                    accessibilityLabel={`Cambiar: ${titulo}`}
                    onPress={() => {
                      empezarAviso(b.filtros, b);
                      router.push(RUTA_AVISAME);
                    }}
                  />
                  <Enlace
                    titulo="Borrar"
                    accessibilityLabel={`Borrar: ${titulo}`}
                    onPress={() => {
                      envio.setError(null);
                      setPorBorrar(b);
                    }}
                  />
                </View>
              </View>
            );
          })}
        </View>
        {data.length < MAXIMO ? (
          <Boton titulo="Agregar otra búsqueda" icono="mas" variante="secundario" onPress={nueva} />
        ) : (
          <Apoyo>{`Puedes tener hasta ${MAXIMO}. Para agregar otra, cambia o borra alguna.`}</Apoyo>
        )}
      </>
    );
  }

  return (
    <Pantalla
      testID="mis-busquedas"
      cabecera={<CabeceraTitulo titulo="Mis búsquedas" bajada="Te avisamos cuando salga algo" onVolver={volver} />}
    >
      <AvisoSinConexion hayDatos={data !== undefined} />
      {cuerpo}
      <HojaInferior
        visible={porBorrar !== null}
        onCerrar={() => setPorBorrar(null)}
        accessibilityLabel="Borrar la búsqueda"
        testID="hoja-borrar-busqueda"
      >
        {porBorrar ? (
          <Grupo>
            <Seccion>¿Borrar esta búsqueda?</Seccion>
            <Cuerpo>{`${resumenDeBusqueda(porBorrar.filtros).titulo}. Ya no te avisamos de lugares así.`}</Cuerpo>
            {envio.error ? <Aviso mensaje={envio.error} /> : null}
            <Boton
              testID="borrar-busqueda"
              titulo="Borrarla"
              tituloCargando="Borrando…"
              variante="rojo"
              cargando={envio.enviando}
              onPress={() => void borrar(porBorrar)}
            />
            <Enlace titulo="Dejarla" onPress={() => setPorBorrar(null)} />
          </Grupo>
        ) : null}
      </HojaInferior>
    </Pantalla>
  );
}

const estilos = StyleSheet.create({
  busqueda: { paddingVertical: 8, borderBottomWidth: 1.5, borderBottomColor: v6.colores.separador },
  acciones: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 22 },
});
