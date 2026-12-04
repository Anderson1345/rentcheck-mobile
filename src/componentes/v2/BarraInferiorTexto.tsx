import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fuentes, v2 } from '../../tema';
import { textoInsignia } from '../navegacion/configuracion';
import { TextoV2 } from './TextoV2';
import { Ventana, type EstadoVentana } from './Ventana';

interface Props {
  pestanas: readonly { clave: string; etiqueta: string }[];
  activa: string;
  onSeleccionar: (clave: string) => void;
  /** Contadores por clave (p. ej. { 'pagos-arrendador': 3 }): se escriben «Pagos · 3». */
  insignias?: Partial<Record<string, number>>;
}

/**
 * Barra inferior v2: palabras con un glifo de ventana encima (10×13). La pestaña activa lleva la ventana
 * ámbar con brillo y el texto en negrita; una pestaña con pendientes, la ventana llena de tinta y el
 * contador en el texto («Pagos · 1»); las demás, la ventana en contorno tenue. Se conecta a Expo Router
 * igual que la barra anterior (ver los layouts de pestañas de cada rol).
 */
export function BarraInferiorTexto({ pestanas, activa, onSeleccionar, insignias = {} }: Props) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      accessibilityRole="tablist"
      style={[
        estilos.barra,
        { height: v2.medidas.barraInferior + bottom, paddingBottom: bottom },
      ]}
    >
      {pestanas.map((pestana) => {
        const esActiva = pestana.clave === activa;
        const insignia = textoInsignia(insignias[pestana.clave]);
        const estado: EstadoVentana = esActiva ? 'pagado' : insignia ? 'sinReportar' : 'libre';
        return (
          <Pressable
            key={pestana.clave}
            accessibilityRole="tab"
            accessibilityState={{ selected: esActiva }}
            accessibilityLabel={
              insignia ? `${pestana.etiqueta}, ${insignia} pendientes` : pestana.etiqueta
            }
            onPress={() => onSeleccionar(pestana.clave)}
            style={estilos.pestana}
          >
            {insignia && !esActiva ? (
              // Pendientes: la ventana va llena de tinta (el contador también se lee en el texto).
              <View testID="ventana-pendiente" style={estilos.pendiente} />
            ) : (
              <Ventana estado={estado} tamano="barra" brillo={esActiva} />
            )}
            <TextoV2
              variante="barra"
              color={esActiva ? v2.colores.tinta : v2.colores.textoTer}
              numberOfLines={1}
              style={esActiva ? estilos.textoActivo : undefined}
            >
              {insignia ? `${pestana.etiqueta} · ${insignia}` : pestana.etiqueta}
            </TextoV2>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    paddingHorizontal: 6,
    backgroundColor: v2.colores.yeso,
    borderTopWidth: 1,
    borderTopColor: v2.colores.lineaFuerte,
  },
  pestana: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: v2.medidas.areaTactilMinima,
  },
  pendiente: {
    width: 10,
    height: 13,
    borderTopLeftRadius: 5,
    borderTopRightRadius: 5,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    backgroundColor: v2.colores.tinta,
  },
  textoActivo: { fontFamily: fuentes.extranegrita },
});
