import { ActivityIndicator, Pressable, type StyleProp, StyleSheet, Text, View, type ViewStyle } from 'react-native';

import { useConectando } from '../../consultas/conexion';
import { tipografiaV6, v6 } from '../../tema';
import { Icono } from './Icono';
import type { NombreIconoV6 } from './trazos';
import { useReducirMovimiento } from './useReducirMovimiento';

/** principal: uno por pantalla. secundario: lo demás. rojo: solo efecto legal o rechazo. */
export type VarianteBotonV6 = 'principal' | 'secundario' | 'rojo';

/** Las únicas acciones que llevan ícono: crear, llamar, escribir, foto, copiar, compartir, avisar, agendar y leer. */
export type IconoDeBoton = Extract<
  NombreIconoV6,
  'mas' | 'telefono' | 'whatsapp' | 'camara' | 'copiar' | 'compartir' | 'campana' | 'agendar' | 'ver'
>;

export interface PropsBotonV6 {
  titulo: string;
  /** Una línea gris encima del botón. Solo si dice algo que cambia la decisión, nunca para explicar el botón. */
  detalle?: string;
  onPress: () => void;
  variante?: VarianteBotonV6;
  icono?: IconoDeBoton;
  /** Dos botones en una fila: letra más pequeña. */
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
  principal: { fondo: c.tinta, texto: c.sobreTinta, presionado: '#2C3B36' },
  secundario: { fondo: c.fondo, texto: c.tinta, presionado: c.relleno },
  rojo: { fondo: c.rojo, texto: c.sobreTinta, presionado: '#8F1B13' },
} as const;

/** Píldora de 64 con el texto al centro: qué se hace, y nada más. */
export function Boton({
  titulo,
  detalle,
  onPress,
  variante = 'principal',
  icono,
  compacto = false,
  cargando = false,
  tituloCargando,
  deshabilitado = false,
  accessibilityLabel,
  style,
  testID,
}: PropsBotonV6) {
  const reducir = useReducirMovimiento();
  const inactivo = cargando || deshabilitado;
  // Lo que se envió todavía no sale: espera a que el servidor despierte.
  const conectando = useConectando();
  const texto = !cargando ? titulo : conectando ? 'Conectando…' : (tituloCargando ?? titulo);
  const a = ASPECTO[variante];
  const conNota = Boolean(detalle) && !cargando;

  const boton = (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={cargando ? texto : (accessibilityLabel ?? titulo)}
      accessibilityHint={cargando ? undefined : detalle}
      accessibilityState={{ disabled: inactivo, busy: cargando }}
      disabled={inactivo}
      onPress={onPress}
      style={({ pressed }) => [
        estilos.base,
        compacto && estilos.compacto,
        { backgroundColor: pressed ? a.presionado : a.fondo },
        variante === 'secundario' && estilos.borde,
        deshabilitado && estilos.deshabilitado,
        !conNota && style,
      ]}
    >
      {cargando && !reducir ? <ActivityIndicator size="small" color={a.texto} /> : null}
      {icono && !cargando ? <Icono nombre={icono} tamano={24} color={a.texto} /> : null}
      <Text style={[estilos.titulo, compacto && estilos.tituloCompacto, { color: a.texto }]}>{texto}</Text>
    </Pressable>
  );
  if (!conNota) return boton;
  return (
    <View style={[estilos.conNota, style]}>
      {/* El lector ya la dice con el botón. */}
      <Text accessibilityElementsHidden importantForAccessibility="no" style={estilos.nota}>
        {detalle}
      </Text>
      {boton}
    </View>
  );
}

const estilos = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: v6.medidas.boton,
    borderRadius: v6.medidas.boton / 2,
    paddingHorizontal: 22,
    paddingVertical: 9,
  },
  compacto: { paddingHorizontal: 12 },
  borde: { borderWidth: 2, borderColor: c.tinta, paddingVertical: 7 },
  deshabilitado: { opacity: 0.45 },
  titulo: { ...tipografiaV6.boton, flexShrink: 1, textAlign: 'center' },
  tituloCompacto: { fontSize: 18, lineHeight: 22 },
  conNota: { gap: 8 },
  nota: { ...tipografiaV6.apoyo, textAlign: 'center', color: c.apoyo },
});
