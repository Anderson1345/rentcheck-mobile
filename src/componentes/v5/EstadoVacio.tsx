import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Enlace } from '../v6/Acciones';
import { Dibujo } from '../v6/Dibujo';
import type { NombreDibujo } from '../v6/dibujos';

interface Props {
  /** La frase concreta («No hay comprobantes por revisar»). */
  titulo: string;
  detalle?: string;
  accion?: { titulo: string; onPress: () => void };
  /** El objeto de lo que falta. */
  dibujo?: NombreDibujo;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Nada que mostrar: un dibujo, qué pasa y, si sirve, qué hacer. */
export function EstadoVacio({ titulo, detalle, accion, dibujo = 'sobre', style, testID }: Props) {
  return (
    <View testID={testID} style={[estilos.caja, style]}>
      <Dibujo nombre={dibujo} />
      <View style={estilos.textos}>
        <Text style={estilos.titulo}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
        {accion ? <Enlace alInicio titulo={accion.titulo} onPress={accion.onPress} /> : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 12 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { ...tipografiaV6.fila, color: v6.colores.tinta },
  detalle: { ...tipografiaV6.apoyo, color: v6.colores.apoyo },
});
