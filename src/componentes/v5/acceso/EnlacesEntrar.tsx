import { Pressable, StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '@/tema';
import { IconoV5 } from '../iconos/IconoV5';

/** La fila de la maqueta («¿Primera vez?» / «Crea tu cuenta de arrendador gratis» ›): título, detalle y flecha. */
export function FilaEnlace({ titulo, detalle, onPress }: {
  titulo: string;
  detalle: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${titulo} ${detalle}`}
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, pressed && estilos.presionado]}
    >
      <View style={estilos.textos}>
        <Text style={estilos.titulo}>{titulo}</Text>
        <Text style={estilos.detalle}>{detalle}</Text>
      </View>
      <IconoV5 nombre="adelante" tamano={18} color={v5.colores.tinta} grosor={2.2} />
    </Pressable>
  );
}

/** La línea-enlace que cambia el rol de la pestaña de correo: «¿Eres inquilino? Entra con tu correo de inquilino». */
export function EnlaceRol({ pregunta, enlace, onPress }: {
  pregunta: string;
  enlace: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${pregunta} ${enlace}`}
      onPress={onPress}
      hitSlop={{ top: 4, bottom: 4 }}
      style={({ pressed }) => [estilos.rol, pressed && estilos.presionado]}
    >
      <Text style={estilos.pregunta}>
        {pregunta} <Text style={estilos.enlace}>{enlace}</Text>
      </Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 60,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: v5.colores.divisor,
  },
  textos: { flex: 1 },
  titulo: { fontFamily: fuentes.extranegrita, fontSize: 15.5, color: v5.colores.tinta },
  detalle: { fontFamily: fuentes.media, fontSize: 14, color: v5.colores.texto },
  presionado: { opacity: 0.6 },
  rol: { minHeight: v5.medidas.areaTactil, justifyContent: 'center' },
  pregunta: { fontFamily: fuentes.media, fontSize: 14.5, lineHeight: 21, color: v5.colores.texto },
  enlace: { fontFamily: fuentes.extranegrita, color: v5.colores.tinta, textDecorationLine: 'underline' },
});
