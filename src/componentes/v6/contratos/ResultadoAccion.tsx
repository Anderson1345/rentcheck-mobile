import { useRouter } from 'expo-router';
import { type ReactNode, useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { tipografiaV6, v6 } from '../../../tema';
import { Boton } from '../Boton';
import { Dibujo } from '../Dibujo';
import type { NombreDibujo } from '../dibujos';
import { Cuerpo } from '../Textos';
import { vibrarExito } from '../vibrar';

/** Cómo quedó un cambio o un envío (v6, pantallas 51, 72 y 83): solo lo que respondió el servidor, y volver al contrato. */
export function ResultadoAccion({
  dibujo,
  titulo,
  children,
  acciones,
}: {
  dibujo: NombreDibujo;
  titulo: string;
  children?: ReactNode;
  /** En vez de «Volver al contrato». */
  acciones?: ReactNode;
}) {
  const router = useRouter();
  const { top, bottom } = useSafeAreaInsets();
  useEffect(vibrarExito, []);
  return (
    <View testID="resultado-accion" style={estilos.pantalla}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[estilos.contenido, { paddingTop: top + 24 }]}
      >
        <Dibujo nombre={dibujo} tamano={210} />
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={estilos.titulo}>
          {titulo}
        </Text>
        {children ? <View style={estilos.detalle}>{children}</View> : null}
      </ScrollView>
      <View style={[estilos.pie, { paddingBottom: Math.max(bottom, 14) + 4 }]}>
        {acciones ?? <Boton titulo="Volver al contrato" onPress={() => router.back()} />}
      </View>
    </View>
  );
}

export function LineaResultado({ children }: { children: string }) {
  return <Cuerpo style={estilos.linea}>{children}</Cuerpo>;
}

const estilos = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: v6.colores.menta },
  contenido: {
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  titulo: { ...tipografiaV6.titulo, textAlign: 'center', color: v6.colores.tinta },
  // Todo el ancho: un aviso o una fila centrados se quedarían sin espacio para su texto.
  detalle: { alignSelf: 'stretch', gap: 10 },
  linea: { textAlign: 'center' },
  pie: {
    gap: 8,
    paddingTop: 12,
    paddingHorizontal: v6.medidas.margen,
    backgroundColor: v6.colores.fondo,
  },
});
