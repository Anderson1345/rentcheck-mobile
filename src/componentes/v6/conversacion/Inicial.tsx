import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';

const COLORES = [v6.colores.durazno, v6.colores.cielo, v6.colores.menta] as const;
/** Siempre el mismo para la misma conversación, en la lista y en el chat. No dice nada de la persona. */
const colorDe = (id: string) => COLORES[[...id].reduce((suma, letra) => suma + letra.charCodeAt(0), 0) % COLORES.length];

/** El círculo con la primera letra de alguien: quien preguntó, en la lista, el chat y el contrato. */
export function Inicial({ nombre, id, tamano = 62 }: { nombre: string; id: string; tamano?: 48 | 62 }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.circulo, { width: tamano, height: tamano, borderRadius: tamano / 2, backgroundColor: colorDe(id) }]}
    >
      <Text maxFontSizeMultiplier={1.2} style={[estilos.letra, tamano === 48 && estilos.chica]}>
        {nombre.trim().charAt(0).toUpperCase()}
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  circulo: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  letra: { ...tipografiaV6.pendiente, color: v6.colores.tinta },
  chica: { fontSize: 22, lineHeight: 27 },
});
