// La historia de un arriendo (v6, pantallas 110 y 133): un objeto por cosa y el camino entre ellos.
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Dibujo } from './Dibujo';
import type { NombreDibujo } from './dibujos';
import { Icono } from './Icono';

const c = v6.colores;

interface PropsEntrada {
  dibujo: NombreDibujo;
  cuando: string;
  titulo: string;
  detalle?: string;
  /** Las ventanas de los meses, unas fotos. */
  children?: ReactNode;
  onPress?: () => void;
  /** La última no lleva camino. */
  ultima?: boolean;
  testID?: string;
}

export function EntradaDeHistoria({
  dibujo,
  cuando,
  titulo,
  detalle,
  children,
  onPress,
  ultima = false,
  testID,
}: PropsEntrada) {
  const etiqueta = [cuando, titulo, detalle].filter(Boolean).join(', ');
  const contenido = (
    <>
      <View style={estilos.columna}>
        <Dibujo nombre={dibujo} />
        {ultima ? null : <View style={estilos.camino} />}
      </View>
      <View style={estilos.textos}>
        <Text style={estilos.cuando}>{cuando}</Text>
        <Text style={estilos.titulo}>{titulo}</Text>
        {detalle ? <Text style={estilos.detalle}>{detalle}</Text> : null}
        {children}
      </View>
      {onPress ? (
        <View style={estilos.flecha}>
          <Icono nombre="adelante" tamano={18} color={c.flecha} />
        </View>
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      onPress={onPress}
      style={({ pressed }) => [estilos.entrada, pressed && estilos.presionada]}
    >
      {contenido}
    </Pressable>
  ) : (
    <View testID={testID} accessible accessibilityLabel={etiqueta} style={estilos.entrada}>
      {contenido}
    </View>
  );
}

const estilos = StyleSheet.create({
  entrada: { flexDirection: 'row', gap: 16 },
  presionada: { opacity: 0.6 },
  columna: { alignItems: 'center' },
  camino: { width: 4, flexGrow: 1, minHeight: 18, borderRadius: 2, backgroundColor: c.gris },
  textos: { flex: 1, minWidth: 0, minHeight: 62, gap: 2, marginBottom: 22 },
  cuando: { ...tipografiaV6.apoyo, color: c.apoyo },
  titulo: { ...tipografiaV6.fila, fontSize: 20, lineHeight: 25, color: c.tinta },
  detalle: { ...tipografiaV6.bajada, color: c.tinta },
  flecha: { height: 62, justifyContent: 'center' },
});
