import { Pressable, StyleSheet, Text } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';
import { Dibujo } from '../Dibujo';

/** La entrada a «¿Qué quieres hacer?», al final de los dos inicios. */
export function AccesoBuscar({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      testID="acceso-buscar"
      accessibilityRole="button"
      accessibilityLabel="Busca o pregunta algo"
      onPress={onPress}
      style={({ pressed }) => [estilos.caja, pressed && estilos.presionada]}
    >
      <Dibujo nombre="celular" tamano={48} />
      <Text style={estilos.texto}>Busca o pregunta algo</Text>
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
  texto: { ...tipografiaV6.fila, flexShrink: 1, color: v6.colores.tinta },
});
