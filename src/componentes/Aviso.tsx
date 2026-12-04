import { StyleSheet, View } from 'react-native';

import { colores, coloresEstado, v2, type TonoEstado } from '../tema';
import { Texto } from './Texto';

interface Props {
  mensaje: string;
  /** peligro para errores; advertencia para avisos como «Tu sesión venció»; éxito al confirmar. */
  tono?: Extract<TonoEstado, 'peligro' | 'advertencia' | 'informacion' | 'exito'>;
}

/** Color de la barra lateral: ladrillo para errores, ámbar para avisos, éxito en verde y tinta para información. */
const BARRA: Record<NonNullable<Props['tono']>, string> = {
  peligro: v2.colores.ladrillo,
  advertencia: v2.colores.ambar,
  informacion: v2.colores.tinta,
  exito: v2.colores.exito,
};

/** Mensaje en línea (v2): texto con una barra fina a la izquierda, sin caja de color. Lo lee el lector. */
export function Aviso({ mensaje, tono = 'peligro' }: Props) {
  return (
    <View accessibilityRole="alert" accessibilityLiveRegion="polite" style={estilos.caja}>
      <View style={[estilos.senal, { backgroundColor: BARRA[tono] }]} />
      <Texto
        variante="secundario"
        color={tono === 'peligro' ? colores.texto : coloresEstado[tono].texto}
        style={estilos.texto}
      >
        {mensaje}
      </Texto>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { flexDirection: 'row', alignItems: 'stretch', gap: 12, paddingVertical: 4 },
  senal: { width: 3 },
  texto: { flex: 1 },
});
