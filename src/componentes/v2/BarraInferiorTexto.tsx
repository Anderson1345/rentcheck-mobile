import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fuentes, v5 } from '../../tema';
import { textoInsignia } from '../navegacion/configuracion';
import { IconoV5, type NombreIconoV5 } from '../v5/iconos/IconoV5';

interface Props {
  pestanas: readonly { clave: string; etiqueta: string; icono?: NombreIconoV5 }[];
  activa: string;
  onSeleccionar: (clave: string) => void;
  /** Contadores por clave (p. ej. { 'pagos-arrendador': 3 }). */
  insignias?: Partial<Record<string, number>>;
}

/**
 * Barra inferior v5: fondo tinta, icono y palabra por pestaña; la actual va en píldora ámbar y las que
 * tienen pendientes llevan un contador sobre el icono. Se conecta a Expo Router igual que antes (ver los
 * layouts de pestañas de cada rol); las pestañas v5 están en componentes/v5/pestanas.
 */
export function BarraInferiorTexto({ pestanas, activa, onSeleccionar, insignias = {} }: Props) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      testID="barra-inferior"
      accessibilityRole="tablist"
      style={[estilos.barra, { height: v5.medidas.barraInferior + bottom, paddingBottom: bottom }]}
    >
      {pestanas.map((pestana) => {
        const esActiva = pestana.clave === activa;
        const insignia = textoInsignia(insignias[pestana.clave]);
        const color = esActiva ? v5.colores.tinta : v5.colores.navTexto;
        return (
          <Pressable
            key={pestana.clave}
            testID={`pestana-${pestana.clave}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: esActiva }}
            accessibilityLabel={
              insignia ? `${pestana.etiqueta}, ${insignia} pendientes` : pestana.etiqueta
            }
            onPress={() => onSeleccionar(pestana.clave)}
            style={estilos.pestana}
          >
            <View
              testID={`pildora-${pestana.clave}`}
              style={[estilos.pildora, esActiva && estilos.pildoraActiva]}
            >
              <View>
                {pestana.icono ? (
                  <View testID={`icono-${pestana.clave}`}>
                    <IconoV5 nombre={pestana.icono} color={color} />
                  </View>
                ) : null}
                {insignia ? (
                  <View testID={`insignia-${pestana.clave}`} style={estilos.insignia}>
                    <Text maxFontSizeMultiplier={1.2} style={estilos.numero}>
                      {insignia}
                    </Text>
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                maxFontSizeMultiplier={1.3}
                style={[estilos.texto, { color }]}
              >
                {pestana.etiqueta}
              </Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingTop: 8,
    paddingHorizontal: 4,
    backgroundColor: v5.colores.tinta,
  },
  pestana: { flex: 1, minWidth: 0, minHeight: 56, alignItems: 'center' },
  pildora: {
    width: '100%',
    maxWidth: 72,
    minHeight: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pildoraActiva: { backgroundColor: v5.colores.ambar },
  texto: { fontFamily: fuentes.negrita, fontSize: 12 },
  insignia: {
    position: 'absolute',
    top: -6,
    right: -11,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v5.colores.insignia,
  },
  // Número en tinta y no en blanco: sobre #E36A3C el blanco no llega a 4,5:1 (LEEME §1.4).
  numero: { fontFamily: fuentes.extranegrita, fontSize: 11, color: v5.colores.tinta },
});
