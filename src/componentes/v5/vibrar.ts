// Vibraciones de la v5 (LEEME §2.4). Son un adorno de lo que ya se ve en pantalla: nunca lanzan error y
// no hacen nada en web ni en pruebas.
import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

function intentar(vibracion: () => Promise<unknown>): void {
  if (Platform.OS === 'web' || process.env.JEST_WORKER_ID !== undefined) return;
  try {
    void vibracion().catch(() => undefined);
  } catch {
    // Sin motor de vibración o sin el módulo nativo: se sigue sin vibrar.
  }
}

/** Algo quedó hecho: pago aprobado, comprobante enviado, aviso registrado. */
export function vibrarExito(): void {
  intentar(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
}

/** Algo se rechazó o pide atención. */
export function vibrarAdvertencia(): void {
  intentar(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning));
}

/** Un toque corto: se eligió o se copió algo. */
export function vibrarSeleccion(): void {
  intentar(() => Haptics.selectionAsync());
}
