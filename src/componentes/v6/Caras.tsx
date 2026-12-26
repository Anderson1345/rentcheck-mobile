import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import type { NombreDibujo } from './dibujos';
import { COLOR_TONO, type TonoV6 } from './Listas';
import { Lugar } from './Lugar';
import { useEspacioJusto } from './useEspacioJusto';
import type { RenovarFoto } from './useFotoConRelevo';

export interface DatosCara {
  clave: string;
  nombre: string;
  /** Solo si dice algo que falta («Falta su código»). */
  dato?: string;
  tono?: TonoV6;
  /** La foto del lugar donde vive; sin foto, su dibujo. */
  uri: string | null | undefined;
  dibujo: NombreDibujo;
  renovar?: RenovarFoto;
  claveCache?: string | null;
  onPress: () => void;
  accessibilityLabel?: string;
}

/** Las personas, de a tres (de a dos con letra grande): el lugar donde viven y su nombre. */
export function Caras({ caras, testID = 'caras' }: { caras: readonly DatosCara[]; testID?: string }) {
  const porFila = useEspacioJusto() ? 2 : 3;
  return (
    <View testID={testID} style={estilos.grilla}>
      {caras.map((p) => (
        <View key={p.clave} style={[estilos.columna, { width: `${100 / porFila}%` }]}>
          <Pressable
            testID={`cara-${p.clave}`}
            accessibilityRole="button"
            accessibilityLabel={p.accessibilityLabel ?? [p.nombre, p.dato].filter(Boolean).join(', ')}
            onPress={p.onPress}
            style={({ pressed }) => [estilos.cara, pressed && estilos.presionada]}
          >
            <Lugar uri={p.uri} dibujo={p.dibujo} renovar={p.renovar} claveCache={p.claveCache} tamano="cara" />
            <Text style={estilos.nombre}>{p.nombre}</Text>
            {p.dato ? (
              <Text style={[estilos.dato, { color: COLOR_TONO[p.tono ?? 'apoyo'] }]}>{p.dato}</Text>
            ) : null}
          </Pressable>
        </View>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  grilla: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -6, rowGap: 22 },
  columna: { paddingHorizontal: 6 },
  cara: { gap: 2 },
  presionada: { opacity: 0.6 },
  nombre: { ...tipografiaV6.etiqueta, marginTop: 6, lineHeight: 21, color: v6.colores.tinta },
  dato: { ...tipografiaV6.chica, fontFamily: tipografiaV6.etiqueta.fontFamily },
});
