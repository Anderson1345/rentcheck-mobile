import { Pressable, type StyleProp, StyleSheet, Text, type ViewStyle } from 'react-native';

import { fuentes, v5 } from '../../tema';
import { IconoV5, type NombreIconoV5 } from './iconos/IconoV5';

interface Props {
  titulo: string;
  onPress: () => void;
  icono?: NombreIconoV5;
  /** El icono va después del texto («Ver pagos →»). */
  iconoAlFinal?: boolean;
  color?: string;
  deshabilitado?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Acción de texto, sin fondo, de 48 px de alto. */
export function BotonTexto({
  titulo,
  onPress,
  icono,
  iconoAlFinal = false,
  color = v5.colores.tinta,
  deshabilitado = false,
  accessibilityLabel,
  style,
  testID,
}: Props) {
  const dibujo = icono ? <IconoV5 nombre={icono} tamano={16} color={color} grosor={2.2} /> : null;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? titulo}
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.boton,
        pressed && estilos.presionado,
        deshabilitado && estilos.deshabilitado,
        style,
      ]}
    >
      {iconoAlFinal ? null : dibujo}
      <Text style={[estilos.texto, { color }]}>{titulo}</Text>
      {iconoAlFinal ? dibujo : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  boton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 6,
    minHeight: v5.medidas.areaTactil,
    minWidth: v5.medidas.areaTactil,
  },
  presionado: { opacity: 0.6 },
  deshabilitado: { opacity: 0.45 },
  texto: { flexShrink: 1, fontFamily: fuentes.extranegrita, fontSize: 15 },
});
