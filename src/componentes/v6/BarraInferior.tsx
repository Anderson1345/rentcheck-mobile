import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fuentes, tipografiaV6, v6 } from '../../tema';
import { textoInsignia } from '../navegacion/configuracion';
import type { PestanaV6 } from './pestanas';

const c = v6.colores;

interface Props {
  pestanas: readonly PestanaV6[];
  activa: string;
  onSeleccionar: (clave: string) => void;
  /** Contadores por clave (p. ej. { 'pagos-arrendador': 3 }). */
  insignias?: Partial<Record<string, number>>;
}

/** Dibujos con su palabra: la actual a color y con una raya arriba; las demás en gris. */
export function BarraInferior({ pestanas, activa, onSeleccionar, insignias = {} }: Props) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View
      testID="barra-inferior"
      accessibilityRole="tablist"
      style={[estilos.barra, { paddingBottom: bottom + 8 }]}
    >
      {pestanas.map((pestana) => {
        const esActiva = pestana.clave === activa;
        const insignia = textoInsignia(insignias[pestana.clave]);
        return (
          <Pressable
            key={pestana.clave}
            testID={`pestana-${pestana.clave}`}
            accessibilityRole="tab"
            accessibilityState={{ selected: esActiva }}
            accessibilityLabel={insignia ? `${pestana.etiqueta}, ${insignia} pendientes` : pestana.etiqueta}
            onPress={() => onSeleccionar(pestana.clave)}
            style={estilos.pestana}
          >
            {esActiva ? <View testID={`raya-${pestana.clave}`} style={estilos.raya} /> : null}
            <View testID={`icono-${pestana.clave}`} style={estilos.caja}>
              <Image
                accessible={false}
                source={esActiva ? pestana.dibujo : pestana.dibujoGris}
                contentFit="contain"
                style={esActiva ? estilos.dibujoActivo : estilos.dibujo}
              />
              {insignia ? (
                <View testID={`insignia-${pestana.clave}`} style={estilos.insignia}>
                  <Text maxFontSizeMultiplier={1.1} style={estilos.numero}>
                    {insignia}
                  </Text>
                </View>
              ) : null}
            </View>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.85}
              maxFontSizeMultiplier={1.15}
              style={[estilos.texto, esActiva && estilos.textoActivo]}
            >
              {pestana.etiqueta}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const estilos = StyleSheet.create({
  barra: {
    flexDirection: 'row',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: c.separador,
    backgroundColor: c.fondo,
  },
  pestana: { flex: 1, minWidth: 0, minHeight: 62, alignItems: 'center', gap: 1 },
  raya: {
    position: 'absolute',
    top: -7,
    width: 36,
    height: 4,
    borderBottomLeftRadius: 4,
    borderBottomRightRadius: 4,
    backgroundColor: c.tinta,
  },
  caja: { width: 48, height: 42, alignItems: 'center', justifyContent: 'center' },
  dibujo: { width: 35, height: 35 },
  dibujoActivo: { width: 40, height: 40 },
  texto: { ...tipografiaV6.barra, color: c.apoyo },
  textoActivo: { fontFamily: fuentes.extranegrita, color: c.tinta },
  insignia: {
    position: 'absolute',
    top: -2,
    right: -4,
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: c.rojo,
  },
  numero: { fontFamily: fuentes.negrita, fontSize: 14, lineHeight: 18, color: c.sobreTinta },
});
