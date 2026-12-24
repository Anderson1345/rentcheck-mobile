import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { v6 } from '../../tema';

/** Lo que escribió una persona, en su burbuja. */
export function Burbuja({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <View testID={testID} style={estilos.burbuja}>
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
});
