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

import { fuentes, tipografiaV5, v5 } from '@/tema';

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
> {
  etiqueta: string;
  valor: string;
  onCambio: (texto: string) => void;
  onBlur?: () => void;
  /** Texto de ayuda debajo del campo. */
  ayuda?: string;
  /** Mensaje de error debajo del campo; reemplaza a la ayuda. */
  error?: string;
  /** Campo de contraseña: oculta el texto y muestra «Mostrar» / «Ocultar» a la derecha. */
  contrasena?: boolean;
  /** Lo que se ve mientras está vacío (el correo trae el suyo). */
  placeholder?: string;
  /** `codigo`: el código de activación, en Plex Mono grande (maqueta v5, captura 04). */
  variante?: 'normal' | 'codigo';
  /** A la derecha de la etiqueta, en su misma fila. */
  etiquetaDerecha?: ReactNode;
  inputRef?: RefObject<TextInputInstance | null>;
  style?: StyleProp<ViewStyle>;
}

/** Campo de la maqueta v5: etiqueta arriba en Manrope, caja de 56 con borde de 1,5 y esquinas de 16. */
export function CampoAcceso({
  etiqueta,
  valor,
  onCambio,
  onBlur,
  ayuda,
  error,
  contrasena = false,
  placeholder,
  variante = 'normal',
  etiquetaDerecha,
  inputRef,
  style,
  ...entrada
}: Props) {
  const [enfocado, setEnfocado] = useState(false);
  const [visible, setVisible] = useState(false);
  const esCodigo = variante === 'codigo';
  const linea = error ? v5.colores.ladrilloTexto : enfocado ? v5.colores.tinta : v5.colores.campoBorde;
  return (
    <View style={[estilos.contenedor, style]}>
      <View style={estilos.filaEtiqueta}>
        <Text style={estilos.etiqueta}>{etiqueta}</Text>
        {etiquetaDerecha}
      </View>
      <View
        testID="campo-acceso-v5"
        style={[estilos.caja, esCodigo && estilos.cajaCodigo, { borderColor: linea }]}
      >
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
          secureTextEntry={contrasena && !visible}
          autoCorrect={false}
          spellCheck={false}
          accessibilityLabel={etiqueta}
          placeholder={placeholder ?? (etiqueta === 'Correo' ? 'nombre@correo.com' : undefined)}
          placeholderTextColor={v5.colores.textoTer}
          cursorColor={v5.colores.ambar}
          selectionColor={v5.colores.ambar}
          style={[estilos.entrada, esCodigo && estilos.entradaCodigo]}
        />
        {contrasena ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onPress={() => setVisible((actual) => !actual)}
            hitSlop={8}
            style={estilos.accion}
          >
            <Text style={estilos.accionTexto}>{visible ? 'Ocultar' : 'Mostrar'}</Text>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Text accessibilityLiveRegion="polite" style={[estilos.nota, { color: v5.colores.ladrilloTexto }]}>
          {error}
        </Text>
      ) : ayuda ? (
        <Text style={estilos.nota}>{ayuda}</Text>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { gap: 7 },
  filaEtiqueta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  etiqueta: { fontFamily: fuentes.negrita, fontSize: 14, color: v5.colores.texto },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    borderWidth: 1.5,
    borderRadius: 16,
    paddingHorizontal: 16,
    backgroundColor: v5.colores.campoFondo,
  },
  cajaCodigo: { minHeight: 64 },
  entrada: {
    fontFamily: fuentes.seminegrita,
    fontSize: 17,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    minHeight: 52,
    padding: 0,
    margin: 0,
    color: v5.colores.tinta,
  },
  entradaCodigo: {
    fontFamily: tipografiaV5.cifra.fontFamily,
    fontSize: 24,
    letterSpacing: 2,
    minHeight: 60,
  },
  accion: { minHeight: 48, justifyContent: 'center', paddingLeft: 12 },
  accionTexto: { fontFamily: fuentes.extranegrita, fontSize: 14, color: v5.colores.tinta },
  nota: { fontFamily: fuentes.media, fontSize: 14, lineHeight: 20, color: v5.colores.texto },
});
