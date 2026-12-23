import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ErrorApi } from '@/api/cliente';
import { mensajeDeError } from '@/api/errores';
import { EsqueletoV2 } from '@/componentes/v2/EsqueletoV2';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { Boton } from '@/componentes/v5/Boton';
import { BotonTexto } from '@/componentes/v5/BotonTexto';
import { Ceja } from '@/componentes/v5/Ceja';
import { EstadoVacio } from '@/componentes/v5/EstadoVacio';
import { FranjaFoto } from '@/componentes/v5/FranjaFoto';
import { Titular } from '@/componentes/v5/Titular';
import { ArreglosUnidad, ContratoEnUnidad } from '@/componentes/v5/inmuebles/DetalleUnidadV5';
import { useContratos } from '@/consultas/contratos';
import { useRefrescarAlEnfocar } from '@/consultas/enfoque';
import { useInmueble } from '@/consultas/inmuebles';
import { usePanelArrendador } from '@/consultas/panel';
import { esActivo } from '@/contratos/lectura';
import { ETIQUETA_USO } from '@/inmuebles/etiquetas';
import { fotoRenovada } from '@/inmuebles/fotoRenovada';
import { v5 } from '@/tema';
import { formatearFechaLarga } from '@/utilidades/fechas';

export default function DetalleUnidad() {
  const { id, unidadId } = useLocalSearchParams<{ id: string; unidadId: string }>();
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  const inmueble = useInmueble(id);
  const contratos = useContratos();
  const panel = usePanelArrendador();
  useRefrescarAlEnfocar(inmueble);
  useRefrescarAlEnfocar(contratos);
  useRefrescarAlEnfocar(panel);
  const libreDesde = panel.isError ? null : panel.data?.ocupacion.unidades_detalle.find(
    (u) => u.unidad_id === unidadId,
  )?.libre_desde;
  const unidad = inmueble.data?.unidades.find((u) => u.id === unidadId);
  const activo = contratos.data?.find((c) => c.unidad_id === unidadId && esActivo(c));
  const volver = () => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/inmueble/[id]', params: { id } });
  };
  const editar = () =>
    router.push({ pathname: '/inmueble/[id]/unidad/[unidadId]/editar', params: { id, unidadId } });
  const inexistente =
    Boolean(inmueble.data) || (inmueble.error instanceof ErrorApi && inmueble.error.status === 404);

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ScrollView style={estilos.pantalla} contentContainerStyle={{ paddingBottom: bottom + 24 }}>
        {unidad && inmueble.data ? (
          <>
            <FranjaFoto
              uri={unidad.foto_principal_url}
              descripcion={`Foto de ${unidad.nombre}`}
              renovarUri={async () => {
                const nueva = await inmueble.refetch({ cancelRefetch: false });
                return fotoRenovada(
                  unidad.foto_principal_url,
                  nueva.data?.unidades.find((u) => u.id === unidadId)?.foto_principal_url,
                );
              }}
              onAtras={volver}
              alto={232}
            />
            <View style={estilos.cuerpo}>
              <Ceja>
                {[
                  inmueble.data.direccion,
                  unidad.metros_cuadrados == null ? null : `${unidad.metros_cuadrados} m²`,
                  ETIQUETA_USO[unidad.uso_permitido],
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Ceja>
              <Titular>{unidad.nombre}</Titular>
              {libreDesde ? (
                <TextoV2 variante="filaSubtitulo">
                  {`Libre desde el ${formatearFechaLarga(libreDesde)}`}
                </TextoV2>
              ) : null}
              {activo ? (
                <ContratoEnUnidad contrato={activo} unidadId={unidadId} />
              ) : contratos.isPending ? (
                <EsqueletoV2 filas={2} />
              ) : contratos.isError ? (
                <EstadoVacio
                  titulo="No pudimos consultar el contrato"
                  detalle={mensajeDeError(contratos.error)}
                  accion={{ titulo: 'Reintentar', onPress: () => void contratos.refetch() }}
                />
              ) : (
                <>
                  <Titular nivel="seccion">Sin inquilino</Titular>
                  <Boton
                    titulo="Crear contrato"
                    onPress={() =>
                      router.push({
                        pathname: '/contrato/nuevo',
                        params: { inmuebleId: id, unidadId },
                      })
                    }
                  />
                  <ArreglosUnidad unidadId={unidadId} />
                </>
              )}
              <BotonTexto titulo="Editar unidad" onPress={editar} />
            </View>
          </>
        ) : (
          <View style={[estilos.cuerpo, { paddingTop: top + 12 }]}>
            <BotonTexto titulo="Volver" onPress={volver} icono="atras" />
            {inmueble.isPending ? (
              <EsqueletoV2 filas={3} />
            ) : inexistente ? (
              <EstadoVacio
                titulo="No encontrado"
                detalle="Esta unidad no existe o no tienes acceso a ella."
              />
            ) : (
              <>
                <TextoV2>{mensajeDeError(inmueble.error)}</TextoV2>
                <BotonTexto titulo="Reintentar" onPress={() => void inmueble.refetch()} />
              </>
            )}
          </View>
        )}
      </ScrollView>
    </>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  cuerpo: { gap: 12, paddingHorizontal: 22 },
});
