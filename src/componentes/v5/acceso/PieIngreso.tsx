import { Pressable, StyleSheet, Text, View } from 'react-native';
import { fuentes, v5 } from '@/tema';

export function PieIngreso({ pregunta, enlace, nota, onPress }: {
  pregunta: string;
  enlace: string;
  nota?: string;
  onPress: () => void;
}) {
  return (
    <View style={estilos.pie}>
      <Text style={estilos.texto}>{pregunta}</Text>
      <Pressable accessibilityRole="link" accessibilityLabel={enlace} onPress={onPress} style={estilos.enlace}>
        <Text style={estilos.accion}>{enlace}</Text>
      </Pressable>
      {nota ? <Text style={estilos.texto}>{nota}</Text> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  pie: { borderTopWidth: 1, borderTopColor: v5.colores.divisor, paddingTop: 12 },
  texto: { fontFamily: fuentes.media, fontSize: 14, color: v5.colores.texto },
  enlace: { minHeight: 48, justifyContent: 'center' },
  accion: { fontFamily: fuentes.extranegrita, color: v5.colores.tinta, fontSize: 16 },
});
