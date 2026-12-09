import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { fuentes, v5 } from '../../tema';

export interface OpcionSegmento<C extends string> {
  clave: C;
  etiqueta: string;
  /** Si el texto visible lleva símbolos («Por revisar · 2»), lo que se lee en voz alta. */
  etiquetaAccesible?: string;
}

interface Props<C extends string> {
  opciones: readonly OpcionSegmento<C>[];
  activa: C;
  onCambiar: (clave: C) => void;
  /** `tab`: cambia lo que se ve. `radio`: elige un valor. */
  rol?: 'tab' | 'radio';
  /** Qué se está eligiendo («Ver pagos»). */
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Pestañas o filtros en una sola barra; la elegida va en tinta. */
export function Segmento<C extends string>({
  opciones,
  activa,
  onCambiar,
  rol = 'tab',
  accessibilityLabel,
  style,
  testID = 'segmento',
}: Props<C>) {
  return (
    <View
      testID={testID}
      accessibilityRole={rol === 'tab' ? 'tablist' : 'radiogroup'}
      accessibilityLabel={accessibilityLabel}
      style={[estilos.barra, style]}
    >
      {opciones.map((opcion) => {
        const elegida = opcion.clave === activa;
        return (
          <Pressable
            key={opcion.clave}
            testID={`${testID}-${opcion.clave}`}
            accessibilityRole={rol}
            accessibilityLabel={opcion.etiquetaAccesible ?? opcion.etiqueta}
            accessibilityState={rol === 'tab' ? { selected: elegida } : { checked: elegida }}
            onPress={() => onCambiar(opcion.clave)}
            style={[estilos.opcion, elegida && estilos.elegida]}
          >
            <Text style={[estilos.texto, elegida && estilos.textoElegido]}>{opcion.etiqueta}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    borderRadius: 16,
    backgroundColor: v5.colores.segmentoFondo,
  },
  opcion: {
    flexGrow: 1,
    flexShrink: 1,
    minHeight: v5.medidas.areaTactil,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  elegida: { backgroundColor: v5.colores.tinta },
  texto: {
    fontFamily: fuentes.negrita,
    fontSize: 14,
    textAlign: 'center',
    color: v5.colores.sinConexionFondo,
  },
  textoElegido: { color: v5.colores.crema },
});
