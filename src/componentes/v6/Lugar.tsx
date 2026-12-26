import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import { type StyleProp, StyleSheet, View, type ViewStyle } from 'react-native';

import { v6 } from '../../tema';
import { Dibujo } from './Dibujo';
import type { NombreDibujo } from './dibujos';
import { type RenovarFoto, useFotoConRelevo } from './useFotoConRelevo';

type Tamano = 62 | 72 | 118 | 'cara' | 'tarjeta';

interface Props {
  /** URL firmada de la foto (o null si no tiene). Solo vive en memoria. */
  uri: string | null | undefined;
  /** El dibujo de su tipo, mientras no haya foto o si no carga. */
  dibujo: NombreDibujo;
  tamano?: Tamano;
  renovar?: RenovarFoto;
  /** Clave de caché estable, si la hay (la firma de la URL cambia en cada petición). */
  claveCache?: string | null;
  /** Encima de la foto, solo en `tarjeta` (el estado de la unidad). */
  children?: ReactNode;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const RADIO: Record<Tamano, number> = { 62: 17, 72: 22, 118: 28, cara: 20, tarjeta: 26 };

/** Un inmueble o una unidad: su foto o el dibujo de su tipo, siempre en el mismo puesto y tamaño. */
export function Lugar({
  uri,
  dibujo,
  tamano = 62,
  renovar,
  claveCache,
  children,
  style,
  testID = 'lugar',
}: Props) {
  const { mostrada, alFallar } = useFotoConRelevo(uri, renovar);
  const caja: ViewStyle =
    typeof tamano === 'string'
      ? { width: '100%', height: tamano === 'cara' ? 92 : 168 }
      : { width: tamano, height: tamano };
  return (
    <View
      testID={testID}
      accessibilityElementsHidden={!children}
      importantForAccessibility={children ? 'auto' : 'no-hide-descendants'}
      style={[
        estilos.caja,
        caja,
        { borderRadius: RADIO[tamano] },
        mostrada !== null && estilos.conFoto,
        style,
      ]}
    >
      {mostrada ? (
        <Image
          testID={`${testID}-foto`}
          source={claveCache ? { uri: mostrada, cacheKey: claveCache } : { uri: mostrada }}
          contentFit="cover"
          cachePolicy="memory"
          accessible={false}
          onError={alFallar}
          style={StyleSheet.absoluteFill}
        />
      ) : (
        <Dibujo nombre={dibujo} tamano="100%" alto="100%" />
      )}
      {children ? <View style={estilos.encima}>{children}</View> : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  caja: {
    flexShrink: 0,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  conFoto: { backgroundColor: v6.colores.gris },
  encima: { position: 'absolute', left: 12, right: 12, bottom: 12, flexDirection: 'row' },
});
