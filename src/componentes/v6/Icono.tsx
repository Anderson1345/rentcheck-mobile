import Svg, { Path } from 'react-native-svg';

import { v6 } from '../../tema';
import { type NombreIconoV6, TRAZOS_V6 } from './trazos';

interface Props {
  nombre: NombreIconoV6 | 'sigue';
  tamano?: number;
  color?: string;
}

/** Ícono de línea: solo dentro de botones. `sigue` es la flecha de volver, al revés. */
export function Icono({ nombre, tamano = 22, color = v6.colores.tinta }: Props) {
  const sigue = nombre === 'sigue';
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 256 256">
      <Path
        d={TRAZOS_V6[sigue ? 'atras' : nombre]}
        fill={color}
        transform={sigue ? 'rotate(180 128 128)' : undefined}
      />
    </Svg>
  );
}
