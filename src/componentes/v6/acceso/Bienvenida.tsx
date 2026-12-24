import type { ReactNode } from 'react';
import { Image } from 'expo-image';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fuentes, tipografiaV6, v6 } from '../../../tema';
import { DIBUJOS } from '../dibujos';

/** Por debajo de este alto la escena se encoge para que los botones queden a la vista (medida de la maqueta). */
const ALTO_COMODO = 800;

/** La primera pantalla: tres lugares para arrendar sobre ámbar y, abajo, el panel con las entradas. */
export function EscenaBienvenida({ children }: { children: ReactNode }) {
  const { top, bottom } = useSafeAreaInsets();
  const { height } = useWindowDimensions();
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
          style={[estilos.escena, { transform: [{ scale: escala }] }]}
        >
          <Image source={DIBUJOS.edificio} contentFit="contain" style={estilos.edificio} />
          <Image source={DIBUJOS.casa} contentFit="contain" style={estilos.casa} />
          <Image source={DIBUJOS.local} contentFit="contain" style={estilos.local} />
        </View>
      </View>
      <View style={[estilos.panel, { paddingBottom: Math.max(bottom, 14) + 4 }]}>{children}</View>
    </ScrollView>
  );
}

export function TituloBienvenida({ titulo, bajada }: { titulo: string; bajada: string }) {
  return (
    <View style={estilos.titulos}>
      <Text accessibilityRole="header" style={estilos.titulo}>
        {titulo}
      </Text>
      <Text style={estilos.bajada}>{bajada}</Text>
    </View>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: c.fondo },
  contenido: { flexGrow: 1 },
  franja: { flexGrow: 1, overflow: 'hidden', backgroundColor: c.ambar },
  marca: { ...tipografiaV6.seccion, fontSize: 25, lineHeight: 31, paddingHorizontal: 22, color: c.tinta },
  // Pegada abajo: el panel la pisa 26 y tapa los andenes.
  escena: {
    position: 'absolute',
    left: '50%',
    bottom: 0,
    width: 360,
    height: 350,
    marginLeft: -180,
    transformOrigin: 'bottom',
  },
  edificio: { position: 'absolute', left: 86, top: 0, width: 196, height: 196 },
  casa: { position: 'absolute', left: -30, top: 158, width: 214, height: 214 },
  local: { position: 'absolute', right: -40, top: 176, width: 222, height: 222 },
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
  bajada: { ...tipografiaV6.cuerpo, color: c.apoyo },
});
