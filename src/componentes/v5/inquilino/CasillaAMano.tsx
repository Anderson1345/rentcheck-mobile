// «Escribir los datos yo»: marcada, la foto no pasa por el lector con IA.
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { v5 } from '../../../tema';
import { IconoV5 } from '../iconos/IconoV5';
import { estilosInquilino } from './estilos';

export function CasillaAMano({
  marcada,
  deshabilitada,
  onCambiar,
}: {
  marcada: boolean;
  deshabilitada: boolean;
  onCambiar: (marcada: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel="Escribir los datos yo"
      accessibilityState={{ checked: marcada, disabled: deshabilitada }}
      disabled={deshabilitada}
      onPress={() => onCambiar(!marcada)}
      style={estilos.fila}
    >
      <View style={[estilos.caja, marcada && estilos.marcada]}>
        {marcada ? <IconoV5 nombre="aprobar" tamano={16} color={v5.colores.crema} /> : null}
      </View>
      <View style={estilos.textos}>
        <Text style={estilosInquilino.fuerte}>Escribir los datos yo</Text>
        <Text style={estilosInquilino.nota}>Así la foto no pasa por el lector con IA.</Text>
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: v5.medidas.areaTactil,
  },
  caja: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: v5.colores.tinta,
    alignItems: 'center',
    justifyContent: 'center',
  },
  marcada: { backgroundColor: v5.colores.tinta },
  textos: { flex: 1, minWidth: 0, gap: 2 },
});
