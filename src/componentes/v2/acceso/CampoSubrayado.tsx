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

import { tipografiaV2, v2 } from '../../../tema';
import { TextoV2 } from '../TextoV2';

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

/**
 * Campo subrayado de las pantallas de Acceso (fondo tinta): etiqueta mono en mayúsculas arriba, texto de
 * 20 px en yeso y solo una línea de 2 px debajo (yeso con foco, tenue en reposo, brasa con error). Mismo
 * contrato que CampoTexto: el TextInput lleva `accessibilityLabel` = la etiqueta, no se vuelve a montar al
 * enfocar y no corrige lo que escribe la persona.
 */
export function CampoSubrayado({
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
  const linea = error ? v2.acceso.errorBorde : enfocado ? v2.acceso.texto : v2.acceso.borde;
  return (
    <View style={[estilos.contenedor, style]}>
      <View style={estilos.filaEtiqueta}>
        <TextoV2 variante="etiquetaGrupo" mayusculas color={v2.acceso.textoTer}>
          {etiqueta}
        </TextoV2>
        {etiquetaDerecha}
      </View>
      <View testID="campo-subrayado" style={[estilos.caja, { borderBottomColor: linea }]}>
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
          cursorColor={v2.colores.ambar}
          selectionColor={v2.colores.ambar}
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
            <TextoV2 variante="enlace" color={v2.acceso.textoSec}>
              {visible ? 'Ocultar' : 'Mostrar'}
            </TextoV2>
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <TextoV2 variante="filaSubtitulo" color={v2.acceso.errorBorde} accessibilityLiveRegion="polite">
          {error}
        </TextoV2>
      ) : ayuda ? (
        <TextoV2 variante="filaSubtitulo" color={v2.acceso.textoTer}>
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
    borderBottomWidth: 2,
  },
  entrada: {
    ...tipografiaV2.campo,
    flexGrow: 1,
    flexShrink: 1,
    minWidth: 0,
    height: 52,
    padding: 0,
    margin: 0,
    color: v2.acceso.texto,
  },
  accion: { minHeight: v2.medidas.areaTactilMinima, justifyContent: 'center', paddingLeft: 12 },
});
