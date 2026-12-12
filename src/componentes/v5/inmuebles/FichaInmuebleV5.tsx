import { Pressable, StyleSheet, View } from 'react-native';

import type { Inmueble } from '@/api/inmuebles';
import { TextoV2 } from '@/componentes/v2/TextoV2';
import { Ventana } from '@/componentes/v2/Ventana';
import { Ceja } from '@/componentes/v5/Ceja';
import { Cifra } from '@/componentes/v5/Cifra';
import { FranjaFoto } from '@/componentes/v5/FranjaFoto';
import { Titular } from '@/componentes/v5/Titular';
import { IconoV5 } from '@/componentes/v5/iconos/IconoV5';
import {
  descripcionDeFachada,
  estadoInmuebleV5,
  etiquetaCortaDeUnidad,
  subtituloDeInmueble,
  type UnidadConEstado,
  ventanaOcupacionV5,
} from '@/inmuebles/presentacion';
import { v5 } from '@/tema';

export function FichaInmuebleV5({
  inmueble,
  unidades,
  conPanel,
  renovarUri,
  onPress,
}: {
  inmueble: Inmueble;
  unidades: readonly UnidadConEstado[];
  conPanel: boolean;
  renovarUri: () => Promise<string | null | undefined>;
  onPress: () => void;
}) {
  const linea = conPanel ? estadoInmuebleV5(unidades) : null;
  const ventanas = unidades.filter((u) => u.estado !== null);
  return (
    <Pressable
      testID="fila-inmueble"
      accessibilityRole="button"
      accessibilityLabel={descripcionDeFachada(inmueble.direccion, unidades)}
      onPress={onPress}
      style={estilos.ficha}
    >
      <FranjaFoto
        uri={inmueble.foto_portada_url}
        hacia="tinta"
        alto={200}
        renovarUri={renovarUri}
        style={estilos.foto}
      >
        <Ceja sobreTinta>{inmueble.ciudad}</Ceja>
      </FranjaFoto>
      <View style={estilos.titulo}>
        <Titular nivel="seccion" tamano={22}>
          {inmueble.direccion}
        </Titular>
        <IconoV5 nombre="adelante" />
      </View>
      <TextoV2 variante="filaSubtitulo" color={v5.colores.texto}>
        {subtituloDeInmueble(inmueble)}
      </TextoV2>
      {conPanel && ventanas.length > 0 ? (
        <View style={estilos.ventanas}>
          {ventanas.map(({ unidad, estado }) => {
            const ventana = ventanaOcupacionV5(estado);
            return ventana ? (
              <View key={unidad.id} style={estilos.ventana}>
                <Ventana estado={ventana} tamano="resumen" />
                <Cifra tamano={13}>{etiquetaCortaDeUnidad(unidad.nombre)}</Cifra>
              </View>
            ) : null;
          })}
        </View>
      ) : null}
      {linea ? (
        <TextoV2
          variante="cuerpoMedio"
          color={linea.alerta ? v5.colores.ladrilloTexto : v5.colores.texto}
        >
          {linea.texto}
        </TextoV2>
      ) : null}
      {unidades.length === 0 ? (
        <View testID="fachada-vacia">
          <TextoV2 variante="filaSubtitulo">Sin unidades todavía</TextoV2>
          <TextoV2 variante="enlace">Agregar la primera unidad →</TextoV2>
        </View>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  ficha: {
    minHeight: 48,
    gap: 5,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderColor: v5.colores.divisor,
  },
  foto: { borderRadius: 22 },
  titulo: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  ventanas: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingVertical: 4 },
  ventana: { alignItems: 'center', gap: 4, minWidth: 28 },
});
