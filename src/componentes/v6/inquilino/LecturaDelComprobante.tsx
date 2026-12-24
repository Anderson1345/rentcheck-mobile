// Lo que respondió el lector con IA, en frases y sin marcas de aprobado: la IA solo lee. Muestra lo que
// comparó el servidor (monto, fecha, referencia); nada sobre destinatario ni nota (G-11).
import { StyleSheet, Text, View } from 'react-native';

import type { RespuestaLecturaComprobante } from '../../../api/lectorComprobante';
import {
  filasDeLectura,
  NOTA_PRIVACIDAD_IA,
  NOTA_SOLO_LEE,
  PRESENTACION_SEMAFORO,
  TEXTO_SIN_LECTURA,
} from '../../../pagos/lecturaComprobante';
import { tipografiaV6, v6 } from '../../../tema';
import { Apoyo } from '../Textos';

export function LecturaDelComprobante({ resultado }: { resultado: RespuestaLecturaComprobante }) {
  return (
    <View testID="tarjeta-lectura-ia" accessibilityLiveRegion="polite" style={estilos.caja}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {PRESENTACION_SEMAFORO[resultado.semaforo].titulo}
      </Text>
      {resultado.semaforo === 'SIN_LECTURA' ? (
        <Apoyo>{TEXTO_SIN_LECTURA}</Apoyo>
      ) : (
        filasDeLectura(resultado).map((fila) => <Apoyo key={fila.campo}>{fila.texto}</Apoyo>)
      )}
      <Apoyo>{NOTA_SOLO_LEE}</Apoyo>
      <Apoyo>{NOTA_PRIVACIDAD_IA}</Apoyo>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { gap: 4, padding: 16, borderRadius: 20, backgroundColor: v6.colores.relleno },
  titulo: { ...tipografiaV6.fila, color: v6.colores.tinta },
});
