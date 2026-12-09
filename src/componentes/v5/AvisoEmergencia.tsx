import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { fuentes, v5 } from '../../tema';
import { IconoV5 } from './iconos/IconoV5';

/** Texto exacto del LEEME §2.4. */
export const TEXTO_EMERGENCIA =
  '¿Huele a gas, hay fuego o se está inundando? Llama primero al 123, o al 164 si es gas.';

/** Va antes de pedir o atender un arreglo: lo urgente de verdad no espera al arrendador. */
export function AvisoEmergencia({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View accessible accessibilityLabel={TEXTO_EMERGENCIA} style={[estilos.caja, style]}>
      <IconoV5 nombre="emergencia" tamano={18} color={v5.colores.ladrilloTexto} />
      <Text style={estilos.texto}>
        ¿Huele a gas, hay fuego o se está inundando? Llama primero al{' '}
        <Text style={estilos.numero}>123</Text>, o al <Text style={estilos.numero}>164</Text> si es
        gas.
      </Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 14,
    backgroundColor: v5.colores.emergenciaFondo,
  },
  texto: {
    flex: 1,
    fontFamily: fuentes.seminegrita,
    fontSize: 14,
    lineHeight: 20,
    color: v5.colores.emergenciaTexto,
  },
  numero: { fontFamily: fuentes.extranegrita },
});
