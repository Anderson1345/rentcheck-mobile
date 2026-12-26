import { type ReactNode, type RefObject, useState } from 'react';
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  Text,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';

import { cifras, fuentes, tipografiaV6, v6 } from '../tema';
import { useAvisaEscrito } from './v6/escrito';
import { useEsLaPregunta } from './v6/foco';

interface Props extends Pick<
  TextInputProps,
  | 'keyboardType'
  | 'autoCapitalize'
  | 'autoComplete'
  | 'textContentType'
  | 'returnKeyType'
  | 'onSubmitEditing'
  | 'editable'
  | 'maxLength'
  | 'autoFocus'
  | 'multiline'
  | 'placeholder'
> {
  etiqueta: string;
  /** Si hace falta decir más que la etiqueta, lo que lee el lector de pantalla. */
  etiquetaAccesible?: string;
  valor: string;
  onCambio: (texto: string) => void;
  onBlur?: () => void;
  /** Texto de ayuda debajo de la caja. */
  ayuda?: string;
  /** Mensaje de error debajo de la caja; reemplaza a la ayuda. */
  error?: string;
  /** Campo de contraseña: oculta el texto y muestra "Mostrar" / "Ocultar" dentro de la caja, a la derecha. */
  contrasena?: boolean;
  /** Un código corto que se copia mirando un papel: grande y centrado. */
  grande?: boolean;
  /** Texto fijo dentro de la caja, a la izquierda del valor ("+57"). */
  prefijo?: string;
  /** Acción a la derecha, dentro de la caja (un botón de texto). La entrada ocupa lo que sobra. */
  accion?: ReactNode;
  /** A la derecha de la etiqueta, en su misma fila ("¿La olvidaste?"). */
  etiquetaDerecha?: ReactNode;
  /** Referencia para pasar el foco al siguiente campo. */
  inputRef?: RefObject<TextInputInstance | null>;
  style?: StyleProp<ViewStyle>;
}

/**
 * Campo de texto: etiqueta arriba y caja de 58 dp con borde; la ayuda y el error van debajo. El foco
 * y el error solo cambian el borde. No corrige ni recorta lo que escribe la persona (eso lo hace el esquema).
 *
 * El TextInput ocupa SIEMPRE el mismo lugar de la caja y nunca se vuelve a montar: cualquier toque
 * sobre el campo cae directamente en él. Cambiar su disposición al enfocarlo hacía que Android
 * perdiera el foco y lo diera al primer campo del formulario; por eso aquí solo cambia el borde.
 */
export function CampoTexto({
  etiqueta,
  etiquetaAccesible = etiqueta,
  valor,
  onCambio,
  onBlur,
  ayuda,
  error,
  contrasena = false,
  grande = false,
  prefijo,
  accion,
  etiquetaDerecha,
  inputRef,
  style,
  ...entrada
}: Props) {
  const [enfocado, setEnfocado] = useState(false);
  const [visible, setVisible] = useState(false);
  const oculto = contrasena && !visible;
  const varias = entrada.multiline === true;
  const { escribir } = useEsLaPregunta(etiqueta);
  const avisar = useAvisaEscrito(valor);

  return (
    <View style={[estilos.contenedor, style]}>
      <EtiquetaCampo derecha={etiquetaDerecha}>{etiqueta}</EtiquetaCampo>
      <View
        testID="campo-caja"
        style={[
          estilos.caja,
          varias && estilos.cajaVarias,
          grande && estilos.cajaGrande,
          enfocado && estilos.enfocado,
          error ? estilos.conError : null,
        ]}
      >
        {prefijo ? <Text style={estilos.prefijo}>{prefijo}</Text> : null}
        <TextInput
          {...entrada}
          autoFocus={entrada.autoFocus === true || escribir}
          ref={inputRef}
          value={valor}
          onChangeText={(texto) => {
            avisar();
            onCambio(texto);
          }}
          onFocus={() => setEnfocado(true)}
          onBlur={() => {
            setEnfocado(false);
            onBlur?.();
          }}
          secureTextEntry={oculto}
          autoCorrect={false}
          spellCheck={false}
          accessibilityLabel={etiquetaAccesible}
          placeholderTextColor={v6.colores.apoyo}
          cursorColor={v6.colores.tinta}
          selectionColor={v6.colores.ambar}
          style={[estilos.entrada, varias && estilos.varias, contrasena ? null : cifras, grande && estilos.grande]}
        />
        {contrasena ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onPress={() => setVisible((actual) => !actual)}
            hitSlop={8}
            style={estilos.accion}
          >
            <Text style={estilos.textoAccion}>{visible ? 'Ocultar' : 'Mostrar'}</Text>
          </Pressable>
        ) : (
          accion
        )}
      </View>
      <PieCampo error={error} ayuda={ayuda} />
    </View>
  );
}

/** La etiqueta de un campo y, a su derecha, una acción opcional. Si es la misma pregunta que tiene encima, no se repite. */
export function EtiquetaCampo({ children, derecha }: { children: string; derecha?: ReactNode }) {
  if (useEsLaPregunta(children).es) return null;
  return (
    <View style={estilos.filaEtiqueta}>
      <Text style={estilos.etiqueta}>{children}</Text>
      {derecha}
    </View>
  );
}

/** Debajo de la caja: el error, si lo hay, reemplaza a la ayuda. */
export function PieCampo({ error, ayuda }: { error?: string; ayuda?: string }) {
  if (error) {
    return (
      <Text accessibilityLiveRegion="polite" style={estilos.error}>
        {error}
      </Text>
    );
  }
  return ayuda ? <Text style={estilos.ayuda}>{ayuda}</Text> : null;
}

/** La caja que comparten los campos de texto, dinero y fecha. */
export const estilosCampo = StyleSheet.create({
  contenedor: { gap: 6 },
  caja: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: v6.medidas.radioCampo,
    borderWidth: 2,
    borderColor: v6.colores.bordeCampo,
    backgroundColor: v6.colores.fondo,
  },
  enfocado: { borderColor: v6.colores.tinta },
  conError: { borderColor: v6.colores.rojo },
});

const estilos = StyleSheet.create({
  ...estilosCampo,
  cajaVarias: { alignItems: 'flex-start' },
  cajaGrande: { minHeight: 72 },
  filaEtiqueta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    columnGap: 12,
  },
  // Con letra grande baja de renglón: no se sale de la pantalla.
  etiqueta: { ...tipografiaV6.etiqueta, flexShrink: 1, color: v6.colores.tinta },
  prefijo: { fontFamily: fuentes.negrita, fontSize: 19, color: v6.colores.apoyo },
  entrada: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    padding: 0,
    margin: 0,
    minHeight: 52,
    fontFamily: fuentes.seminegrita,
    fontSize: 19,
    color: v6.colores.tinta,
  },
  varias: { minHeight: 96, paddingVertical: 14, textAlignVertical: 'top' },
  grande: { fontFamily: fuentes.extranegrita, fontSize: 27, letterSpacing: 1, textAlign: 'center' },
  accion: { minWidth: 64, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' },
  textoAccion: { ...tipografiaV6.etiqueta, textDecorationLine: 'underline', color: v6.colores.tinta },
  error: {
    ...tipografiaV6.apoyo,
    fontFamily: fuentes.negrita,
    color: v6.colores.rojo,
  },
  ayuda: { ...tipografiaV6.apoyo, color: v6.colores.apoyo },
});
