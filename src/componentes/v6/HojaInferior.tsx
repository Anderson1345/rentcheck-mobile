import type { ReactNode } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { v6 } from '../../tema';
import { GuardaEscrito, useGuardaEscrito } from './escrito';
import { HojaSinGuardar } from './HojaSinGuardar';
import { ContextoMarco } from './MarcoConexion';
import { useReducirMovimiento } from './useReducirMovimiento';

interface Props {
  visible: boolean;
  /** Tocar fuera de la hoja o el gesto «atrás» del sistema. */
  onCerrar: () => void;
  /** Lo que dice el lector de pantalla al abrirla («Rechazar comprobante»). */
  accessibilityLabel: string;
  children: ReactNode;
  /** Lo que se escribe aquí se guarda solo: cerrarla no pregunta. */
  conBorrador?: boolean;
  testID?: string;
}

/**
 * Hoja que sube desde abajo sobre un velo de tinta: fondo blanco, esquinas de 30 arriba y el contenido
 * que se desplaza si el teléfono es pequeño o el teclado está abierto.
 * Con «reducir movimiento» aparece sin deslizarse. Cerrarla por fuera con algo escrito pregunta primero.
 */
export function HojaInferior({
  visible,
  onCerrar,
  accessibilityLabel,
  children,
  conBorrador = false,
  testID = 'hoja-inferior',
}: Props) {
  const reducir = useReducirMovimiento();
  const { bottom } = useSafeAreaInsets();
  const guarda = useGuardaEscrito({ activa: !conBorrador });
  const cerrar = () => guarda.pedir(onCerrar);
  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducir ? 'none' : 'slide'}
      onRequestClose={cerrar}
      statusBarTranslucent
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={estilos.marco}
      >
        <Pressable
          testID={`${testID}-velo`}
          accessibilityRole="button"
          accessibilityLabel="Cerrar hoja"
          onPress={cerrar}
          style={estilos.velo}
        />
        <View
          testID={testID}
          accessibilityViewIsModal
          accessibilityLabel={accessibilityLabel}
          style={[estilos.hoja, { paddingBottom: Math.max(bottom, 16) + 10 }]}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {/* Lo que carga o falla aquí se dice aquí, no en la pantalla de atrás. */}
            <ContextoMarco.Provider value={null}>
              <GuardaEscrito guarda={guarda}>{children}</GuardaEscrito>
            </ContextoMarco.Provider>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
      {guarda.preguntando ? <HojaSinGuardar onSeguir={guarda.seguir} onSalir={guarda.salir} /> : null}
    </Modal>
  );
}

const estilos = StyleSheet.create({
  marco: { flex: 1, justifyContent: 'flex-end' },
  velo: { ...StyleSheet.absoluteFill, backgroundColor: v6.colores.velo },
  hoja: {
    maxHeight: '88%',
    backgroundColor: v6.colores.fondo,
    borderTopLeftRadius: v6.medidas.radioBanda,
    borderTopRightRadius: v6.medidas.radioBanda,
    paddingTop: 28,
    paddingHorizontal: v6.medidas.margen,
  },
});
