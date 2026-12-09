import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useRef, useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { conAlfa, v5 } from '../../tema';
import { formaVentanaFachada } from '../v2/ventanasFachada';
import { IconoV5 } from './iconos/IconoV5';
import { limitar } from './limitar';

interface Props {
  /** URL firmada de la foto (o null si no tiene). Solo vive en memoria. */
  uri: string | null;
  /** 150–300. */
  alto?: number;
  /** Con qué color se funde el borde de abajo: el del contenido que sigue. */
  hacia?: 'crema' | 'tinta';
  descripcion?: string;
  /** Si la URL falla, pide el recurso otra vez (una sola vez) y entrega la nueva. */
  renovarUri?: () => Promise<string | null | undefined>;
  onAtras?: () => void;
  etiquetaAtras?: string;
  /** El botón Atrás baja lo que mida la barra de estado (la franja va arriba del todo). */
  areaSegura?: boolean;
  /** Contenido encima del borde de abajo. */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const COLUMNAS = 8;
const FILAS = 3;

/** Franja con la foto real del lugar; sin foto, ventanas apagadas sobre tinta. */
export function FranjaFoto({
  uri,
  alto = 200,
  hacia = 'crema',
  descripcion,
  renovarUri,
  onAtras,
  etiquetaAtras = 'Volver',
  areaSegura = true,
  children,
  style,
  testID = 'franja-foto',
}: Props) {
  const { top } = useSafeAreaInsets();
  const [relevo, setRelevo] = useState<{ de: string; uri: string | null } | null>(null);
  const renovada = useRef(false);
  const mostrada = relevo && relevo.de === uri ? relevo.uri : uri;

  async function alFallar() {
    if (!uri) return;
    let nueva: string | null = null;
    if (renovarUri && !renovada.current) {
      renovada.current = true;
      try {
        nueva = (await renovarUri()) ?? null;
      } catch {
        nueva = null;
      }
    }
    setRelevo({ de: uri, uri: nueva });
  }

  const fondo = hacia === 'crema' ? v5.colores.crema : v5.colores.tinta;
  return (
    <View testID={testID} style={[estilos.franja, { height: limitar(alto, 150, 300) }, style]}>
      {mostrada ? (
        <Image
          source={{ uri: mostrada }}
          contentFit="cover"
          cachePolicy="memory"
          accessible={descripcion !== undefined}
          accessibilityLabel={descripcion}
          onError={() => void alFallar()}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <VentanasApagadas testID={`${testID}-respaldo`} />
      )}
      <LinearGradient
        pointerEvents="none"
        colors={[
          conAlfa(v5.colores.tinta, 0.4),
          conAlfa(v5.colores.tinta, 0),
          conAlfa(fondo, 0),
          fondo,
        ]}
        locations={[0, 0.45, 0.65, 1]}
        style={StyleSheet.absoluteFill}
      />
      {children ? <View style={estilos.encima}>{children}</View> : null}
      {onAtras ? (
        <Pressable
          testID={`${testID}-atras`}
          accessibilityRole="button"
          accessibilityLabel={etiquetaAtras}
          onPress={onAtras}
          style={[estilos.atras, { top: areaSegura ? Math.max(top + 8, 14) : 14 }]}
        >
          <IconoV5 nombre="atras" color={v5.colores.crema} grosor={2.2} />
        </Pressable>
      ) : null}
    </View>
  );
}

function VentanasApagadas({ testID }: { testID: string }) {
  return (
    <View
      testID={testID}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={estilos.respaldo}
    >
      {Array.from({ length: FILAS }, (_, fila) => (
        <View key={fila} style={estilos.filaVentanas}>
          {Array.from({ length: COLUMNAS }, (_, columna) => (
            <View key={columna} style={[formaVentanaFachada(20, 28), estilos.apagada]} />
          ))}
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  franja: { overflow: 'hidden', backgroundColor: v5.colores.tinta },
  respaldo: { ...StyleSheet.absoluteFill, justifyContent: 'center', gap: 16 },
  filaVentanas: { flexDirection: 'row', justifyContent: 'space-evenly' },
  apagada: { backgroundColor: v5.colores.ventanaApagada },
  encima: { position: 'absolute', left: 20, right: 20, bottom: 8 },
  atras: {
    position: 'absolute',
    left: 16,
    width: v5.medidas.areaTactil,
    height: v5.medidas.areaTactil,
    borderRadius: 16,
    backgroundColor: conAlfa(v5.colores.tinta, 0.6),
    alignItems: 'center',
    justifyContent: 'center',
  },
});
