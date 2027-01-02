// La búsqueda vigente y lo que se está editando, solo en memoria; la última búsqueda, además, en el teléfono. La pantalla de
// filtros es una sola: cambia la búsqueda principal, el borrador de un aviso o lo que se entendió de las palabras de alguien,
// según desde dónde se abrió.
import * as SecureStore from 'expo-secure-store';
import { useEffect, useSyncExternalStore } from 'react';
import { z } from 'zod';

import type { BusquedaGuardada, Filtros, FrecuenciaBusqueda, OrdenBusqueda } from '../api/portal';

export type DestinoDeFiltros = 'principal' | 'aviso' | 'dicha';
/** Cada parte de la frase, que abre los filtros en ese punto. */
export type ParteDeBusqueda = 'tipo' | 'habitaciones' | 'zonas' | 'valor' | 'detalles';

interface Estado {
  principal: Filtros;
  aviso: Filtros;
  /** La guardada que se está cambiando; null si el aviso es nuevo. */
  avisoDe: { id: string; frecuencia: FrecuenciaBusqueda } | null;
  /** Lo que se entendió en «Dilo con tus palabras». */
  dicha: Filtros;
  orden: OrdenBusqueda;
  editando: { destino: DestinoDeFiltros; parte: ParteDeBusqueda | null };
  /** Ya se sabe si había una guardada. Antes no se busca: se pediría dos veces. */
  leida: boolean;
}

export const CLAVE_ULTIMA_BUSQUEDA = 'portal_ultima_busqueda';
/** Lo que recibe el llavero con seguridad. */
const MAXIMO_GUARDADO = 1_900;

const TIPOS = ['APARTAMENTO', 'CASA', 'LOCAL', 'PARQUEADERO', 'HABITACION'] as const;
const ORDENES = ['NUEVOS', 'PRECIO', 'TAMANO'] as const;
const siONo = z.boolean().optional();
const esquema = z.object({
  filtros: z.object({
    tipo: z.enum(TIPOS).optional(),
    ciudad: z.string().min(1).max(100).optional(),
    zonas: z.array(z.string().min(1).max(100)).max(20).optional(),
    maximo_centavos: z.number().int().positive().optional(),
    habitaciones_minimas: z.number().int().min(1).max(20).optional(),
    mascotas: siONo,
    amoblado: siONo,
    parqueadero: siONo,
    sin_codeudor: siONo,
    ascensor: siONo,
    con_historia: siONo,
  }),
  orden: z.enum(ORDENES),
});

const ABIERTA: Estado = {
  principal: {},
  aviso: {},
  avisoDe: null,
  dicha: {},
  orden: 'NUEVOS',
  editando: { destino: 'principal', parte: null },
  leida: false,
};
let estado = ABIERTA;
let leyendo: Promise<void> | null = null;
const oyentes = new Set<() => void>();
const suscribir = (oyente: () => void) => {
  oyentes.add(oyente);
  return () => void oyentes.delete(oyente);
};
function poner(cambios: Partial<Estado>): void {
  estado = { ...estado, ...cambios };
  oyentes.forEach((oyente) => oyente());
}

/** Solo lo que se pidió: lo que da igual no está. */
export const sinVacios = (filtros: Filtros): Filtros =>
  Object.fromEntries(
    Object.entries(filtros).filter(([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0)),
  );

/** La lee una sola vez. Lo que la persona haya cambiado mientras tanto manda. */
export function leerUltimaBusqueda(): Promise<void> {
  leyendo ??= (async () => {
    let guardada: z.infer<typeof esquema> | null = null;
    try {
      const texto = await SecureStore.getItemAsync(CLAVE_ULTIMA_BUSQUEDA);
      const leida = texto ? esquema.safeParse(JSON.parse(texto)) : null;
      guardada = leida?.success ? leida.data : null;
    } catch {
      // Sin ella se empieza abierta.
    }
    if (estado.leida) return;
    poner({ leida: true, ...(guardada ? { principal: sinVacios(guardada.filtros), orden: guardada.orden } : {}) });
  })();
  return leyendo;
}

async function recordar(): Promise<void> {
  const texto = JSON.stringify({ filtros: estado.principal, orden: estado.orden });
  try {
    if (texto.length > MAXIMO_GUARDADO) await SecureStore.deleteItemAsync(CLAVE_ULTIMA_BUSQUEDA);
    else await SecureStore.setItemAsync(CLAVE_ULTIMA_BUSQUEDA, texto);
  } catch {
    // Sigue en memoria.
  }
}

export function ponerFiltros(destino: DestinoDeFiltros, filtros: Filtros): void {
  const limpios = sinVacios(filtros);
  if (destino === 'aviso') return poner({ aviso: limpios });
  if (destino === 'dicha') return poner({ dicha: limpios });
  poner({ principal: limpios, leida: true });
  void recordar();
}

export function ponerOrden(orden: OrdenBusqueda): void {
  poner({ orden, leida: true });
  void recordar();
}

/** Antes de abrir RUTA_AVISAME: uno nuevo con esos filtros, o uno que ya está guardado. */
export const empezarAviso = (filtros: Filtros, de: BusquedaGuardada | null = null): void =>
  poner({ aviso: sinVacios(filtros), avisoDe: de && { id: de.id, frecuencia: de.frecuencia } });

/** Antes de abrir RUTA_FILTROS: qué se cambia y por dónde se empieza. */
export const editarFiltros = (destino: DestinoDeFiltros, parte: ParteDeBusqueda | null = null): void =>
  poner({ editando: { destino, parte } });

export const leerBusqueda = (): Readonly<Estado> => estado;

/** Al cerrar la cuenta. */
export async function olvidarBusqueda(): Promise<void> {
  poner({ ...ABIERTA, leida: true });
  await SecureStore.deleteItemAsync(CLAVE_ULTIMA_BUSQUEDA);
}

/** Solo para pruebas: como al abrir la app. */
export function reiniciarBusqueda(): void {
  leyendo = null;
  poner(ABIERTA);
}

export function useBusqueda(): Readonly<Estado> {
  const actual = useSyncExternalStore(suscribir, leerBusqueda);
  useEffect(() => void leerUltimaBusqueda(), []);
  return actual;
}
