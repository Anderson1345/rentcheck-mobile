import type { StyleProp, ViewStyle } from 'react-native';

import { useSinConexion } from '../../consultas/conexion';
import { BarraSinConexion } from './BarraSinConexion';
import { useBloque } from './MarcoConexion';

/**
 * Le dice a la pantalla que ya hay algo a la vista (`hayDatos`): entonces la conexión se cuenta en una barra fina de
 * arriba y no en lugar del contenido. La barra la dibuja Pantalla; fuera de una, sale aquí mismo.
 */
export function AvisoSinConexion({
  hayDatos,
  style,
}: {
  hayDatos: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const sinSenal = useSinConexion();
  const ve = useBloque(hayDatos ? { clase: 'datos' } : null);
  if (ve !== null || !hayDatos || !sinSenal) return null;
  return (
    <BarraSinConexion
      testID="barra-sin-conexion"
      mensaje="Sin conexión. Ves lo último que se cargó."
      style={style}
    />
  );
}
