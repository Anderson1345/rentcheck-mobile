// La referencia de pago del período (P1-B1): valor del servidor, para escribirla en la transferencia.
import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { StyleSheet, View, Text } from 'react-native';

import { BotonTexto } from '../BotonTexto';
import { Cifra } from '../Cifra';
import { estilosInquilino } from './estilos';

export function ReferenciaDelMes({ referencia, nota }: { referencia: string; nota: string }) {
  const [copia, setCopia] = useState<'copiado' | 'error' | null>(null);

  async function copiar() {
    try {
      await Clipboard.setStringAsync(referencia);
      setCopia('copiado');
    } catch {
      setCopia('error');
    }
  }

  return (
    <View testID="referencia-pago" style={estilos.bloque}>
      <View style={estilos.fila}>
        <View style={estilos.flex}>
          <Text style={estilosInquilino.nota}>Referencia de pago</Text>
          <Cifra tamano={16} fuerte selectable>
            {referencia}
          </Cifra>
        </View>
        <BotonTexto
          titulo="Copiar"
          icono="copiar"
          accessibilityLabel="Copiar referencia de pago"
          onPress={() => void copiar()}
        />
      </View>
      <Text style={estilosInquilino.nota}>{nota}</Text>
      {copia ? (
        <Text accessibilityLiveRegion="polite" style={estilosInquilino.nota}>
          {copia === 'copiado' ? 'Referencia copiada' : 'No pudimos copiar la referencia.'}
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  bloque: { gap: 4 },
  fila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  flex: { flex: 1, minWidth: 0 },
});
