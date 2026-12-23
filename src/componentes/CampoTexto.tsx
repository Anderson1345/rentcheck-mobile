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

import { cifras, fuentes, v5 } from '../tema';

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
  valor: string;
  onCambio: (texto: string) => void;
  onBlur?: () => void;
  /** Texto de ayuda debajo de la caja. */
  ayuda?: string;
  /** Mensaje de error debajo de la caja; reemplaza a la ayuda. */
  error?: string;
  /** Campo de contraseña: oculta el texto y muestra "Mostrar" / "Ocultar" dentro de la caja, a la derecha. */
  contrasena?: boolean;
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
 * Campo de texto (v5): etiqueta arriba y caja de 56 dp con borde; la ayuda y el error van debajo. El foco
 * y el error solo cambian el borde. No corrige ni recorta lo que escribe la persona (eso lo hace el esquema).
 *
 * El TextInput ocupa SIEMPRE el mismo lugar de la caja y nunca se vuelve a montar: cualquier toque
 * sobre el campo cae directamente en él. Cambiar su disposición al enfocarlo hacía que Android
 * perdiera el foco y lo diera al primer campo del formulario; por eso aquí solo cambia el borde.
 */
export function CampoTexto({
  etiqueta,
  valor,
  onCambio,
  onBlur,
  ayuda,
  error,
  contrasena = false,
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

  return (
    <View style={[estilos.contenedor, style]}>
      <EtiquetaCampo derecha={etiquetaDerecha}>{etiqueta}</EtiquetaCampo>
      <View
        testID="campo-caja"
        style={[
          estilos.caja,
          varias && estilos.cajaVarias,
          enfocado && estilos.enfocado,
          error ? estilos.conError : null,
        ]}
      >
        {prefijo ? <Text style={estilos.prefijo}>{prefijo}</Text> : null}
        <TextInput
          {...entrada}
          ref={inputRef}
          value={valor}
          onChangeText={onCambio}
          onFocus={() => setEnfocado(true)}
          onBlur={() => {
            setEnfocado(false);
            onBlur?.();
          }}
          secureTextEntry={oculto}
          autoCorrect={false}
          spellCheck={false}
          accessibilityLabel={etiqueta}
          placeholderTextColor={v5.colores.textoTer}
          cursorColor={v5.colores.tinta}
          selectionColor={v5.colores.ambar}
          style={[estilos.entrada, varias && estilos.varias, contrasena ? null : cifras]}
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

/** La etiqueta de un campo y, a su derecha, una acción opcional. */
export function EtiquetaCampo({ children, derecha }: { children: string; derecha?: ReactNode }) {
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
    minHeight: 56,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: v5.colores.campoBorde,
    backgroundColor: v5.colores.campoFondo,
  },
  // El relleno compensa el borde más grueso: el texto no se mueve al enfocar.
  enfocado: { borderWidth: 2, borderColor: v5.colores.tinta, paddingHorizontal: 15 },
  conError: { borderWidth: 2, borderColor: v5.colores.ladrillo, paddingHorizontal: 15 },
});

const estilos = StyleSheet.create({
  ...estilosCampo,
  cajaVarias: { alignItems: 'flex-start' },
  filaEtiqueta: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    columnGap: 12,
  },
  etiqueta: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.tinta },
  prefijo: { fontFamily: fuentes.negrita, fontSize: 17, color: v5.colores.texto },
  entrada: {
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    padding: 0,
    margin: 0,
    minHeight: 52,
    fontFamily: fuentes.media,
    fontSize: 17,
    color: v5.colores.tinta,
  },
  varias: { minHeight: 96, paddingVertical: 14, textAlignVertical: 'top' },
  accion: { minWidth: 64, minHeight: 48, alignItems: 'flex-end', justifyContent: 'center' },
  textoAccion: { fontFamily: fuentes.extranegrita, fontSize: 14, color: v5.colores.tinta },
  error: {
    fontFamily: fuentes.negrita,
    fontSize: 14,
    lineHeight: 20,
    color: v5.colores.ladrilloTexto,
  },
  ayuda: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
});
