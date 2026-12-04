import { useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { v2 } from '../../../tema';
import { TextoV2 } from '../TextoV2';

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

/**
 * Marco de las pantallas de Acceso (sistema v2): fondo tinta, «← Atrás» y una etiqueta mono arriba,
 * el contenido en un ScrollView que respeta el teclado y el pie (acción principal) pegado abajo.
 */
export function PantallaAcceso({ etiqueta, onVolver, sinVolver = false, pie, children, testID }: Props) {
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
          { paddingTop: top + 14, paddingBottom: bottom + 24 },
        ]}
      >
        {sinVolver ? null : (
          <View style={estilos.barra}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Atrás"
              onPress={onVolver ?? (() => router.back())}
              hitSlop={8}
              style={estilos.atras}
            >
              <TextoV2 variante="enlace" color={v2.acceso.textoSec}>
                ← Atrás
              </TextoV2>
            </Pressable>
            {etiqueta ? (
              <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.acceso.textoTer}>
                {etiqueta}
              </TextoV2>
            ) : null}
          </View>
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
  pantalla: { flex: 1, backgroundColor: v2.colores.tinta },
  contenido: { flexGrow: 1, paddingHorizontal: 24 },
  barra: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  atras: { minHeight: 48, justifyContent: 'center' },
  pie: { marginTop: 'auto', paddingTop: 24, gap: 14 },
});
