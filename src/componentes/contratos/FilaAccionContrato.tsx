import { Pressable, StyleSheet, View } from 'react-native';

import { v2 } from '../../tema';
import { TextoV2 } from '../v2/TextoV2';

interface Props {
  titulo: string;
  /** Una línea que explica qué hace (mono no: texto sobrio terciario). */
  explicacion?: string;
  /** `legal`: título en ladrillo (acción con efecto legal). */
  tono?: 'normal' | 'legal';
  /** Con flecha «→» a la derecha cuando lleva a otra pantalla. */
  navega?: boolean;
  onPress: () => void;
  testID?: string;
}

/** Fila fina del detalle del contrato: título, explicación opcional y flecha, separada por una línea. */
export function FilaAccionContrato({
  titulo,
  explicacion,
  tono = 'normal',
  navega = true,
  onPress,
  testID,
}: Props) {
  const legal = tono === 'legal';
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [estilos.fila, pressed && estilos.presionada]}
    >
      <View style={estilos.textos}>
        <TextoV2
          variante="filaTitulo"
          color={legal ? v2.colores.ladrilloTexto : v2.colores.tinta}
          numberOfLines={2}
        >
          {titulo}
        </TextoV2>
        {explicacion ? (
          <TextoV2 variante="filaSubtitulo" color={v2.colores.textoTer}>
            {explicacion}
          </TextoV2>
        ) : null}
      </View>
      {navega ? (
        <TextoV2
          variante="filaTitulo"
          color={legal ? v2.colores.ladrilloTexto : v2.colores.textoTer}
          accessible={false}
          importantForAccessibility="no"
        >
          →
        </TextoV2>
      ) : null}
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: v2.medidas.areaTactilMinima,
    paddingVertical: 13,
    borderBottomWidth: 1,
    borderBottomColor: v2.colores.linea,
  },
  presionada: { opacity: 0.7 },
  textos: { flex: 1, minWidth: 0, gap: 2 },
});
