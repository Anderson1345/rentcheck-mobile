import { StyleSheet } from 'react-native';

import type { StyleProp, ViewStyle } from 'react-native';
import { Boton as BotonV6, type PropsBotonV6, type VarianteBotonV6 } from '../v6/Boton';
import type { NombreIconoV5 } from './iconos/IconoV5';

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

const VARIANTE: Record<VarianteBoton, VarianteBotonV6> = {
  tinta: 'principal',
  ambar: 'principal',
  linea: 'secundario',
  ladrillo: 'rojo',
};

const ICONO: Partial<Record<NombreIconoV5, PropsBotonV6['icono']>> = {
  anadir: 'mas',
  aprobar: 'visto',
  atras: 'atras',
  compartir: 'compartir',
  copiar: 'copiar',
  descarga: 'descargar',
};

/** El botón de la v6 con los nombres de la v5, para las pantallas que aún no se migran (se borra en F8). */
export function Boton({ variante = 'tinta', icono, style, ...resto }: Props) {
  return (
    <BotonV6
      {...resto}
      variante={VARIANTE[variante]}
      icono={(icono && ICONO[icono]) ?? 'sigue'}
      compacto={StyleSheet.flatten(style)?.flex !== undefined}
      style={style}
    />
  );
}
