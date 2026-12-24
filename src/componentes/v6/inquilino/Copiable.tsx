import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Text } from 'react-native';

import { tipografiaV6, v6 } from '../../../tema';
import { Boton } from '../Boton';
import { Grupo } from '../Pantalla';
import { Apoyo } from '../Textos';

interface Props {
  /** El dato tal como lo da el servidor. Aquí no se guarda ni se registra. */
  texto: string;
  nota?: string;
  /** Grande (la referencia) o en texto corrido (los datos de recaudo). */
  grande?: boolean;
  boton: string;
  accessibilityLabel: string;
  copiado: string;
  error: string;
  testID: string;
}

/** Un dato para copiar: se lee completo y debajo su botón. */
export function Copiable({
  texto,
  nota,
  grande = false,
  boton,
  accessibilityLabel,
  copiado,
  error,
  testID,
}: Props) {
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);

  async function copiar() {
    try {
      await Clipboard.setStringAsync(texto);
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }

  return (
    <Grupo testID={testID}>
      <Text
        selectable
        style={[
          grande ? tipografiaV6.pendiente : tipografiaV6.dato,
          { color: v6.colores.tinta },
        ]}
      >
        {texto}
      </Text>
      {nota ? <Apoyo>{nota}</Apoyo> : null}
      <Boton
        variante="secundario"
        icono={copia === 'copiado' ? 'visto' : 'copiar'}
        titulo={boton}
        accessibilityLabel={accessibilityLabel}
        onPress={() => void copiar()}
      />
      {copia ? (
        <Apoyo accessibilityLiveRegion="polite">{copia === 'copiado' ? copiado : error}</Apoyo>
      ) : null}
    </Grupo>
  );
}
