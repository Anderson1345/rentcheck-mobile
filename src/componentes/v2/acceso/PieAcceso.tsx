import { Pressable, StyleSheet, View } from 'react-native';

import { v2 } from '../../../tema';
import { TextoV2 } from '../TextoV2';

interface Props {
  pregunta: string;
  enlace: string;
  onPress: () => void;
  /** Texto en una segunda línea, debajo (opcional). */
  nota?: string;
}

/** Pie de las pantallas de Acceso: «¿Primera vez? **Crea tu cuenta**», centrado y tenue. */
export function PieAcceso({ pregunta, enlace, onPress, nota }: Props) {
  return (
    <View style={estilos.pie}>
      <View style={estilos.linea}>
        <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoTer}>
          {pregunta}
        </TextoV2>
        <Pressable accessibilityRole="link" onPress={onPress} hitSlop={8} style={estilos.enlace}>
          <TextoV2 variante="enlace" color={v2.colores.yeso} style={estilos.negrita}>
            {enlace}
          </TextoV2>
        </Pressable>
      </View>
      {nota ? (
        <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoTer}>
          {nota}
        </TextoV2>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  pie: { alignItems: 'center', gap: 4 },
  linea: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 5 },
  enlace: { minHeight: 36, justifyContent: 'center' },
  negrita: { fontSize: 14 },
});
