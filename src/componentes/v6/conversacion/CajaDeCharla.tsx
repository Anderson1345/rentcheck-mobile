import { Pressable, StyleSheet, TextInput, View } from 'react-native';

import { fuentes, v6 } from '../../../tema';
import { Icono } from '../Icono';

/** Lo que recibe el servidor. */
const LARGO_MAXIMO = 1000;

interface Props {
  texto: string;
  onCambiar: (texto: string) => void;
  onEnviar: () => void;
}

/** La caja y el botón del asistente (PantallaAsistente.tsx). No espera a nadie: se puede escribir otro mientras sale el anterior. */
export function CajaDeCharla({ texto, onCambiar, onEnviar }: Props) {
  const vacio = texto.trim() === '';
  return (
    <View style={estilos.fila}>
      <TextInput
        testID="campo-mensaje"
        accessibilityLabel="Escribe un mensaje"
        placeholder="Escribe aquí…"
        placeholderTextColor={v6.colores.apoyo}
        cursorColor={v6.colores.tinta}
        selectionColor={v6.colores.ambar}
        value={texto}
        onChangeText={onCambiar}
        maxLength={LARGO_MAXIMO}
        multiline
        autoCapitalize="sentences"
        textAlignVertical="top"
        style={estilos.campo}
      />
      <Pressable
        testID="enviar-mensaje"
        accessibilityRole="button"
        accessibilityLabel="Enviar"
        accessibilityState={{ disabled: vacio }}
        disabled={vacio}
        onPress={onEnviar}
        style={({ pressed }) => [estilos.enviar, vacio && estilos.inactivo, pressed && estilos.presionado]}
      >
        <Icono nombre="arriba" tamano={26} color={v6.colores.sobreTinta} />
      </Pressable>
    </View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  campo: {
    flex: 1,
    minHeight: 58,
    maxHeight: 130,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderWidth: 2,
    borderColor: v6.colores.bordeCampo,
    borderRadius: 28,
    backgroundColor: v6.colores.fondo,
    fontFamily: fuentes.regular,
    fontSize: 18,
    lineHeight: 24,
    color: v6.colores.tinta,
  },
  enviar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: v6.colores.tinta,
  },
  inactivo: { opacity: 0.45 },
  presionado: { opacity: 0.8 },
});
