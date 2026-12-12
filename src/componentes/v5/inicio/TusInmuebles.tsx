import { useRouter } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Inmueble } from '../../../api/inmuebles';
import type { OcupacionPanel } from '../../../api/panel';
import {
  agruparPorInmueble,
  descripcionDeInmueble,
  plural,
  ventanaDeUnidad,
} from '../../../panel/presentacion';
import { fuentes, v2, v5 } from '../../../tema';
import { Ventana } from '../../v2/Ventana';
import { BotonTexto } from '../BotonTexto';
import { Titular } from '../Titular';
import { FotoLugar } from './FotoLugar';

interface Props {
  ocupacion: OcupacionPanel;
  inmuebles: readonly Inmueble[] | undefined;
  renovarInmuebles: () => void;
}

/** Una ficha por inmueble: su foto, el texto debajo y una ventana por unidad. */
export function TusInmuebles({ ocupacion, inmuebles, renovarInmuebles }: Props) {
  const router = useRouter();
  const grupos = agruparPorInmueble(ocupacion.unidades_detalle);
  return (
    <View testID="tus-inmuebles">
      <View style={estilos.encabezado}>
        <Titular nivel="seccion" tamano={26}>
          Tus inmuebles
        </Titular>
        {grupos.length > 0 ? (
          <BotonTexto
            titulo={grupos.length > 1 ? `Ver los ${grupos.length}` : 'Ver inmuebles'}
            accessibilityLabel="Ver todos los inmuebles"
            icono="flecha"
            iconoAlFinal
            onPress={() => router.push('/inmuebles')}
          />
        ) : null}
      </View>
      {grupos.length === 0 ? (
        <View>
          <Text style={estilos.linea}>Aún no tienes unidades</Text>
          <BotonTexto
            titulo="Agregar un inmueble"
            icono="flecha"
            iconoAlFinal
            onPress={() => router.push('/inmueble/nuevo')}
          />
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={estilos.carrusel}
          contentContainerStyle={estilos.fichas}
        >
          {grupos.map((grupo) => {
            const inmueble = inmuebles?.find((i) => i.id === grupo.inmuebleId);
            const unidades = `${grupo.unidades.length} ${plural(grupo.unidades.length, 'unidad', 'unidades')}`;
            return (
              <Pressable
                key={grupo.inmuebleId}
                testID="ficha-inmueble"
                accessibilityRole="button"
                accessibilityLabel={descripcionDeInmueble(grupo.direccion, grupo.unidades)}
                onPress={() =>
                  router.push({ pathname: '/inmueble/[id]', params: { id: grupo.inmuebleId } })
                }
                style={estilos.ficha}
              >
                <FotoLugar
                  uri={inmueble?.foto_portada_url ?? null}
                  renovar={renovarInmuebles}
                  style={estilos.foto}
                />
                <Text numberOfLines={1} style={estilos.direccion}>
                  {grupo.direccion}
                </Text>
                <Text style={estilos.linea}>
                  {[inmueble?.ciudad, unidades].filter(Boolean).join(' · ')}
                </Text>
                <View style={estilos.ventanas}>
                  {grupo.unidades.map((u) => (
                    <Ventana
                      key={u.unidad_id}
                      estado={ventanaDeUnidad(u.estado)}
                      tamano="encabezado"
                      marca
                    />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  encabezado: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  // Sale hasta los bordes de la pantalla: la ficha que sigue se asoma.
  carrusel: { marginHorizontal: -22 },
  fichas: { gap: 14, paddingHorizontal: 22, paddingTop: 6 },
  ficha: { width: 236, gap: 4 },
  foto: { height: 150, borderRadius: 18, marginBottom: 4 },
  direccion: {
    fontFamily: v2.fuentes.tituloFuerte,
    fontSize: 17,
    letterSpacing: -0.3,
    color: v5.colores.tinta,
  },
  linea: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
  ventanas: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
});
