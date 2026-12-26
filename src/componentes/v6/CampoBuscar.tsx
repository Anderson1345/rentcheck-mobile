import { useState } from 'react';
import { StyleSheet, TextInput, View } from 'react-native';

import { tipografiaV6, v6 } from '../../tema';
import { Icono } from './Icono';

interface Props {
  valor: string;
  onCambiar: (texto: string) => void;
  /** Qué se puede escribir («Busca o pregunta algo»). También es su nombre para el lector de pantalla. */
  indicacion: string;
  accessibilityLabel?: string;
  onEnviar?: () => void;
  /** Se abrió para escribir. */
  autoFocus?: boolean;
  testID?: string;
}

/** Campo de píldora con lupa. */
export function CampoBuscar({ valor, onCambiar, indicacion, accessibilityLabel, onEnviar, autoFocus, testID }: Props) {
  const [escribiendo, setEscribiendo] = useState(false);
  return (
    <View style={[estilos.campo, escribiendo && estilos.activo]}>
      <Icono nombre="lupa" tamano={24} />
      <TextInput
        testID={testID}
        accessibilityLabel={accessibilityLabel ?? indicacion}
        value={valor}
        autoFocus={autoFocus}
        onChangeText={onCambiar}
        onFocus={() => setEscribiendo(true)}
        onBlur={() => setEscribiendo(false)}
        onSubmitEditing={onEnviar}
        placeholder={indicacion}
        placeholderTextColor={v6.colores.apoyo}
        returnKeyType="search"
        autoCorrect={false}
        style={estilos.texto}
      />
    </View>
  );
}

const estilos = StyleSheet.create({
  campo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 62,
    paddingHorizontal: 18,
    borderRadius: 31,
    borderWidth: 2,
    borderColor: v6.colores.bordeCampo,
    backgroundColor: v6.colores.fondo,
  },
  activo: { borderColor: v6.colores.tinta },
  texto: { ...tipografiaV6.cuerpo, lineHeight: undefined, flex: 1, minWidth: 0, minHeight: 56, padding: 0, color: v6.colores.tinta },
});
