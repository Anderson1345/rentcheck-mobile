import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useSolapamientoTeclado } from '@/componentes/v2/useSolapamientoTeclado';
import { conAlfa, v5 } from '@/tema';
import { Ceja } from '../Ceja';
import { IconoV5 } from '../iconos/IconoV5';
import { Titular } from '../Titular';

interface Props {
  /** La ceja mono sobre el titular («RentCheck», «Arrendador»). */
  etiqueta?: string;
  /** El titular de la pantalla. */
  titulo?: string;
  /** Qué hace «Atrás»; por defecto, volver a la pantalla anterior. */
  onVolver?: () => void;
  /** Lo que va pegado abajo: la acción principal y su pie. */
  pie?: ReactNode;
  children: ReactNode;
  testID?: string;
}

const ALTO_FRANJA = 150;

/**
 * El marco de Entrar (maqueta v5, capturas 03 y 04): franja de foto arriba con el botón «Atrás», y
 * debajo el panel crema con la ceja, el titular y el contenido de cada pantalla.
 */
export function PantallaAccesoV5({ etiqueta, titulo, onVolver, pie, children, testID }: Props) {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  // En Android la ventana va borde a borde y no se encoge: se mide cuánto tapa el teclado.
  const { ref, solapamiento, alMedir } = useSolapamientoTeclado();
  return (
    <View
      ref={ref}
      collapsable={false}
      onLayout={alMedir}
      testID={testID}
      style={[estilos.pantalla, { paddingBottom: solapamiento }]}
    >
      <StatusBar style="light" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={estilos.contenido}
      >
        <View testID="franja-acceso" style={[estilos.foto, { height: ALTO_FRANJA + top }]}>
          <Image
            source={require('../../../../assets/bienvenida/2.jpg')}
            resizeMode="cover"
            accessible={false}
            style={[StyleSheet.absoluteFill, estilos.imagen]}
          />
          <Pressable
            testID="atras-acceso"
            accessibilityRole="button"
            accessibilityLabel="Atrás"
            onPress={onVolver ?? (() => router.back())}
            style={({ pressed }) => [
              estilos.atras,
              { top: top + 14 },
              pressed && estilos.presionado,
            ]}
          >
            <IconoV5 nombre="atras" tamano={22} color={v5.colores.crema} grosor={2.2} />
          </Pressable>
        </View>
        <View style={[estilos.panel, { paddingBottom: bottom + 30 }]}>
          {etiqueta ? <Ceja>{etiqueta}</Ceja> : null}
          {titulo ? <Titular style={estilos.titulo}>{titulo}</Titular> : null}
          {children}
          {pie ? (
            <View testID="pie-acceso" style={estilos.pie}>
              {pie}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { flexGrow: 1 },
  foto: { backgroundColor: v5.colores.tinta, overflow: 'hidden' },
  imagen: { width: '100%', height: '100%', opacity: 0.85 },
  atras: {
    position: 'absolute',
    left: 14,
    width: v5.medidas.areaTactil,
    height: v5.medidas.areaTactil,
    borderRadius: 16,
    backgroundColor: v5.colores.tinta,
    borderWidth: 1,
    borderColor: conAlfa(v5.colores.crema, 0.25),
    alignItems: 'center',
    justifyContent: 'center',
  },
  presionado: { opacity: 0.7 },
  panel: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 20 },
  titulo: { marginTop: 6, marginBottom: 16 },
  pie: { marginTop: 'auto', paddingTop: 24, gap: 14 },
});
