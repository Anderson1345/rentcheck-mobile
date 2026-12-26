import { type ReactNode, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';

interface Props {
  titulo: string;
  tituloAbierto?: string;
  children: ReactNode;
  testID?: string;
}

/** Algo que ayuda a decidir y no siempre hace falta: se abre ahí mismo. */
export function VerMas({ titulo, tituloAbierto = 'Ver menos', children, testID = 'ver-mas' }: Props) {
  const [abierto, setAbierto] = useState(false);
  const texto = abierto ? tituloAbierto : titulo;
  return (
    <View style={estilos.caja}>
      {abierto ? children : null}
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={texto}
        accessibilityState={{ expanded: abierto }}
        onPress={() => setAbierto((a) => !a)}
        style={({ pressed }) => [estilos.boton, pressed && estilos.presionado]}
      >
        <Text style={estilos.texto}>{texto}</Text>
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: 14 },
  boton: { minHeight: 50, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  presionado: { opacity: 0.6 },
  texto: {
    ...tipografiaV6.etiqueta,
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
    textDecorationLine: 'underline',
    textDecorationColor: v6.colores.subrayado,
    color: v6.colores.tinta,
  },
});
