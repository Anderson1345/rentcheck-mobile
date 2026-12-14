import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Image, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { v5 } from '@/tema';
import { BotonTexto } from '../BotonTexto';
import { Ceja } from '../Ceja';

interface Props {
  /** Etiqueta mono a la derecha de «← Atrás» («Paso 1 de 2», «Arrendador»). */
  etiqueta?: string;
  /** Qué hace «← Atrás»; por defecto, volver a la pantalla anterior. */
  onVolver?: () => void;
  /** Sin «← Atrás» (la bienvenida). */
  sinVolver?: boolean;
  /** Lo que va pegado abajo: la acción principal y su pie. */
  pie?: ReactNode;
  children: ReactNode;
  testID?: string;
}

export function PantallaAccesoV5({ etiqueta, onVolver, sinVolver = false, pie, children, testID }: Props) {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <View testID={testID} style={estilos.pantalla}>
      <StatusBar style="light" />
      <ScrollView
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          estilos.contenido,
          { paddingBottom: bottom + 24 },
        ]}
      >
        {sinVolver ? null : (
          <>
            <View style={[estilos.foto, { paddingTop: top + 10 }]}>
              <Image source={require('../../../../assets/bienvenida/2.jpg')} resizeMode="cover"
                accessible={false} style={StyleSheet.absoluteFill} />
              <View style={estilos.volver}>
                <BotonTexto titulo="Atrás" icono="atras" color={v5.colores.crema}
                  onPress={onVolver ?? (() => router.back())} />
              </View>
            </View>
            {etiqueta ? <Ceja>{etiqueta}</Ceja> : null}
          </>
        )}
        {children}
        {pie ? <View testID="pie-acceso" style={estilos.pie}>
            {pie}
          </View> : null}
      </ScrollView>
    </View>
  );
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { flexGrow: 1, paddingHorizontal: 24 },
  foto: {
    minHeight: 132, marginHorizontal: -24, marginBottom: 18,
    backgroundColor: v5.colores.tinta, paddingHorizontal: 16,
  },
  volver: { alignSelf: 'flex-start', backgroundColor: v5.colores.tinta, borderRadius: 14, paddingHorizontal: 12 },
  pie: { marginTop: 'auto', paddingTop: 24, gap: 14 },
});
