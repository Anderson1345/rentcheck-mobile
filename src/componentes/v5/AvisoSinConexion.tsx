import type { StyleProp, ViewStyle } from 'react-native';

import { useSinConexion } from '../../consultas/conexion';
import { BarraSinConexion } from './BarraSinConexion';

/**
 * La barra de «sin conexión» de las pantallas principales: solo con datos a la vista (`hayDatos`). Sin
 * datos, la pantalla ya muestra el error con «Reintentar».
 */
export function AvisoSinConexion({
  hayDatos,
  style,
}: {
  hayDatos: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const sinSenal = useSinConexion();
  if (!hayDatos || !sinSenal) return null;
  return (
    <BarraSinConexion
      testID="barra-sin-conexion"
      mensaje="Sin conexión. Ves lo último que se cargó."
      style={style}
    />
  );
}
