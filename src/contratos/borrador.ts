// El borrador del contrato nuevo (RD5-5, decisión 6 del LEEME v5): UNO solo, cifrado en expo-secure-store
// porque lleva cédula y teléfono, de un solo arrendador y de menos de 2 KB. Sin fotos. Nada va a logs.

import * as SecureStore from 'expo-secure-store';
import { z } from 'zod';

import type { BorradorContrato } from './esquemas';

export const CLAVE_BORRADOR = 'borrador_contrato_v1';
export const MAX_BYTES_BORRADOR = 2048;
/** 2: el paso va de 0 a 7. En la 1 iba de 0 a 5; los datos son los mismos. */
const VERSION_BORRADOR = 2;

export interface BorradorGuardado {
  /** Índice del paso en que se dejó (0 = Unidad). */
  paso: number;
  datos: BorradorContrato;
  /** La persona escribió el arriendo (habilita «Usar el canon base»). */
  canonEditado: boolean;
  /** La persona eligió la fecha de inicio (no se pisa al cambiar de unidad). */
  inicioManual: boolean;
  /** Salió de un borrador del asistente: la clave de ese mensaje (ver asistente/conversacion). */
  delAsistente?: string;
  /** Salió de una conversación del portal: al crearlo se dice cuál y a esa persona le llega para aceptarlo. */
  deConversacion?: { id: string; nombre: string };
}

/** De dónde salió, para saber si dos borradores son el mismo contrato. Sin origen, uno hecho desde cero. */
export const origenDe = (b: BorradorGuardado | null | undefined): string | undefined =>
  b?.deConversacion ? `conversacion:${b.deConversacion.id}` : b?.delAsistente;

export type ResultadoGuardar = 'GUARDADO' | 'DEMASIADO_GRANDE' | 'FALLO';

const texto = z.string();
const textoONulo = z.string().nullable();
const enteroONulo = z.number().int().nullable();

const esquema = z.object({
  version: z.union([z.literal(1), z.literal(VERSION_BORRADOR)]),
  arrendadorId: texto.min(1),
  paso: z.number().int().min(0).max(7),
  canonEditado: z.boolean(),
  inicioManual: z.boolean(),
  delAsistente: texto.optional(),
  deConversacion: z.object({ id: texto.min(1), nombre: texto }).optional(),
  datos: z.object({
    inmuebleId: textoONulo,
    unidadId: textoONulo,
    plantilla: z.enum(['VIVIENDA_URBANA_LEY_820', 'LOCAL_COMERCIAL', 'PARQUEADERO']).nullable(),
    modoInquilino: z.enum(['nuevo', 'existente']),
    inquilinoId: textoONulo,
    nombre: texto,
    documento: texto,
    telefono: texto,
    canonCentavos: enteroONulo,
    diaPago: texto,
    formaPago: texto,
    datosRecaudo: texto,
    depositoCentavos: enteroONulo,
    fechaInicio: texto,
    fechaFin: texto,
    duracionMeses: enteroONulo,
    datosFiador: texto,
    condiciones: texto,
  }),
});

/**
 * El paso de un borrador de seis pasos en los ocho de ahora: los cinco primeros son los mismos y «Revisar» es el
 * último. Garantías y condiciones, que estaban en Revisar, siguen en los datos y se leen en Respaldo y Reglas.
 */
const pasoAlDia = (version: number, paso: number) => (version === 1 && paso === 5 ? 7 : paso);

const oyentes = new Set<() => void>();

/** Avisa cuando el borrador se guarda o se borra (la fila «Continuar borrador» se actualiza sola). */
export function suscribirBorrador(oyente: () => void): () => void {
  oyentes.add(oyente);
  return () => {
    oyentes.delete(oyente);
  };
}

const avisar = () => oyentes.forEach((oyente) => oyente());

/** Bytes en UTF-8 (sin TextEncoder, que no siempre está en el motor del teléfono). */
function bytesUtf8(cadena: string): number {
  let total = 0;
  for (const caracter of cadena) {
    const punto = caracter.codePointAt(0) as number;
    total += punto < 0x80 ? 1 : punto < 0x800 ? 2 : punto < 0x10000 ? 3 : 4;
  }
  return total;
}

export async function guardarBorrador(
  arrendadorId: string,
  borrador: BorradorGuardado,
): Promise<ResultadoGuardar> {
  const contenido = JSON.stringify({ version: VERSION_BORRADOR, arrendadorId, ...borrador });
  if (bytesUtf8(contenido) >= MAX_BYTES_BORRADOR) return 'DEMASIADO_GRANDE';
  try {
    await SecureStore.setItemAsync(CLAVE_BORRADOR, contenido);
  } catch {
    return 'FALLO';
  }
  avisar();
  return 'GUARDADO';
}

export async function borrarBorrador(): Promise<void> {
  try {
    await SecureStore.deleteItemAsync(CLAVE_BORRADOR);
  } catch {
    // Sin llavero no hay nada que hacer: el de otro usuario igual se ignora al leer.
    return;
  }
  avisar();
}

/** El borrador de este arrendador. El de otro usuario, de otra versión o ilegible se borra. */
export async function leerBorrador(arrendadorId: string): Promise<BorradorGuardado | null> {
  let contenido: unknown;
  try {
    contenido = await SecureStore.getItemAsync(CLAVE_BORRADOR);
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
  const imposible = leido.success && leido.data.version === 1 && leido.data.paso > 5;
  if (!leido.success || imposible || leido.data.arrendadorId !== arrendadorId) {
    await borrarBorrador();
    return null;
  }
  const { version, datos, canonEditado, inicioManual, delAsistente, deConversacion } = leido.data;
  const paso = pasoAlDia(version, leido.data.paso);
  return {
    paso,
    datos,
    canonEditado,
    inicioManual,
    ...(delAsistente ? { delAsistente } : {}),
    ...(deConversacion ? { deConversacion } : {}),
  };
}
