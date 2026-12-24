import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { v6 } from '../../tema';

/** Lo que escribió una persona, en su burbuja. `propia`: lo que escribiste tú en el asistente, a la derecha. */
export function Burbuja({
  children,
  propia = false,
  testID,
}: {
  children: ReactNode;
  propia?: boolean;
  testID?: string;
}) {
  return (
    <View testID={testID} style={[estilos.burbuja, propia && estilos.propia]}>
      {children}
    </View>
  );
}

const estilos = StyleSheet.create({
  burbuja: {
    gap: 2,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 24,
    borderBottomLeftRadius: 6,
    backgroundColor: v6.colores.relleno,
  },
  propia: {
    alignSelf: 'flex-end',
    maxWidth: '86%',
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 6,
    backgroundColor: v6.colores.ambar,
  },
});
