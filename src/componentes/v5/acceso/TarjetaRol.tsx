import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '@/tema';
import { IconoV5, type NombreIconoV5 } from '../iconos/IconoV5';

interface Props {
  titulo: string;
  detalle: string;
  icono: NombreIconoV5;
  onPress: () => void;
  testID?: string;
}

/** Una de las dos entradas de la bienvenida: tarjeta tinta con el icono en ámbar («Soy arrendador / Tengo inmuebles»). */
export function TarjetaRol({ titulo, detalle, icono, onPress, testID }: Props) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={`${titulo}. ${detalle}`}
      onPress={onPress}
      style={({ pressed }) => [estilos.tarjeta, pressed && estilos.presionada]}
    >
      <IconoV5 nombre={icono} tamano={22} color={v5.colores.ambar} grosor={1.9} />
      <View>
        <Text style={estilos.titulo}>{titulo}</Text>
        <Text style={estilos.detalle}>{detalle}</Text>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tarjeta: {
    flex: 1,
    minWidth: 0,
    minHeight: 88,
    padding: 14,
    borderRadius: 18,
    justifyContent: 'space-between',
    backgroundColor: v5.colores.tinta,
  },
  presionada: { transform: [{ scale: 0.97 }] },
  titulo: { fontFamily: fuentes.extranegrita, fontSize: 15.5, color: v5.colores.crema },
  detalle: { fontFamily: fuentes.media, fontSize: 14, color: v5.colores.tintaSuave },
});
