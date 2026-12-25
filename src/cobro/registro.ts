// Registro de cortesía "un recordatorio al día por contrato" (P1-A2). Solo se guarda la fecha (día de
// Bogotá, "AAAA-MM-DD") del último recordatorio de cada contrato, en el llavero del teléfono
// (expo-secure-store, ya instalado: no se agrega ninguna dependencia). No es una garantía legal: vive en
// este dispositivo y se pierde si se desinstala la app. Si el llavero falla, se recuerda en memoria
// durante la sesión.
import * as SecureStore from 'expo-secure-store';

const PREFIJO = 'rentcheck_recordatorio_';
/** Qué contratos tienen algo guardado: el llavero no se puede recorrer y al cerrar la cuenta hay que borrarlo todo. */
const CLAVE_INDICE = 'rentcheck_recordatorios';
const FORMATO_DIA = /^\d{4}-\d{2}-\d{2}$/;

const enMemoria = new Map<string, string>();

const oyentes = new Set<() => void>();

/** Avisa cuando se registra un recordatorio: dos pantallas abiertas a la vez deben saberlo. */
export function suscribirRecordatorios(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

// Las claves de SecureStore admiten solo letras, números, ".", "-" y "_".
const claveDe = (contratoId: string) => `${PREFIJO}${contratoId.replace(/[^A-Za-z0-9._-]/g, '_')}`;

/** El día del último recordatorio de ese contrato, o null. */
export async function leerRecordatorio(contratoId: string): Promise<string | null> {
  const clave = claveDe(contratoId);
  try {
    const valor = await SecureStore.getItemAsync(clave);
    if (valor !== null && FORMATO_DIA.test(valor)) return valor;
    return valor === null ? (enMemoria.get(clave) ?? null) : null;
  } catch {
    return enMemoria.get(clave) ?? null;
  }
}

export async function guardarRecordatorio(contratoId: string, dia: string): Promise<void> {
  const clave = claveDe(contratoId);
  enMemoria.set(clave, dia);
  try {
    await SecureStore.setItemAsync(clave, dia);
    const claves = await leerIndice();
    if (!claves.includes(clave)) {
      await SecureStore.setItemAsync(CLAVE_INDICE, JSON.stringify([...claves, clave]));
    }
  } catch {
    // Se queda en memoria.
  }
  oyentes.forEach((oyente) => oyente());
}

async function leerIndice(): Promise<string[]> {
  try {
    const claves: unknown = JSON.parse((await SecureStore.getItemAsync(CLAVE_INDICE)) ?? '[]');
    return Array.isArray(claves)
      ? claves.filter((c): c is string => typeof c === 'string' && c.startsWith(PREFIJO))
      : [];
  } catch {
    return [];
  }
}

/** Al cerrar la cuenta. */
export async function borrarRecordatorios(): Promise<void> {
  const claves = new Set([...(await leerIndice()), ...enMemoria.keys()]);
  enMemoria.clear();
  await Promise.allSettled([...claves].map((clave) => SecureStore.deleteItemAsync(clave)));
  await SecureStore.deleteItemAsync(CLAVE_INDICE);
}

export async function yaSeRecordoHoy(contratoId: string, hoy: string): Promise<boolean> {
  return (await leerRecordatorio(contratoId)) === hoy;
}

/** Solo para pruebas. */
export function reiniciarRegistroEnMemoria(): void {
  enMemoria.clear();
}
