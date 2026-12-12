import { Image } from 'expo-image';
import { useRef, useState } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { v5 } from '../../../tema';
import { IconoV5 } from '../iconos/IconoV5';

interface Props {
  /** URL firmada de la portada (o null). Solo vive en memoria. */
  uri: string | null;
  /** Si la URL falla, pide la lista otra vez (una sola vez). */
  renovar?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** La foto pequeña de un inmueble; sin foto (o si no carga), un edificio sobre tinta. */
export function FotoLugar({ uri, renovar, style }: Props) {
  const [rota, setRota] = useState<string | null>(null);
  const renovada = useRef(false);

  function alFallar() {
    setRota(uri);
    if (renovada.current || !renovar) return;
    renovada.current = true;
    renovar();
  }

  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[estilos.marco, style]}
    >
      {uri && uri !== rota ? (
        <Image
          source={{ uri }}
          contentFit="cover"
          cachePolicy="memory"
          onError={alFallar}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <IconoV5 nombre="inmuebles" color={v5.colores.ambar} />
      )}
    </View>
  );
}

const estilos = StyleSheet.create({
  marco: {
    overflow: 'hidden',
    backgroundColor: v5.colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
