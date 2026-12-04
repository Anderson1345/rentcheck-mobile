import { Pressable, StyleSheet } from 'react-native';

import { v2 } from '../../tema';
import { TextoV2 } from './TextoV2';

interface Props {
  titulo: string;
  onPress: () => void;
  /** `flecha`: «Revisar →». `subrayado`: texto subrayado. */
  variante?: 'flecha' | 'subrayado';
  color?: string;
  accessibilityLabel?: string;
  /** Alineación dentro de su fila: por defecto al inicio. */
  alineacion?: 'inicio' | 'centro' | 'fin';
  /** Por defecto `link` si va subrayada y `button` si lleva flecha; una acción que abre una hoja o cancela es `button`. */
  accessibilityRole?: 'button' | 'link';
  testID?: string;
}

/** Acción secundaria: «Algo →» o texto subrayado, con área táctil de al menos 44 px. */
export function AccionTexto({
  titulo,
  onPress,
  variante = 'flecha',
  color = v2.colores.tinta,
  accessibilityLabel,
  alineacion = 'inicio',
  accessibilityRole,
  testID,
}: Props) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole={accessibilityRole ?? (variante === 'subrayado' ? 'link' : 'button')}
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      hitSlop={6}
      style={[estilos.boton, ALINEACION[alineacion]]}
    >
      <TextoV2
        variante="enlace"
        color={color}
        style={variante === 'subrayado' ? estilos.subrayado : undefined}
      >
        {variante === 'flecha' ? `${titulo} →` : titulo}
      </TextoV2>
    </Pressable>
  );
}

const ALINEACION = {
  inicio: { alignSelf: 'flex-start' },
  centro: { alignSelf: 'center' },
  fin: { alignSelf: 'flex-end' },
} as const;

const estilos = StyleSheet.create({
  boton: { minHeight: v2.medidas.areaTactilMinima, justifyContent: 'center' },
  subrayado: { textDecorationLine: 'underline' },
});
