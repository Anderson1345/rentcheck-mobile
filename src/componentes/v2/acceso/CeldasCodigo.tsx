import { useEffect, useState } from 'react';
import { Animated, StyleSheet, TextInput, View } from 'react-native';

import { fuentes, v2 } from '../../../tema';
import { TextoV2 } from '../TextoV2';
import { useReducirMovimiento } from '../useReducirMovimiento';

/** El código de activación tiene 8 caracteres (RC-XXXX-XXXX); «RC-» es el prefijo fijo. */
const CELDAS = 8;

/** Los caracteres del cuerpo del código que ya se escribieron, sin el prefijo «RC» ni los guiones. */
export function cuerpoDelCodigo(valor: string): string {
  const limpio = valor.replace(/-/g, '');
  return limpio.startsWith('RC') ? limpio.slice(2) : limpio;
}

interface Props {
  /** El código tal como lo formatea `formatearCodigoEscrito` («RC-AB3D-9K»). */
  valor: string;
  onCambio: (texto: string) => void;
  /** Código vencido, inválido o mal formado: las celdas se tiñen de brasa y tiemblan una vez. */
  error?: boolean;
  onSubmitEditing?: () => void;
  accessibilityLabel?: string;
  testID?: string;
}

/**
 * El código como seis… ocho «ventanas»: cada carácter escrito enciende una celda en ámbar. Un TextInput
 * invisible, del tamaño de las celdas, recibe lo que se escribe (y el pegado) con el mismo
 * `accessibilityLabel` del campo anterior; las celdas solo lo dibujan. Con error se tiñen de brasa y
 * tiemblan (no con «reducir movimiento»).
 */
export function CeldasCodigo({
  valor,
  onCambio,
  error = false,
  onSubmitEditing,
  accessibilityLabel = 'Código de activación',
  testID = 'celdas-codigo',
}: Props) {
  const reducir = useReducirMovimiento();
  const [temblor] = useState(() => new Animated.Value(0));
  const cuerpo = cuerpoDelCodigo(valor);

  useEffect(() => {
    if (!error || reducir) {
      temblor.setValue(0);
      return undefined;
    }
    const animacion = Animated.sequence([
      Animated.timing(temblor, { toValue: -6, duration: 90, useNativeDriver: false }),
      Animated.timing(temblor, { toValue: 6, duration: 90, useNativeDriver: false }),
      Animated.timing(temblor, { toValue: -6, duration: 90, useNativeDriver: false }),
      Animated.timing(temblor, { toValue: 0, duration: 90, useNativeDriver: false }),
    ]);
    animacion.start();
    return () => animacion.stop();
  }, [error, reducir, temblor]);

  return (
    <Animated.View testID={testID} style={[estilos.fila, { transform: [{ translateX: temblor }] }]}>
      <TextoV2 variante="etiquetaGrupo" color={v2.acceso.textoTer} style={estilos.prefijo}>
        RC-
      </TextoV2>
      {Array.from({ length: CELDAS }, (_, i) => {
        const caracter = cuerpo[i];
        const encendida = caracter !== undefined;
        return (
          <View
            key={i}
            testID={`celda-${i}`}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
              estilos.celda,
              i === 4 && estilos.tras4,
              encendida && !error && estilos.encendida,
              error && estilos.conError,
            ]}
          >
            <TextoV2
              variante="tituloFila"
              color={error ? v2.acceso.texto : v2.colores.tinta}
              style={estilos.caracter}
            >
              {caracter ?? ''}
            </TextoV2>
          </View>
        );
      })}
      <TextInput
        value={valor}
        onChangeText={onCambio}
        onSubmitEditing={onSubmitEditing}
        accessibilityLabel={accessibilityLabel}
        autoCapitalize="characters"
        autoCorrect={false}
        spellCheck={false}
        returnKeyType="go"
        cursorColor={v2.colores.ambar}
        selectionColor={v2.colores.ambar}
        // Cubre las celdas sin verse: tocar cualquiera abre el teclado.
        caretHidden
        style={estilos.entrada}
      />
    </Animated.View>
  );
}

const estilos = StyleSheet.create({
  fila: { flexDirection: 'row', alignItems: 'center', gap: 5, height: 58 },
  prefijo: { width: 28 },
  celda: {
    flex: 1,
    height: 58,
    maxWidth: 46,
    borderTopLeftRadius: 23,
    borderTopRightRadius: 23,
    borderBottomLeftRadius: 6,
    borderBottomRightRadius: 6,
    borderWidth: 2,
    borderColor: v2.acceso.borde,
    backgroundColor: v2.acceso.celdaVacia,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tras4: { marginLeft: 7 },
  encendida: { backgroundColor: v2.colores.ambar, borderColor: v2.colores.ambar },
  conError: { backgroundColor: v2.acceso.errorFondo, borderColor: v2.acceso.errorBorde },
  caracter: { fontSize: 22, lineHeight: 26, letterSpacing: 0 },
  entrada: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    // Texto transparente: solo importa que reciba el teclado y el pegado.
    color: 'transparent',
    opacity: 0.02,
    fontFamily: fuentes.seminegrita,
    fontSize: 16,
  },
});
