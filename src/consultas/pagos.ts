import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ErrorApi, pudoLlegar } from '../api/cliente';
import {
  type FiltroPagos,
  listarMisPagos,
  listarPagos,
  listarPagosDeContrato,
  listarTodosLosPagosDeContrato,
  obtenerPago,
  type PagoRespuesta,
  reportarPago,
} from '../api/pagos';
import type { AccionContrato } from '../contratos/acciones';
import { type FuenteDetalle, useAccionContrato } from '../contratos/useAccionContrato';
import { clavesContratos, STALE_TIME_CONTRATOS_MS, STALE_TIME_DOCUMENTOS_MS } from './contratos';
import { clavesInquilino } from './inquilino';

/** Pagos reportados por el inquilino en un contrato. Traen URLs firmadas: no se guardan en otro lado. */
export function useMisPagos(contratoId: string, habilitada = true) {
  return useQuery({
    queryKey: clavesInquilino.pagos(contratoId),
    queryFn: () => listarMisPagos(contratoId),
    staleTime: STALE_TIME_CONTRATOS_MS,
    enabled: habilitada,
  });
}

/** Pone en la lista el pago como lo acaba de responder el servidor: la pantalla cambia sin esperar el refresco. */
export function useActualizarMiPago(contratoId: string) {
  const cliente = useQueryClient();
  return (pago: PagoRespuesta) =>
    cliente.setQueryData<PagoRespuesta[]>(clavesInquilino.pagos(contratoId), (lista) =>
      lista?.map((p) => (p.id === pago.id ? { ...p, ...pago } : p)),
    );
}

/**
 * Reportar un pago. Al terminar bien se vuelven a pedir los pagos, el estado de cuenta (el período
 * pasa a EN_REVISION) y el panel del contrato, más la lista de contratos (su estado de pago).
 */
export function useReportarPagoMutacion(contratoId: string) {
  const cliente = useQueryClient();
  const refrescar = async () => {
    await Promise.all([
      cliente.invalidateQueries({ queryKey: clavesInquilino.pagos(contratoId) }),
      cliente.invalidateQueries({ queryKey: clavesInquilino.estadoCuenta(contratoId) }),
      cliente.invalidateQueries({ queryKey: clavesInquilino.panel(contratoId) }),
      cliente.invalidateQueries({ queryKey: clavesInquilino.contratos, exact: true }),
    ]);
  };
  return useMutation({
    mutationFn: reportarPago,
    onSuccess: refrescar,
    // Sin respuesta puede que haya quedado, y un 409 es que la cuenta cambió mientras se escribía.
    onError: (falla) => {
      if (pudoLlegar(falla) || (falla instanceof ErrorApi && falla.status === 409)) void refrescar();
    },
  });
}

// ---- Arrendador (E7-B) ----

/**
 * Los pagos del arrendador cuelgan de la clave "contratos" (como el detalle, los documentos y el
 * estado de cuenta): una sola invalidación tras aprobar o rechazar refresca la lista, el pago, el
 * estado de cuenta y el detalle del contrato.
 */
export const clavesPagos = {
  todos: clavesContratos.todos,
  lista: (estado: FiltroPagos) => ['contratos', 'pagos', 'lista', estado] as const,
  /** `null`: en cualquier estado. */
  deContrato: (contratoId: string, estado: FiltroPagos | null) =>
    ['contratos', 'pagos', 'contrato', contratoId, estado] as const,
  detalle: (id: string) => ['contratos', 'pagos', 'detalle', id] as const,
};

export function usePagos(estado: FiltroPagos, habilitada = true) {
  return useQuery({
    queryKey: clavesPagos.lista(estado),
    queryFn: () => listarPagos(estado),
    staleTime: 30_000,
    enabled: habilitada,
  });
}

/** Los pagos de un solo contrato, en un estado (G-13). Un servidor que no filtre no mezcla los de otro. */
export function usePagosDeContrato(contratoId: string, estado: FiltroPagos, habilitada = true) {
  return useQuery({
    queryKey: clavesPagos.deContrato(contratoId, estado),
    queryFn: () => listarPagosDeContrato(contratoId, estado),
    staleTime: 30_000,
    select: (pagos) => pagos.filter((p) => p.contrato_id === contratoId),
    enabled: habilitada,
  });
}

/** Todos los de un contrato con una sola petición, para una pantalla que muestra varios estados a la vez. */
export function useTodosLosPagosDeContrato(contratoId: string, habilitada = true) {
  return useQuery({
    queryKey: clavesPagos.deContrato(contratoId, null),
    queryFn: () => listarTodosLosPagosDeContrato(contratoId),
    staleTime: 30_000,
    select: (pagos) => pagos.filter((p) => p.contrato_id === contratoId),
    enabled: habilitada,
  });
}

/** La URL firmada del comprobante caduca: el pago no se considera fresco por mucho tiempo. */
export function usePago(id: string) {
  return useQuery({
    queryKey: clavesPagos.detalle(id),
    queryFn: () => obtenerPago(id),
    staleTime: STALE_TIME_DOCUMENTOS_MS,
  });
}

/**
 * De dónde lee `useAccionContrato` el pago para verificar tras "sin respuesta" y qué invalida. La
 * acción se aplicó si el pago, que estaba PENDIENTE, ya está en el estado esperado.
 */
export const FUENTE_PAGO: FuenteDetalle<PagoRespuesta> = {
  obtener: (id) => obtenerPago(id),
  claves: { todos: clavesPagos.todos, detalle: clavesPagos.detalle },
  huboCambio: (accion, antes, despues) => {
    if (antes.estado !== 'PENDIENTE') return false;
    if (accion === 'aprobarPago') return despues.estado === 'APROBADO';
    if (accion === 'rechazarPago') return despues.estado === 'RECHAZADO';
    return false;
  },
};

/** Aprobar o rechazar: doble toque bloqueado, éxito que refresca todo, "sin respuesta" verificado. */
export function useAccionPago(
  pagoId: string,
  accion: Extract<AccionContrato, 'aprobarPago' | 'rechazarPago'>,
) {
  return useAccionContrato<unknown, unknown, PagoRespuesta>(pagoId, accion, FUENTE_PAGO);
}
