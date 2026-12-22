import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { fuentes, v2, v5 } from '../../tema';
import { Ceja } from './Ceja';
import { IconoV5 } from './iconos/IconoV5';
import { vibrarSeleccion } from './vibrar';

interface Props {
  /** La llave tal como la entrega el servidor. Aquí no se guarda ni se registra. */
  llave: string;
  /** A nombre de quién está (o la línea que la acompaña). */
  titular: string;
  /** Qué es lo que se copia, sobre la llave. */
  ceja?: string;
  /** false: solo se muestra (la tarjeta de Cuenta). */
  conCopiar?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** La llave Bre-B como una tarjeta para copiar. */
export function TarjetaLlave({
  llave,
  titular,
  ceja = 'Llave Bre-B',
  conCopiar = true,
  style,
  testID = 'tarjeta-llave',
}: Props) {
  // Se anota cuál llave se copió: si cambia, vuelve a ofrecer «Copiar».
  const [copia, setCopia] = useState<{ llave: string; bien: boolean } | null>(null);
  const resultado = copia?.llave === llave ? copia : null;
  const copiada = resultado?.bien === true;

  async function copiar() {
    try {
      await Clipboard.setStringAsync(llave);
      setCopia({ llave, bien: true });
      vibrarSeleccion();
    } catch {
      setCopia({ llave, bien: false });
    }
  }

  return (
    <View testID={testID} style={[estilos.tarjeta, style]}>
      <View style={estilos.encabezado}>
        <Ceja color={v5.colores.tintaSuave}>{ceja}</Ceja>
        <IconoV5 nombre="llave" tamano={19} color={v5.colores.ambar} />
      </View>
      <Text selectable style={estilos.llave}>
        {llave}
      </Text>
      <View style={estilos.pie}>
        <Text style={estilos.titular}>{titular}</Text>
        {conCopiar ? (
          <Pressable
            testID={`${testID}-copiar`}
            accessibilityRole="button"
            accessibilityLabel={copiada ? 'Llave Bre-B copiada' : 'Copiar llave Bre-B'}
            accessibilityLiveRegion="polite"
            onPress={() => void copiar()}
            style={[estilos.copiar, copiada && estilos.copiada]}
          >
            <IconoV5 nombre={copiada ? 'aprobar' : 'copiar'} tamano={15} />
            <Text style={estilos.textoCopiar}>{copiada ? 'Copiada' : 'Copiar'}</Text>
          </Pressable>
        ) : null}
      </View>
      {resultado && !resultado.bien ? (
        <Text accessibilityRole="alert" style={estilos.titular}>
          No pudimos copiar la llave.
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: v5.colores.tinta, borderRadius: 18, padding: 16, gap: 10 },
  encabezado: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  llave: {
    fontFamily: v2.fuentes.monoFuerte,
    fontSize: 24,
    letterSpacing: 1,
    fontVariant: ['tabular-nums'],
    color: v5.colores.ambar,
  },
  pie: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  titular: {
    flexShrink: 1,
    fontFamily: fuentes.seminegrita,
    fontSize: 14,
    color: v5.colores.tintaSuave,
  },
  copiar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: v5.medidas.areaTactil,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: v5.colores.ambar,
  },
  copiada: { backgroundColor: v5.colores.crema },
  textoCopiar: { fontFamily: fuentes.extranegrita, fontSize: 14, color: v5.colores.tinta },
});
