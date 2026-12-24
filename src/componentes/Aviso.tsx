import { StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../tema';

interface Props {
  mensaje: string;
  /** peligro para errores; advertencia para avisos como «Tu sesión venció»; éxito al confirmar. */
  tono?: 'peligro' | 'advertencia' | 'informacion' | 'exito';
}

const c = v6.colores;
/** La barra de la izquierda: rojo para errores, ámbar para avisos, verde al confirmar y azul para información. */
const BARRA: Record<NonNullable<Props['tono']>, string> = {
  peligro: c.rojo,
  advertencia: c.ambar,
  informacion: c.azul,
  exito: c.verde,
};

/** Mensaje en línea: texto con una barra fina a la izquierda, sin caja de color. Lo lee el lector. */
export function Aviso({ mensaje, tono = 'peligro' }: Props) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={estilos.caja}>
      <View style={[estilos.senal, { backgroundColor: BARRA[tono] }]} />
      <Text style={estilos.texto}>{mensaje}</Text>
    </View>
  );
}

const estilos = StyleSheet.create({
  // Se estira aunque quien la contiene centre lo suyo: sin ancho propio, el texto no se vería.
  caja: { flexDirection: 'row', alignSelf: 'stretch', alignItems: 'stretch', gap: 12, paddingVertical: 4 },
  senal: { width: 4, borderRadius: 2 },
  texto: { flex: 1, ...tipografiaV6.apoyo, fontFamily: tipografiaV6.chica.fontFamily, color: c.tinta },
});
