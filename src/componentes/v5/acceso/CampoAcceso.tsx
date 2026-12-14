import { type ReactNode, type RefObject, useState } from 'react';
import {
  Pressable,
  type StyleProp,
  StyleSheet,
  TextInput,
  type TextInputInstance,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';

import { tipografiaV2, v5 } from '@/tema';
import { TextoV2 } from '@/componentes/v2/TextoV2';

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
  /** Texto de ayuda debajo de la línea. */
  ayuda?: string;
  /** Mensaje de error debajo de la línea; reemplaza a la ayuda. */
  error?: string;
  /** Campo de contraseña: oculta el texto y muestra «Mostrar» / «Ocultar» a la derecha. */
  contrasena?: boolean;
  /** A la derecha de la etiqueta, en su misma fila. */
  etiquetaDerecha?: ReactNode;
  inputRef?: RefObject<TextInputInstance | null>;
  style?: StyleProp<ViewStyle>;
}

export function CampoAcceso({
  etiqueta,
  valor,
  onCambio,
  onBlur,
  ayuda,
  error,
  contrasena = false,
  etiquetaDerecha,
  inputRef,
  style,
  ...entrada
}: Props) {
  const [enfocado, setEnfocado] = useState(false);
  const [visible, setVisible] = useState(false);
  const linea = error ? v5.colores.ladrilloTexto : enfocado ? v5.colores.tinta : v5.colores.campoBorde;
  return (
    <View style={[estilos.contenedor, style]}>
      <View style={estilos.filaEtiqueta}>
        <TextoV2 variante="etiquetaGrupo" mayusculas color={v5.colores.texto}>
          {etiqueta}
        </TextoV2>
        {etiquetaDerecha}
      </View>
      <View testID="campo-acceso-v5" style={[estilos.caja, { borderColor: linea }]}>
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
          placeholder={etiqueta === 'Correo' ? 'nombre@correo.com' : undefined}
          placeholderTextColor={v5.colores.texto}
          cursorColor={v5.colores.ambar}
          selectionColor={v5.colores.ambar}
          style={estilos.entrada}
        />
        {contrasena ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            onPress={() => setVisible((actual) => !actual)}
            hitSlop={8}
            style={estilos.accion}
          >
            <TextoV2 variante="enlace" color={v5.colores.texto}>
              {visible ? 'Ocultar' : 'Mostrar'}
            </TextoV2>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <TextoV2 variante="filaSubtitulo" color={v5.colores.ladrilloTexto} accessibilityLiveRegion="polite">
          {error}
        </TextoV2>
      ) : ayuda ? (
        <TextoV2 variante="filaSubtitulo" color={v5.colores.texto}>
          {ayuda}
        </TextoV2>
      ) : null}
    </View>
  );
}

const estilos = StyleSheet.create({
  contenedor: { gap: 6 },
  filaEtiqueta: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  caja: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    backgroundColor: v5.colores.campoFondo,
  },
  entrada: {
    ...tipografiaV2.campo,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    height: 52,
    padding: 0,
    margin: 0,
    color: v5.colores.tinta,
  },
  accion: { minHeight: 48, justifyContent: 'center', paddingLeft: 12 },
});
