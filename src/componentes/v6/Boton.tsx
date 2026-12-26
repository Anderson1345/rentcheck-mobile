import { useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';

import { useConectando } from '../../consultas/conexion';
import { tipografiaV6, v6 } from '../../tema';
import { useReducirMovimiento } from './useReducirMovimiento';
import { Icono } from './Icono';
import type { NombreIconoV6 } from './trazos';

/** principal: uno por pantalla. secundario: lo demás. rojo: solo efecto legal o rechazo. */
export type VarianteBotonV6 = 'principal' | 'secundario' | 'rojo';

export interface PropsBotonV6 {
  titulo: string;
  /** Segunda línea: qué va a pasar («Andrés recibe su recibo»). */
  detalle?: string;
  onPress: () => void;
  variante?: VarianteBotonV6;
  /** La acción, en el círculo: flecha = sigue, visto = confirma, más = crea, cerrar = cancela. */
  icono?: NombreIconoV6 | 'sigue';
  /** Dos botones en una fila: letra y círculo más pequeños. */
  compacto?: boolean;
  cargando?: boolean;
  /** Qué está pasando («Aprobando…»). */
  tituloCargando?: string;
  deshabilitado?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const c = v6.colores;
const ASPECTO = {
  principal: { fondo: c.tinta, texto: c.sobreTinta, perilla: c.ambar, icono: c.tinta, activo: c.tinta },
  secundario: { fondo: c.fondo, texto: c.tinta, perilla: c.relleno, icono: c.tinta, activo: c.tinta },
  rojo: { fondo: c.rojo, texto: c.sobreTinta, perilla: c.fondo, icono: c.rojo, activo: c.rojo },
} as const;

/** Lo que crece el círculo para tapar el botón más ancho (de borde a borde, desde la derecha). */
const ESCALA_LLENA = 20;

/**
 * Píldora de 64: a la izquierda qué se hace y, si ayuda, qué va a pasar; a la derecha un círculo con la acción.
 * Al presionar, el círculo crece y llena el botón; con «reducir movimiento» solo cambia el color.
 */
export function Boton({
  titulo,
  detalle,
  onPress,
  variante = 'principal',
  icono = 'sigue',
  compacto = false,
  cargando = false,
  tituloCargando,
  deshabilitado = false,
  accessibilityLabel,
  style,
  testID,
}: PropsBotonV6) {
  const reducir = useReducirMovimiento();
  const [avance] = useState(() => new Animated.Value(0));
  const [presionado, setPresionado] = useState(false);
  const inactivo = cargando || deshabilitado;
  // Lo que se envió todavía no sale: espera a que el servidor despierte.
  const conectando = useConectando();
  const texto = !cargando ? titulo : conectando ? 'Conectando…' : (tituloCargando ?? titulo);
  const a = ASPECTO[variante];
  const lado = compacto ? 42 : v6.medidas.perilla;
  const colorTexto = presionado ? a.activo : a.texto;

  function animar(toValue: 0 | 1) {
    if (reducir) return;
    Animated.timing(avance, {
      toValue,
      duration: toValue === 1 ? 220 : 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: true,
    }).start();
  }

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={cargando ? texto : (accessibilityLabel ?? titulo)}
      accessibilityHint={cargando ? undefined : detalle}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      disabled={inactivo}
      onPress={onPress}
      onPressIn={() => {
        setPresionado(true);
        animar(1);
      }}
      onPressOut={() => {
        setPresionado(false);
        animar(0);
      }}
      style={[
        estilos.base,
        compacto && estilos.compacto,
        { backgroundColor: presionado && reducir ? a.perilla : a.fondo },
        variante === 'secundario' && estilos.borde,
        deshabilitado && estilos.deshabilitado,
        style,
      ]}
    >
      <Animated.View
        style={[
          estilos.relleno,
          {
            width: lado,
            height: lado,
            marginTop: -lado / 2,
            backgroundColor: a.perilla,
            transform: [
              { scale: avance.interpolate({ inputRange: [0, 1], outputRange: [1, ESCALA_LLENA] }) },
            ],
          },
          variante === 'secundario' && estilos.rellenoConBorde,
        ]}
      />
      <View style={estilos.textos}>
        <Text style={[tipografiaV6.boton, compacto && estilos.tituloCompacto, { color: colorTexto }]}>
          {texto}
        </Text>
        {detalle && !cargando ? (
          <Text style={[tipografiaV6.chica, estilos.detalle, { color: colorTexto }]}>{detalle}</Text>
        ) : null}
      </View>
      <View style={[estilos.perilla, { width: lado, height: lado }]}>
        {cargando && !reducir ? (
          <ActivityIndicator size="small" color={a.icono} />
        ) : (
          <Icono nombre={icono} color={a.icono} />
        )}
      </View>
    </Pressable>
  );
}

const estilos = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: v6.medidas.boton,
    borderRadius: v6.medidas.boton / 2,
    paddingLeft: 24,
    paddingRight: 8,
    paddingVertical: 7,
    overflow: 'hidden',
  },
  compacto: { paddingLeft: 18, gap: 6 },
  borde: { borderWidth: 2, borderColor: c.tinta, paddingLeft: 22, paddingRight: 6, paddingVertical: 5 },
  deshabilitado: { opacity: 0.45 },
  relleno: { position: 'absolute', right: 8, top: '50%', borderRadius: 24 },
  rellenoConBorde: { right: 6 },
  textos: { flex: 1, minWidth: 0 },
  tituloCompacto: { fontSize: 17, lineHeight: 21 },
  detalle: { marginTop: 1, opacity: 0.86 },
  perilla: { alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
});
