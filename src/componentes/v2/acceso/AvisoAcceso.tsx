import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { v2 } from '../../../tema';
import { TextoV2 } from '../TextoV2';

interface Props {
  mensaje: string;
  /** `error`: círculo de brasa (código inválido, credenciales). `info`: círculo neutro. */
  tono?: 'error' | 'info';
}

/**
 * Mensaje sobre fondo tinta (pantallas de Acceso): círculo con «!» y el texto en yeso. No usa el
 * ámbar (reservado a «pagado»): el error lleva el color de brasa del diseño y la información, el gris
 * tenue. El mensaje se muestra COMPLETO en un solo texto, tal como lo devuelve la API.
 */
export function AvisoAcceso({ mensaje, tono = 'error' }: Props) {
  const color = tono === 'error' ? v2.acceso.errorBorde : v2.acceso.textoTer;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      testID={`aviso-acceso-${tono}`}
      style={estilos.fila}
    >
      <Svg width={20} height={20} viewBox="0 0 20 20" fill="none" style={estilos.icono}>
        <Circle cx={10} cy={10} r={8} stroke={color} strokeWidth={2} />
        <Path d="M10 6v5M10 14v.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
      </Svg>
      <TextoV2 variante="cuerpoMedio" color={v2.acceso.texto} style={estilos.texto}>
        {mensaje}
      </TextoV2>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  icono: { marginTop: 1 },
  texto: { flex: 1, lineHeight: 21 },
});
