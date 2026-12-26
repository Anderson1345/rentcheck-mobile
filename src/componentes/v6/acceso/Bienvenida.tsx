import type { ReactNode } from 'react';
import { Image } from 'expo-image';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fuentes, tipografiaV6, v6 } from '../../../tema';
import { MESA } from '../dibujos';

/** Por debajo de este alto la escena se encoge para que los botones queden a la vista (medida de la maqueta). */
const ALTO_COMODO = 800;
/** Lo que ocupa el nombre de la app, con aire. */
const MARCA = 33;

/** La primera pantalla: la mesa con el contrato y las llaves sobre ámbar y, abajo, el panel con las entradas. */
export function EscenaBienvenida({ children }: { children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const { height, fontScale } = useWindowDimensions();
  const escala = height < ALTO_COMODO ? 0.8 : 1;
  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      style={estilos.pantalla}
      contentContainerStyle={estilos.contenido}
    >
      <View style={[estilos.franja, { minHeight: 330 * escala + top }]}>
        <Text style={[estilos.marca, { marginTop: top + 24 }]}>RentCheck</Text>
        <View
          testID="escena-bienvenida"
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          // Empieza debajo del nombre: en un teléfono bajito la hoja no lo tapa.
          style={[estilos.escena, { top: top + 24 + MARCA * Math.min(fontScale, 1.6) }]}
        >
          <Image source={MESA} contentFit="contain" contentPosition="bottom" style={StyleSheet.absoluteFill} />
        </View>
      </View>
      <View style={[estilos.panel, { paddingBottom: Math.max(bottom, 14) + 4 }]}>{children}</View>
    </ScrollView>
  );
}

export function TituloBienvenida({ titulo }: { titulo: string }) {
  return (
    <View style={estilos.titulos}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Text>
    </View>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: c.fondo },
  contenido: { flexGrow: 1 },
  franja: { flexGrow: 1, overflow: 'hidden', backgroundColor: c.ambar },
  marca: { ...tipografiaV6.seccion, fontSize: 25, lineHeight: 31, paddingHorizontal: 22, color: c.tinta },
  // Pegada abajo y un poco más ancha que la pantalla: el panel la pisa 26.
  escena: { position: 'absolute', left: '-6%', right: '-6%', bottom: 0 },
  panel: {
    marginTop: -26,
    paddingTop: 26,
    paddingHorizontal: v6.medidas.margen,
    gap: 12,
    borderTopLeftRadius: 30,
    borderTopRightRadius: 30,
    backgroundColor: c.fondo,
  },
  titulos: { gap: 8, marginBottom: 6 },
  titulo: { fontFamily: fuentes.extranegrita, fontSize: 36, lineHeight: 38, letterSpacing: -1.2, color: c.tinta },
});
