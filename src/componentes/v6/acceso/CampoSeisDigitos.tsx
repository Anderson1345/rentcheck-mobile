import { type RefObject, useState } from 'react';
import { StyleSheet, Text, TextInput, type TextInputInstance, View } from 'react-native';

import { fuentes, v6 } from '../../../tema';
import { CampoTexto, PieCampo } from '../../CampoTexto';

interface Props {
  valor: string;
  onCambio: (digitos: string) => void;
  onBlur?: () => void;
  error?: string;
  ayuda?: string;
  returnKeyType?: 'next' | 'go' | 'done';
  onSubmitEditing?: () => void;
  inputRef?: RefObject<TextInputInstance | null>;
}

const LARGO = 6;
const NOMBRE = 'Código de verificación';
const soloDigitos = (texto: string) => texto.replace(/\D/g, '').slice(0, LARGO);
/** Teclado numérico y autorrelleno del código que llega al correo. */
const ENTRADA = {
  keyboardType: 'number-pad',
  maxLength: LARGO,
  autoComplete: 'one-time-code',
  textContentType: 'oneTimeCode',
} as const;

/** El código entre otros campos (poner una contraseña nueva). */
export function CampoSeisDigitos({ onCambio, ...resto }: Props) {
  return (
    <CampoTexto
      {...resto}
      {...ENTRADA}
      etiqueta="Código"
      etiquetaAccesible={NOMBRE}
      onCambio={(texto) => onCambio(soloDigitos(texto))}
    />
  );
}

/**
 * El código solo, en seis casillas. Hay un único campo, transparente, encima de todas: así se puede pegar, corregir y
 * dejar que el teléfono lo rellene.
 */
export function CasillasCodigo({ valor, onCambio, onBlur, error, ayuda, inputRef, ...entrada }: Props) {
  const [enfocado, setEnfocado] = useState(false);
  const actual = Math.min(valor.length, LARGO - 1);
  return (
    <View style={estilos.contenedor}>
      <View>
        <View
          testID="casillas-codigo"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={estilos.fila}
        >
          {Array.from({ length: LARGO }, (_, i) => (
            <View
              key={i}
              style={[
                estilos.casilla,
                enfocado && i === actual && estilos.actual,
                error ? estilos.conError : null,
              ]}
            >
              <Text maxFontSizeMultiplier={1.3} style={estilos.digito}>
                {valor[i] ?? ''}
              </Text>
            </View>
          ))}
        </View>
        <TextInput
          {...entrada}
          {...ENTRADA}
          ref={inputRef}
          value={valor}
          onChangeText={(texto) => onCambio(soloDigitos(texto))}
          onFocus={() => setEnfocado(true)}
          onBlur={() => {
            setEnfocado(false);
            onBlur?.();
          }}
          caretHidden
          accessibilityLabel={NOMBRE}
          style={estilos.entrada}
        />
      </View>
      <PieCampo error={error} ayuda={ayuda} />
    </View>
  );
}

const c = v6.colores;
const estilos = StyleSheet.create({
  contenedor: { gap: 8 },
  fila: { flexDirection: 'row', gap: 8 },
  casilla: {
    flex: 1,
    height: 66,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: v6.medidas.radioCampo,
    borderWidth: 2,
    borderColor: c.relleno,
    backgroundColor: c.relleno,
  },
  actual: { borderColor: c.tinta },
  conError: { borderColor: c.rojo },
  digito: { fontFamily: fuentes.extranegrita, fontSize: 26, lineHeight: 34, color: c.tinta },
  entrada: {
    ...StyleSheet.absoluteFill,
    padding: 0,
    fontFamily: fuentes.extranegrita,
    fontSize: 26,
    color: 'transparent',
    backgroundColor: 'transparent',
  },
});
