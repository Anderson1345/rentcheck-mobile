// Las cifras de «Mis pagos», en fila. Cada una sale solo si su dato existe; la etiqueta dice de dónde sale.
import { StyleSheet, View } from 'react-native';

import { v5 } from '../../../tema';
import { Ceja } from '../Ceja';
import { Cifra } from '../Cifra';

export interface CifraDePagos {
  etiqueta: string;
  valor: string;
}

export function CifrasDePagos({ cifras }: { cifras: readonly CifraDePagos[] }) {
  if (cifras.length === 0) return null;
  return (
    <View style={estilos.fila}>
      {cifras.map((c) => (
        <View key={c.etiqueta} accessible accessibilityLabel={`${c.etiqueta}: ${c.valor}`}>
          <Ceja>{c.etiqueta}</Ceja>
          <Cifra tamano={19} fuerte>
            {c.valor}
          </Cifra>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 22,
    rowGap: 12,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: v5.colores.divisor,
  },
});
