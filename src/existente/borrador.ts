// El borrador de «Ya vive alguien ahí»: uno solo, aparte del de contrato nuevo, cifrado en expo-secure-store porque lleva
// el nombre y el celular de otra persona. De un solo arrendador. Nada va a logs.
import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';

import type { DatosExistente } from './reglas';

export const CLAVE_BORRADOR_EXISTENTE = 'borrador_existente_v1';

export interface BorradorExistente {
  /** 0 a 2. */
  paso: number;
  datos: DatosExistente;
  /**
   * La clave del envío que se intentó con estos mismos datos y no se sabe si quedó. Se guarda para que cerrar la app y
   * volver a enviar no registre el arriendo dos veces.
   */
  clave: string | null;
}

const texto = z.string();
const esquema = z.object({
  version: z.literal(1),
  arrendadorId: texto.min(1),
  paso: z.number().int().min(0).max(2),
  clave: texto.nullable(),
  datos: z.object({
    unidadId: texto.nullable(),
    lugar: z.enum(['NUEVO', 'MIO']),
    lugarNombre: texto,
    direccion: texto,
    ciudad: texto,
    tipo: z.enum(['APARTAMENTO', 'CASA', 'HABITACION', 'LOCAL', 'PARQUEADERO']).nullable(),
    inquilinoId: texto.nullable(),
    nombre: texto,
    telefono: texto,
    canonCentavos: z.number().int().nullable(),
    diaPago: texto,
    inicio: texto,
    fin: texto,
    acuerdo: z.enum(['DE_PALABRA', 'ESCRITO']).nullable(),
    ultimoAumento: texto,
    desde: z.enum(['ENTRANTE', 'ESTE', 'INICIO']),
    debe: z.boolean(),
    saldoCentavos: z.number().int().nullable(),
  }),
});

const oyentes = new Set<() => void>();

export function suscribirBorradorExistente(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

const avisar = () => oyentes.forEach((oyente) => oyente());

/** false: este teléfono no lo pudo guardar. */
export async function guardarBorradorExistente(
  arrendadorId: string,
  borrador: BorradorExistente,
): Promise<boolean> {
  try {
    await SecureStore.setItemAsync(
      CLAVE_BORRADOR_EXISTENTE,
      JSON.stringify({ version: 1, arrendadorId, ...borrador }),
    );
  } catch {
    return false;
  }
  avisar();
  return true;
}

export async function borrarBorradorExistente(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(CLAVE_BORRADOR_EXISTENTE);
  } catch {
    return;
  }
  avisar();
}

/** El de esta persona. El de otra cuenta, de otra versión o ilegible se borra. */
export async function leerBorradorExistente(
  arrendadorId: string,
): Promise<BorradorExistente | null> {
  let contenido: unknown;
  try {
    contenido = await SecureStore.getItemAsync(CLAVE_BORRADOR_EXISTENTE);
  } catch {
    return null;
  }
  if (typeof contenido !== 'string') return null;
  let valor: unknown = null;
  try {
    valor = JSON.parse(contenido);
  } catch {
    valor = null;
  }
  const leido = esquema.safeParse(valor);
  if (!leido.success || leido.data.arrendadorId !== arrendadorId) {
    await borrarBorradorExistente();
    return null;
  }
  const { paso, datos, clave } = leido.data;
  return { paso, datos, clave };
}
