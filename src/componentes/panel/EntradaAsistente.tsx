import { useRouter } from 'expo-router';
import { Pressable, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { v2 } from '../../tema';
import { TextoV2 } from '../v2/TextoV2';

/**
 * «Pregúntale a tus arriendos…»: la línea de tinta que abre el asistente (solo se ofrece si el servidor
 * tiene la IA activa; lo decide el Panel). La chispa va en tinta: el ladrillo es solo de mora.
 */
export function EntradaAsistente() {
  const router = useRouter();
  return (
    <Pressable
      testID="entrada-asistente"
      accessibilityRole="button"
      accessibilityLabel="Pregúntale a tus arriendos"
      onPress={() => router.push('/asistente-arrendador')}
      style={estilos.fila}
    >
      <Svg width={18} height={18} viewBox="0 0 22 22" accessibilityElementsHidden>
        <Path d="M11 2l2 6.5L19.5 11 13 13l-2 7-2-7-6.5-2L9 8.5z" fill={v2.colores.tinta} />
      </Svg>
      <TextoV2 variante="cuerpoMedio" color={v2.colores.textoTer}>
        Pregúntale a tus arriendos…
      </TextoV2>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    marginTop: 12,
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: v2.medidas.lineaGruesa,
    borderBottomColor: v2.colores.tinta,
  },
});
