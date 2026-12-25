import { useQueries, useQuery } from '@tanstack/react-query';

import {
  type DatosFactura,
  type DestinoFactura,
  type FacturaServicio,
  listarFacturasDeInmueble,
  obtenerAlDia,
  obtenerMisServicios,
  obtenerServicios,
  pagarFactura,
  type Rol,
  subirFacturaServicio,
} from '../api/servicios';

/** Las facturas traen URLs firmadas: no se consideran frescas por mucho tiempo. */
const FRESCO_MS = 60_000;

/** Cuelgan de la raíz de cada rol: un cambio en pagos, facturas o partes refresca el tablero. */
export const clavesServicios = {
  alDia: (rol: Rol, contratoId: string, mes: string | null) =>
    rol === 'arrendador'
      ? (['contratos', 'al-dia', contratoId, mes] as const)
      : (['inquilino', 'contrato', contratoId, 'al-dia', mes] as const),
  deUnidad: (unidadId: string) => ['inmuebles', 'servicios', unidadId] as const,
  mios: (contratoId: string) => ['inquilino', 'contrato', contratoId, 'servicios'] as const,
  facturasDeInmueble: (inmuebleId: string, mes: string | null) =>
    ['inmuebles', 'facturas', inmuebleId, mes] as const,
};

/** `mes` null: el actual, que lo dice el servidor. */
export function useAlDia(rol: Rol, contratoId: string, mes: string | null = null, habilitada = true) {
  return useQuery({
    queryKey: clavesServicios.alDia(rol, contratoId, mes),
    queryFn: () => obtenerAlDia(rol, contratoId, mes ?? undefined),
    staleTime: FRESCO_MS,
    enabled: habilitada && contratoId !== '',
  });
}

export function useServicios(inmuebleId: string, unidadId: string) {
  return useQuery({
    queryKey: clavesServicios.deUnidad(unidadId),
    queryFn: () => obtenerServicios(inmuebleId, unidadId),
    staleTime: FRESCO_MS,
    enabled: inmuebleId !== '' && unidadId !== '',
  });
}

/** Los de varias unidades a la vez: para saber cuáles reparten un recibo. */
export function useServiciosDeUnidades(inmuebleId: string, unidadIds: readonly string[]) {
  return useQueries({
    queries: unidadIds.map((unidadId) => ({
      queryKey: clavesServicios.deUnidad(unidadId),
      queryFn: () => obtenerServicios(inmuebleId, unidadId),
      staleTime: FRESCO_MS,
    })),
  });
}

export function useMisServicios(contratoId: string, habilitada = true) {
  return useQuery({
    queryKey: clavesServicios.mios(contratoId),
    queryFn: () => obtenerMisServicios(contratoId),
    staleTime: FRESCO_MS,
    enabled: habilitada && contratoId !== '',
  });
}

export function useFacturasDeInmueble(inmuebleId: string, mes: string | null = null) {
  return useQuery({
    queryKey: clavesServicios.facturasDeInmueble(inmuebleId, mes),
    queryFn: () => listarFacturasDeInmueble(inmuebleId, mes ?? undefined),
    staleTime: FRESCO_MS,
    enabled: inmuebleId !== '',
  });
}

/** El recibo quedó guardado, pero su comprobante de pago no se pudo subir. */
export class ErrorComprobantePendiente extends Error {
  constructor(
    readonly factura: FacturaServicio,
    readonly causa: unknown,
  ) {
    super('El recibo quedó guardado; falta el comprobante del pago.');
    this.name = 'ErrorComprobantePendiente';
    Object.setPrototypeOf(this, ErrorComprobantePendiente.prototype);
  }
}

/**
 * Sube la factura. Con recibo y comprobante son dos envíos: si el segundo falla, la factura ya existe y se
 * dice (reintentar solo repite el comprobante, no crea otra factura).
 */
export async function subirFactura(
  destino: DestinoFactura,
  datos: DatosFactura,
  clave: string,
  yaSubida: FacturaServicio | null = null,
): Promise<FacturaServicio> {
  const factura = yaSubida ?? (await subirFacturaServicio(destino, datos, clave));
  if (!datos.foto || !datos.comprobante) return factura;
  try {
    return await pagarFactura(
      destino.rol,
      destino.contratoId ?? '',
      factura.id,
      datos.pagadaEn ?? null,
      datos.comprobante,
    );
  } catch (causa) {
    throw new ErrorComprobantePendiente(factura, causa);
  }
}
