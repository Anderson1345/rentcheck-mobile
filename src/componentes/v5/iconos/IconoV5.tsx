import Svg, { Path } from 'react-native-svg';

import { v5 } from '../../../tema';
import { Icono, type NombreIcono } from '../../iconos/Icono';
import { TRAZOS_V5 } from './trazosV5';

/** Un icono nuevo de la v5 o cualquiera de los que ya existían. */
export type NombreIconoV5 = keyof typeof TRAZOS_V5 | NombreIcono;

interface Props {
  nombre: NombreIconoV5;
  tamano?: number;
  color?: string;
  grosor?: number;
}

const esDeV5 = (nombre: NombreIconoV5): nombre is keyof typeof TRAZOS_V5 => nombre in TRAZOS_V5;

export function IconoV5({ nombre, tamano = 22, color = v5.colores.tinta, grosor = 1.9 }: Props) {
  if (!esDeV5(nombre)) {
    return <Icono nombre={nombre} tamano={tamano} color={color} grosor={grosor} />;
  }
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 24 24" fill="none">
      {TRAZOS_V5[nombre].map((d) => (
        <Path
          key={d}
          d={d}
          stroke={color}
          strokeWidth={grosor}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </Svg>
  );
}
