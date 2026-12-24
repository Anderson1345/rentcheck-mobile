import { Pressable, StyleSheet, Text } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';
import { Dibujo } from '../Dibujo';

/** La entrada al asistente, al final de la pantalla. Quien la usa ya comprobó que la IA está activa. */
export function AccesoAsistente({
  titulo = 'Pregúntale al asistente',
  onPress,
}: {
  titulo?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID="acceso-asistente"
      accessibilityRole="button"
      accessibilityLabel={titulo}
      onPress={onPress}
      style={({ pressed }) => [estilos.caja, pressed && estilos.presionada]}
    >
      <Dibujo nombre="chat" tamano={48} />
      <Text style={estilos.texto}>{titulo}</Text>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 68,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 34,
    backgroundColor: v6.colores.relleno,
  },
  presionada: { opacity: 0.6 },
  texto: { ...tipografiaV6.boton, flexShrink: 1, color: v6.colores.tinta },
});
