import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { fuentes, v5 } from '../../tema';
import { Cifra } from './Cifra';

interface Props {
  etiqueta: string;
  /** Texto; las cifras, montos y fechas llevan `cifra`. */
  valor: string;
  cifra?: boolean;
  /** Debajo del valor (una acción o una aclaración). */
  children?: ReactNode;
}

/** Un dato en una fila con divisor: etiqueta arriba y valor debajo (nunca se corta con letra grande). */
export function FilaDato({ etiqueta, valor, cifra = false, children }: Props) {
  return (
    <View style={estilos.fila}>
      <Text style={estilos.etiqueta}>{etiqueta}</Text>
      {cifra ? (
        <Cifra tamano={16} fuerte>
          {valor}
        </Cifra>
      ) : (
        <Text style={estilos.valor}>{valor}</Text>
      )}
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: {
    paddingVertical: 12,
    gap: 3,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
  etiqueta: { fontFamily: fuentes.media, fontSize: 14, color: v5.colores.texto },
  valor: { fontFamily: fuentes.negrita, fontSize: 16, lineHeight: 22, color: v5.colores.tinta },
});
