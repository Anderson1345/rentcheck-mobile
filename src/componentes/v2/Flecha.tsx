import Svg, { Path } from 'react-native-svg';

/** Flecha → de las acciones principales (22 × 22, trazo redondeado). */
export function Flecha({ color, tamano = 22 }: { color: string; tamano?: number }) {
  return (
    <Svg width={tamano} height={tamano} viewBox="0 0 22 22" fill="none" accessibilityElementsHidden>
      <Path
        d="M4 11h13M12 5l6 6-6 6"
        stroke={color}
        strokeWidth={2.2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}
