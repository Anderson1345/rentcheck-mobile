import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';
import { type ClaseVentana, TEXTO_VENTANA, VentanaMes } from '../Escena';
import { useEspacioJusto } from '../useEspacioJusto';

export interface MesEnVentana {
  clave: string;
  /** «octubre», o «octubre 2025» si hace falta el año. */
  nombre: string;
  clase: ClaseVentana;
}

interface Props {
  meses: readonly MesEnVentana[];
  /** Con `onElegir`, cada mes es un botón que cambia lo que se ve debajo del edificio. */
  elegido?: string;
  onElegir?: (clave: string) => void;
  /** Cómo se dice cada estado; el inquilino lo lee en segunda persona. */
  textos?: Record<ClaseVentana, string>;
}

/** Los meses en ventanas de tres en fila (dos si la letra es grande), con su nombre debajo. El mes elegido lleva su nombre en ámbar. */
export function VentanasGrandes({
  meses,
  elegido,
  onElegir,
  textos = TEXTO_VENTANA,
}: Props) {
  const ancho = useEspacioJusto() ? estilos.dosPorFila : null;
  return (
    <View testID="ventanas-grandes" style={estilos.grilla}>
      {meses.map((m) => {
        const sel = m.clave === elegido;
        const contenido = (
          <>
            <VentanaMes clase={m.clase} alto={92} />
            <View style={[estilos.nombre, sel && estilos.nombreElegido]}>
              <Text
                maxFontSizeMultiplier={1.3}
                style={[estilos.texto, sel && { color: v6.colores.tinta }]}
              >
                {m.nombre}
              </Text>
            </View>
          </>
        );
        const etiqueta = `${m.nombre}: ${textos[m.clase]}`;
        return onElegir ? (
          <Pressable
            key={m.clave}
            testID={`mes-${m.clave}`}
            accessibilityRole="button"
            accessibilityLabel={etiqueta}
            accessibilityState={{ selected: sel }}
            onPress={() => onElegir(m.clave)}
            style={({ pressed }) => [estilos.mes, ancho, pressed && estilos.presionado]}
          >
            {contenido}
          </Pressable>
        ) : (
          <View key={m.clave} accessible accessibilityLabel={etiqueta} style={[estilos.mes, ancho]}>
            {contenido}
          </View>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  grilla: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    rowGap: 14,
    paddingHorizontal: 8,
    paddingTop: 8,
    paddingBottom: 18,
  },
  mes: { width: '33.33%', alignItems: 'center', gap: 6 },
  dosPorFila: { width: '50%' },
  presionado: { opacity: 0.7 },
  nombre: { borderRadius: 8, paddingHorizontal: 6, paddingVertical: 2 },
  nombreElegido: { backgroundColor: v6.colores.ambar },
  texto: {
    ...tipografiaV6.apoyo,
    lineHeight: 20,
    fontFamily: tipografiaV6.etiqueta.fontFamily,
    textAlign: 'center',
    color: v6.colores.sobreTinta,
  },
});
