import { StyleSheet, View, type ViewStyle } from 'react-native';

import { v2 } from '../../tema';
import { Rayado } from './Rayado';

/**
 * Estado que marca el glifo (LEEME §1, «un color = un significado»):
 * - pagado: ámbar (pagado / al día / ocupado);
 * - revision: rayado (en revisión);
 * - sinReportar: solo contorno de tinta (sin reportar / esperado);
 * - mora: ladrillo (mora);
 * - libre: contorno tenue (unidad disponible, sin actividad).
 */
export type EstadoVentana = 'pagado' | 'revision' | 'sinReportar' | 'mora' | 'libre';

/** Medidas del glifo: 12×15 en listas, 10×13 en la barra inferior, 14×18 en encabezados, 22×28 en la elección de rol. */
export const MEDIDAS_VENTANA = {
  lista: { ancho: 12, alto: 15 },
  barra: { ancho: 10, alto: 13 },
  encabezado: { ancho: 14, alto: 18 },
  /** Selector de la elección de rol (Acceso): 22×28. */
  seleccion: { ancho: 22, alto: 28 },
} as const;

export type TamanoVentana = keyof typeof MEDIDAS_VENTANA;

interface Props {
  estado: EstadoVentana;
  tamano?: TamanoVentana;
  /** Brillo ámbar (pestaña activa, ventana recién encendida). Solo tiene efecto con `pagado`. */
  brillo?: boolean;
  /** Si el glifo dice algo por sí solo (sin texto al lado) se lee con este texto; si no, se oculta. */
  accessibilityLabel?: string;
  style?: ViewStyle;
  testID?: string;
}

/** Forma de la ventana: arco arriba (radio ancho/2) y esquinas casi rectas abajo (2). */
export function formaVentana(ancho: number, alto: number): ViewStyle {
  return {
    width: ancho,
    height: alto,
    borderTopLeftRadius: ancho / 2,
    borderTopRightRadius: ancho / 2,
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
  };
}

/**
 * El glifo de ventana: rectángulo con arco arriba que marca el estado de un pago, unidad, contrato o
 * paso en listas, barra inferior y encabezados. El estado siempre se dice también con texto en la fila
 * que lo acompaña; el glifo es el símbolo, no el único aviso.
 */
export function Ventana({
  estado,
  tamano = 'lista',
  brillo = false,
  accessibilityLabel,
  style,
  testID,
}: Props) {
  const { ancho, alto } = MEDIDAS_VENTANA[tamano];
  const forma = formaVentana(ancho, alto);
  const accesible = accessibilityLabel
    ? ({ accessible: true, accessibilityRole: 'image', accessibilityLabel } as const)
    : ({
        accessibilityElementsHidden: true,
        importantForAccessibility: 'no-hide-descendants',
      } as const);

  if (estado === 'revision') {
    return (
      <View {...accesible} testID={testID ?? 'ventana-revision'} style={estilos.fijo}>
        <Rayado style={[forma, style]} />
      </View>
    );
  }
  return (
    <View
      {...accesible}
      testID={testID ?? `ventana-${estado}`}
      style={[estilos.fijo, forma, RELLENO[estado], estado === 'pagado' && brillo && estilos.brillo, style]}
    />
  );
}

const RELLENO: Record<Exclude<EstadoVentana, 'revision'>, ViewStyle> = {
  pagado: { backgroundColor: v2.colores.ambar },
  sinReportar: { borderWidth: v2.medidas.lineaGruesa, borderColor: v2.colores.tinta },
  mora: { backgroundColor: v2.colores.ladrillo },
  libre: { borderWidth: v2.medidas.lineaGruesa, borderColor: v2.colores.contornoSuave },
};

const estilos = StyleSheet.create({
  fijo: { flexShrink: 0 },
  brillo: { boxShadow: v2.brillos.ambar },
});
