// El marco de Reportar pago: barra fija arriba (de qué mes es y para quién), contenido que se desplaza y
// pie fijo. El teclado nunca tapa el pie ni los campos: se mide cuánto cubre y se aplica como relleno.
import { Stack } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { v5 } from '../../../tema';
import { useSolapamientoTeclado } from '../../v2/useSolapamientoTeclado';
import { IconoV5 } from '../iconos/IconoV5';
import { estilosInquilino } from './estilos';

interface Props {
  titulo: string;
  subtitulo?: string | null;
  onCerrar: () => void;
  pie?: ReactNode;
  children: ReactNode;
}

export function MarcoReporte({ titulo, subtitulo, onCerrar, pie, children }: Props) {
  const { top, bottom } = useSafeAreaInsets();
  const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
  return (
    <View
      ref={ref}
      onLayout={alMedir}
      collapsable={false}
      style={[estilos.pantalla, { paddingBottom: solapamiento }]}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View testID="barra-comprobante" style={[estilos.barra, { paddingTop: top + 8 }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cancelar y volver"
          onPress={onCerrar}
          style={estilos.cerrar}
        >
          <IconoV5 nombre="atras" grosor={2.2} />
        </Pressable>
        <View style={estilos.textos}>
          <Text accessibilityRole="header" style={estilosInquilino.fuerte}>
            {titulo}
          </Text>
          {subtitulo ? <Text style={estilosInquilino.nota}>{subtitulo}</Text> : null}
        </View>
      </View>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[estilos.contenido, !pie && { paddingBottom: bottom + 24 }]}
      >
        {children}
      </ScrollView>
      {pie ? (
        <View testID="accion-fija" style={[estilos.pie, { paddingBottom: Math.max(bottom, 14) }]}>
          {pie}
        </View>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  barra: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: v5.colores.divisor,
  },
  cerrar: {
    width: v5.medidas.areaTactil,
    height: v5.medidas.areaTactil,
    alignItems: 'center',
    justifyContent: 'center',
  },
  textos: { flex: 1, minWidth: 0 },
  contenido: { flexGrow: 1, gap: 16, padding: 22 },
  pie: {
    gap: 10,
    paddingHorizontal: 22,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: v5.colores.divisor,
  },
});
