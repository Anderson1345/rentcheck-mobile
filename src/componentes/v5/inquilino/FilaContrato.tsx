// La fila del contrato, hacia «Mi contrato».
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { v5 } from '../../../tema';
import { formatearFechaLarga } from '../../../utilidades/fechas';
import { IconoV5 } from '../iconos/IconoV5';
import { estilosInquilino } from './estilos';

export function FilaContrato({ contratoId, fechaFin }: { contratoId: string; fechaFin: string }) {
  const router = useRouter();
  const texto = `Contrato hasta el ${formatearFechaLarga(fechaFin)}`;
  return (
    <View style={estilosInquilino.seccion}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={texto}
        onPress={() => router.push({ pathname: '/mi-contrato/[id]', params: { id: contratoId } })}
        style={estilos.fila}
      >
        <IconoV5 nombre="documento" tamano={20} />
        <Text style={[estilosInquilino.fuerte, estilos.flex]}>{texto}</Text>
        <IconoV5 nombre="adelante" tamano={18} />
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 64,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: v5.colores.divisor,
  },
  flex: { flex: 1, minWidth: 0 },
});
