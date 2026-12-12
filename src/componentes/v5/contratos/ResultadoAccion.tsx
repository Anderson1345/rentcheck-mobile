import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fuentes, v5 } from '../../../tema';
import { Boton } from '../Boton';
import { Papel } from '../Papel';
import { Sello } from '../Sello';
import { Titular } from '../Titular';

/** El cierre de una acción: solo lo que respondió el servidor. Con `sello`, cae REGISTRADO. */
export function ResultadoAccion({
  titulo,
  sello = false,
  children,
}: {
  titulo: string;
  sello?: boolean;
  children?: ReactNode;
}) {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  return (
    <ScrollView
      style={estilos.pantalla}
      contentContainerStyle={[
        estilos.contenido,
        { paddingTop: top + 32, paddingBottom: bottom + 24 },
      ]}
    >
      <Papel>
        <View style={estilos.papel}>
          {sello ? <Sello tipo="registrado" animar /> : null}
          <Titular tamano={28}>{titulo}</Titular>
          {children}
        </View>
      </Papel>
      <Boton titulo="Volver al contrato" onPress={() => router.back()} />
    </ScrollView>
  );
}

export function LineaResultado({ children }: { children: string }) {
  return <Text style={estilos.texto}>{children}</Text>;
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v5.colores.crema },
  contenido: { paddingHorizontal: 22, gap: 24 },
  papel: { gap: 12 },
  texto: { fontFamily: fuentes.media, fontSize: 15, lineHeight: 22, color: v5.colores.texto },
});
