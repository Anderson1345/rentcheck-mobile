import { useEffect, useRef, useState } from 'react';
import type { TextStyle } from 'react-native';

import { centavosAPesosTexto } from '../../utilidades/dinero';
import { TextoV2, type VarianteTextoV2 } from './TextoV2';
import { useReducirMovimiento } from './useReducirMovimiento';

const PASO_MS = 40;

interface Props {
  /** El valor final, en centavos enteros. */
  centavos: number;
  /** Duración del conteo (~1,1 s en el diseño). */
  duracionMs?: number;
  variante?: VarianteTextoV2;
  color?: string;
  style?: TextStyle;
  /** Cómo se escribe el valor; por defecto, pesos completos («$ 5.850.000»). */
  formato?: (centavos: number) => string;
  testID?: string;
}

/**
 * La cifra protagonista: cuenta desde cero hasta su valor (con frenado al final) al aparecer y, si el
 * valor cambia después, continúa desde donde estaba. Con «reducir movimiento» muestra el valor final de
 * una vez. El lector de pantalla lee siempre el valor final, nunca los números intermedios.
 */
export function CifraAnimada({
  centavos,
  duracionMs = 1100,
  variante = 'cifra',
  color,
  style,
  formato = centavosAPesosTexto,
  testID = 'cifra-animada',
}: Props) {
  const reducir = useReducirMovimiento();
  const [contado, setContado] = useState(0);
  // El último valor mostrado: un cambio posterior arranca desde ahí y no desde cero.
  const ultimo = useRef(0);

  useEffect(() => {
    if (reducir) return undefined;
    const desde = ultimo.current;
    const inicio = Date.now();
    const id = setInterval(() => {
      const avance = Math.min(1, (Date.now() - inicio) / duracionMs);
      const valor = Math.round(desde + (centavos - desde) * (1 - Math.pow(1 - avance, 3)));
      ultimo.current = valor;
      setContado(valor);
      if (avance >= 1) clearInterval(id);
    }, PASO_MS);
    return () => clearInterval(id);
  }, [centavos, duracionMs, reducir]);

  return (
    <TextoV2
      testID={testID}
      variante={variante}
      cifras
      color={color}
      style={style}
      accessibilityLabel={formato(centavos)}
      numberOfLines={1}
      adjustsFontSizeToFit
    >
      {formato(reducir ? centavos : contado)}
    </TextoV2>
  );
}
