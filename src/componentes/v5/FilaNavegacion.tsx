import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Cifra } from './Cifra';
import { IconoV5, type NombreIconoV5 } from './iconos/IconoV5';

interface Props {
  titulo: string;
  detalle?: string;
  /** Al final, antes de la flecha: un monto o un conteo ya formateado. */
  valor?: string;
  icono?: NombreIconoV5;
  /** En lugar del icono (una ventana, una miniatura). */
  objeto?: ReactNode;
  onPress: () => void;
  /** Por defecto, lo que se ve. */
  accessibilityLabel?: string;
  testID?: string;
  /** `button`: abre una hoja en esta misma pantalla. */
  rol?: 'link' | 'button';
}

/** Una fila que abre otra pantalla. Las que se expanden en el sitio son FilaLibro. */
export function FilaNavegacion({
  titulo,
  detalle,
  valor,
  icono,
  objeto,
  onPress,
  accessibilityLabel,
  testID,
  rol = 'link',
}: Props) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole={rol}
      accessibilityLabel={accessibilityLabel ?? [titulo, detalle, valor].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, pressed && estilos.presionada]}
    >
      {objeto ?? (icono ? <IconoV5 nombre={icono} /> : null)}
      <View style={estilos.textos}>
        <Text style={estilos.titulo}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
      </View>
      {valor ? (
        <Cifra tamano={18} fuerte>
          {valor}
        </Cifra>
      ) : null}
      <IconoV5 nombre="adelante" tamano={18} />
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 68,
    paddingVertical: 8,
  },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
  titulo: { ...tipografiaV6.fila, color: v6.colores.tinta },
  detalle: { ...tipografiaV6.apoyo, color: v6.colores.apoyo },
});
