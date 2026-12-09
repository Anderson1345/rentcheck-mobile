import {
  ActivityIndicator,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

import { fuentes, v5 } from '../../tema';
import { useReducirMovimiento } from '../v2/useReducirMovimiento';
import { IconoV5, type NombreIconoV5 } from './iconos/IconoV5';

/** tinta: la acción principal; ambar: la del inquilino; linea: secundaria; ladrillo: efecto legal. */
export type VarianteBoton = 'tinta' | 'ambar' | 'linea' | 'ladrillo';

interface Props {
  titulo: string;
  onPress: () => void;
  variante?: VarianteBoton;
  cargando?: boolean;
  /** Qué está pasando («Aprobando…»). */
  tituloCargando?: string;
  deshabilitado?: boolean;
  icono?: NombreIconoV5;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function Boton({
  titulo,
  onPress,
  variante = 'tinta',
  cargando = false,
  tituloCargando,
  deshabilitado = false,
  icono,
  accessibilityLabel,
  style,
  testID,
}: Props) {
  const reducir = useReducirMovimiento();
  const inactivo = cargando || deshabilitado;
  const texto = cargando ? (tituloCargando ?? titulo) : titulo;
  const color = COLOR_TEXTO[variante];
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={cargando ? texto : (accessibilityLabel ?? titulo)}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.base,
        VARIANTES[variante],
        pressed && estilos.presionado,
        cargando && estilos.cargando,
        deshabilitado && estilos.deshabilitado,
        style,
      ]}
    >
      {cargando && !reducir ? (
        <ActivityIndicator
          size="small"
          color={variante === 'tinta' ? v5.colores.ambar : (color.color as string)}
        />
      ) : null}
      {!cargando && icono ? (
        <IconoV5 nombre={icono} tamano={18} color={color.color as string} />
      ) : null}
      <Text style={[estilos.texto, color]}>{texto}</Text>
    </Pressable>
  );
}

const VARIANTES: Record<VarianteBoton, ViewStyle> = {
  tinta: { backgroundColor: v5.colores.tinta },
  ambar: { backgroundColor: v5.colores.ambar },
  linea: { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: v5.colores.tinta },
  ladrillo: { backgroundColor: v5.colores.ladrillo },
};

const COLOR_TEXTO: Record<VarianteBoton, TextStyle> = {
  tinta: { color: v5.colores.crema },
  ambar: { color: v5.colores.tinta },
  linea: { color: v5.colores.tinta },
  ladrillo: { color: v5.colores.sobreLadrillo },
};

const estilos = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: v5.medidas.boton,
    borderRadius: v5.medidas.radioBoton,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  presionado: { transform: [{ scale: 0.98 }] },
  cargando: { opacity: 0.8 },
  deshabilitado: { opacity: 0.45 },
  texto: { flexShrink: 1, fontFamily: fuentes.extranegrita, fontSize: 16, textAlign: 'center' },
});
