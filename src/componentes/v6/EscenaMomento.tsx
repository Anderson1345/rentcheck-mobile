import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { type TemaV6, tipografiaV6, v6 } from '../../tema';
import { Barra, type PropsBarra, useArriba } from './Cabeceras';
import { ESCENAS, type NombreEscena } from './dibujos';

interface Props extends PropsBarra {
  tema: TemaV6;
  escena: NombreEscena;
  titulo: string;
  /** Una sola línea: quién, cuánto o hasta cuándo. */
  bajada?: string;
  /** Va antes de la bajada, en rojo y en palabras («Urgente»). */
  urgente?: string;
  /** Hasta dos botones. */
  children?: ReactNode;
  testID?: string;
}

/** Lo primero que hay que saber: los objetos de ese momento sobre su color, qué pasa y qué hacer. */
export function EscenaMomento({ tema, escena, titulo, bajada, urgente, children, testID, ...barra }: Props) {
  const paddingTop = useArriba();
  return (
    <View testID={testID} style={[estilos.banda, { paddingTop, backgroundColor: v6.colores[tema] }]}>
      <Barra {...barra} sobreColor />
      <Image
        testID={`escena-${escena}`}
        source={ESCENAS[escena]}
        contentFit="contain"
        accessible={false}
        style={estilos.escena}
      />
      <View style={estilos.textos}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.3} style={estilos.titulo}>
          {titulo}
        </Text>
        {bajada ? (
          urgente ? (
            <Text style={estilos.bajada}>
              <Text style={estilos.urgente}>{urgente}</Text>
              {`, ${bajada}`}
            </Text>
          ) : (
            <Text style={estilos.bajada}>{bajada}</Text>
          )
        ) : null}
      </View>
      {children ? <View style={estilos.botones}>{children}</View> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  banda: {
    paddingHorizontal: v6.medidas.margen,
    paddingBottom: 26,
    borderBottomLeftRadius: v6.medidas.radioBanda,
    borderBottomRightRadius: v6.medidas.radioBanda,
  },
  // 10 más ancha que el contenido a cada lado. El alto es fijo: al cargar no mueve nada.
  escena: { height: 218, marginHorizontal: -10, marginTop: -8 },
  textos: { marginTop: 8, gap: 5 },
  titulo: { ...tipografiaV6.titulo, color: v6.colores.tinta },
  bajada: { ...tipografiaV6.bajada, color: v6.colores.tinta },
  urgente: { fontFamily: tipografiaV6.fila.fontFamily, color: v6.colores.rojo },
  botones: { marginTop: 18, gap: 10 },
});
