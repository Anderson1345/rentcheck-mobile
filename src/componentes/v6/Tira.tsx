import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Dibujo } from './Dibujo';
import type { NombreDibujo } from './dibujos';
import { COLOR_TONO, type TonoV6 } from './Listas';

interface Props {
  dibujo: NombreDibujo;
  titulo: string;
  dato?: string;
  tono?: TonoV6;
  fondo?: 'ambarSuave' | 'azulSuave';
  /** Sin él solo informa. */
  onPress?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

/** Lo que espera y no es lo primero: una franja de lado a lado con su figura y dos renglones. */
export function Tira({
  dibujo,
  titulo,
  dato,
  tono = 'apoyo',
  fondo = 'ambarSuave',
  onPress,
  accessibilityLabel,
  testID,
}: Props) {
  const etiqueta = accessibilityLabel ?? [titulo, dato].filter(Boolean).join(', ');
  const caja = [estilos.tira, { backgroundColor: v6.colores[fondo] }];
  const contenido = (
    <>
      <Dibujo nombre={dibujo} tamano={76} alto={70} />
      <View style={estilos.textos}>
        <Text style={estilos.titulo}>{titulo}</Text>
        {dato ? (
          <Text
            style={[
              estilos.dato,
              tono === 'apoyo' ? { color: v6.colores.tinta } : [estilos.fuerte, { color: COLOR_TONO[tono] }],
            ]}
          >
            {dato}
          </Text>
        ) : null}
      </View>
    </>
  );
  if (!onPress) {
    return (
      <View testID={testID} accessible accessibilityLabel={etiqueta} style={caja}>
        {contenido}
      </View>
    );
  }
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [caja, pressed && estilos.presionada]}
    >
      {contenido}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  tira: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 92,
    marginHorizontal: -v6.medidas.margen,
    paddingHorizontal: v6.medidas.margen,
    paddingVertical: 12,
  },
  presionada: { opacity: 0.6 },
  textos: { flex: 1, minWidth: 0, gap: 1 },
  titulo: { ...tipografiaV6.fila, lineHeight: 23, color: v6.colores.tinta },
  dato: { ...tipografiaV6.apoyo },
  fuerte: { fontFamily: tipografiaV6.fila.fontFamily },
});
