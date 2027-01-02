import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';
import { cabenLasPalabras } from '../cabenEnBarra';

interface Props<C extends string> {
  opciones: readonly { clave: C; etiqueta: string; elegida: boolean }[];
  onAlternar: (clave: C) => void;
  /** Qué se está pidiendo («Que…»). */
  accessibilityLabel: string;
}

/** Como `Opciones`, pero se pueden marcar varias o ninguna. */
export function OpcionesVarias<C extends string>({ opciones, onAlternar, accessibilityLabel }: Props<C>) {
  const { width, fontScale } = useWindowDimensions();
  const deADos =
    fontScale <= 1 ||
    cabenLasPalabras(
      opciones.map((o) => o.etiqueta),
      (width - v6.medidas.margen * 2 - 8) / 2 - 24,
      fontScale,
    );
  return (
    <View accessibilityLabel={accessibilityLabel} style={estilos.caja}>
      {opciones.map(({ clave, etiqueta, elegida }) => (
        <Pressable
          key={clave}
          testID={`varias-${clave}`}
          accessibilityRole="checkbox"
          accessibilityLabel={etiqueta}
          accessibilityState={{ checked: elegida }}
          onPress={() => onAlternar(clave)}
          style={[estilos.opcion, { flexBasis: deADos ? '45%' : '100%' }, elegida && estilos.elegida]}
        >
          <Text style={[estilos.texto, elegida && { color: v6.colores.sobreTinta }]}>{etiqueta}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  opcion: {
    flexGrow: 1,
    minHeight: 54,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: v6.colores.relleno,
  },
  elegida: { backgroundColor: v6.colores.tinta },
  texto: { ...tipografiaV6.etiqueta, textAlign: 'center', color: v6.colores.tinta },
});
