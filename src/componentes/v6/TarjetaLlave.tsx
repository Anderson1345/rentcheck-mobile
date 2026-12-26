import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Dibujo } from './Dibujo';
import { Icono } from './Icono';
import { vibrarSeleccion } from './vibrar';

interface Props {
  /** La llave tal como la entrega el servidor. Aquí no se guarda ni se registra. */
  llave: string;
  /** A nombre de quién está (o la línea que la acompaña). */
  titular?: string;
  /** Qué es lo que se copia, sobre la llave. */
  ceja?: string;
  /** Otra acción dentro de la tarjeta («Usar otra cuenta»). */
  accion?: { titulo: string; onPress: () => void };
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
  accion,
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
      <Dibujo nombre="llave" tamano={106} alto={72} style={estilos.llaves} />
      <Text style={[estilos.titular, estilos.ceja]}>{ceja}</Text>
      <Text selectable maxFontSizeMultiplier={1.15} style={estilos.llave}>
        {llave}
      </Text>
      {titular ? <Text style={estilos.titular}>{titular}</Text> : null}
      {conCopiar ? (
        <Pressable
          testID={`${testID}-copiar`}
          accessibilityRole="button"
          accessibilityLabel={copiada ? 'Llave Bre-B copiada' : 'Copiar llave Bre-B'}
          accessibilityLiveRegion="polite"
          onPress={() => void copiar()}
          style={({ pressed }) => [estilos.copiar, pressed && estilos.presionada]}
        >
          <Icono nombre={copiada ? 'visto' : 'copiar'} tamano={24} color={v6.colores.tinta} />
          <Text style={estilos.textoCopiar}>{copiada ? 'Llave copiada' : 'Copiar la llave'}</Text>
        </Pressable>
      ) : null}
      {accion ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={accion.titulo}
          onPress={accion.onPress}
          style={({ pressed }) => [estilos.accion, pressed && estilos.presionada]}
        >
          <Text style={estilos.textoAccion}>{accion.titulo}</Text>
        </Pressable>
      ) : null}
      {resultado && !resultado.bien ? (
        <Text accessibilityRole="alert" style={estilos.titular}>
          No pudimos copiar la llave.
        </Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  tarjeta: { backgroundColor: v6.colores.tinta, borderRadius: 28, padding: 20, gap: 4 },
  llave: {
    ...tipografiaV6.titulo,
    fontVariant: ['tabular-nums'],
    color: v6.colores.sobreTinta,
  },
  llaves: { position: 'absolute', top: 6, right: 14 },
  // Deja libre el puesto de las llaves.
  ceja: { paddingRight: 104, minHeight: 28 },
  titular: { ...tipografiaV6.bajada, color: v6.colores.sobreTinta },
  copiar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 56,
    marginTop: 12,
    paddingHorizontal: 18,
    borderRadius: 28,
    backgroundColor: v6.colores.fondo,
  },
  accion: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    marginTop: 12,
    paddingHorizontal: 18,
    borderRadius: 28,
    borderWidth: 2,
    borderColor: v6.colores.apoyo,
  },
  presionada: { opacity: 0.6 },
  textoAccion: { ...tipografiaV6.boton, textAlign: 'center', color: v6.colores.sobreTinta },
  textoCopiar: { ...tipografiaV6.boton, color: v6.colores.tinta },
});
