import { type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { fuentes, v2, v5 } from '../../tema';
import { Ventana } from '../v2/Ventana';
import { BotonTexto } from './BotonTexto';

interface Props {
  /** La frase concreta («No hay comprobantes por revisar»). */
  titulo: string;
  detalle?: string;
  accion?: { titulo: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Nada que mostrar: una ventana punteada, qué pasa y, si sirve, qué hacer. */
export function EstadoVacio({ titulo, detalle, accion, style, testID }: Props) {
  return (
    <View testID={testID} style={[estilos.caja, style]}>
      <Ventana estado="fuera" tamano="libro" />
      <View style={estilos.textos}>
        <Text style={estilos.titulo}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
        {accion ? (
          <BotonTexto
            titulo={accion.titulo}
            icono="flecha"
            iconoAlFinal
            onPress={accion.onPress}
          />
        ) : null}
      </View>
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: { flexDirection: 'row', gap: 14, paddingVertical: 16 },
  textos: { flex: 1, minWidth: 0, gap: 4 },
  titulo: {
    fontFamily: v2.fuentes.tituloFuerte,
    fontSize: 19,
    letterSpacing: -0.4,
    color: v5.colores.tinta,
  },
  detalle: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
});
