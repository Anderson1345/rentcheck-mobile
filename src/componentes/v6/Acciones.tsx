// Acciones que no son el botón principal: la píldora de la cabecera, el enlace subrayado y el botón doble.
import { Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Icono } from './Icono';
import type { NombreIconoV6 } from './trazos';
import { useEspacioJusto } from './useEspacioJusto';

const c = v6.colores;

interface PropsPildora {
  titulo: string;
  onPress: () => void;
  icono?: NombreIconoV6;
  /** Sobre blanco va gris; sobre una franja de color o una foto, blanca. */
  sobreColor?: boolean;
  deshabilitado?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** «Volver», «Avisos», «Marcar leídos»: arriba, a los lados. */
export function Pildora({
  titulo,
  onPress,
  icono,
  sobreColor = false,
  deshabilitado = false,
  accessibilityLabel,
  style,
  testID,
}: PropsPildora) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? titulo}
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.pildora,
        sobreColor && estilos.sobreColor,
        pressed && estilos.presionado,
        deshabilitado && estilos.deshabilitado,
        style,
      ]}
    >
      {icono ? <Icono nombre={icono} tamano={24} /> : null}
      <Text style={estilos.textoPildora}>{titulo}</Text>
    </Pressable>
  );
}

interface PropsEnlace {
  titulo: string;
  onPress: () => void;
  color?: string;
  deshabilitado?: boolean;
  /** Pegado al margen izquierdo, dentro de un texto o una lista. */
  alInicio?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

/** Texto subrayado para lo menos usado. */
export function Enlace({
  titulo,
  onPress,
  color = c.tinta,
  deshabilitado = false,
  alInicio = false,
  accessibilityLabel,
  style,
  testID,
}: PropsEnlace) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? titulo}
      accessibilityState={{ disabled: deshabilitado }}
      disabled={deshabilitado}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.enlace,
        alInicio && estilos.alInicio,
        pressed && estilos.presionado,
        deshabilitado && estilos.deshabilitado,
        style,
      ]}
    >
      <Text style={[estilos.textoEnlace, { color }]}>{titulo}</Text>
    </Pressable>
  );
}

export interface MitadDoble {
  titulo: string;
  icono: NombreIconoV6;
  onPress: () => void;
  accessibilityLabel?: string;
  deshabilitado?: boolean;
}

/** Dos acciones hermanas en una sola píldora partida: Llamar / Escribir. Con letra grande, una debajo de la otra. */
export function BotonDoble({ mitades }: { mitades: readonly [MitadDoble, MitadDoble] }) {
  const apilado = useEspacioJusto();
  return (
    <View style={apilado ? estilos.apilado : estilos.doble}>
      {mitades.map((m, i) => (
        <Pressable
          key={m.titulo}
          accessibilityRole="button"
          accessibilityLabel={m.accessibilityLabel ?? m.titulo}
          accessibilityState={{ disabled: m.deshabilitado === true }}
          disabled={m.deshabilitado}
          onPress={m.onPress}
          style={({ pressed }) => [
            estilos.mitad,
            apilado ? estilos.entera : estilos.media,
            !apilado && i > 0 && estilos.segunda,
            pressed && estilos.mitadPresionada,
            m.deshabilitado && estilos.deshabilitado,
          ]}
        >
          <Icono nombre={m.icono} tamano={26} />
          <Text style={estilos.textoMitad}>{m.titulo}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const estilos = StyleSheet.create({
  presionado: { opacity: 0.6 },
  deshabilitado: { opacity: 0.45 },
  pildora: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: v6.medidas.areaTactil,
    paddingHorizontal: 15,
    borderRadius: v6.medidas.areaTactil / 2,
    backgroundColor: c.relleno,
  },
  sobreColor: { backgroundColor: c.fondo },
  textoPildora: { ...tipografiaV6.etiqueta, flexShrink: 1, fontSize: 16, color: c.tinta },
  enlace: {
    minHeight: 50,
    minWidth: v6.medidas.areaTactil,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  alInicio: { alignSelf: 'flex-start', alignItems: 'flex-start' },
  textoEnlace: {
    ...tipografiaV6.etiqueta,
    fontSize: 18,
    lineHeight: 24,
    textAlign: 'center',
    textDecorationLine: 'underline',
    textDecorationColor: c.subrayado,
  },
  doble: {
    flexDirection: 'row',
    borderRadius: 32,
    borderWidth: 2,
    borderColor: c.tinta,
    overflow: 'hidden',
  },
  media: { flex: 1 },
  mitad: {
    minHeight: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingHorizontal: 4,
  },
  apilado: { gap: 8 },
  entera: { borderWidth: 2, borderColor: c.tinta, borderRadius: 32, paddingVertical: 6 },
  segunda: { borderLeftWidth: 2, borderLeftColor: c.tinta },
  mitadPresionada: { backgroundColor: c.ambar },
  textoMitad: { ...tipografiaV6.boton, flexShrink: 1, fontSize: 18 },
});
