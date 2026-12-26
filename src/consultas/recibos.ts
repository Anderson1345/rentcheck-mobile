// Consultas y emisión de recibos y paz y salvo (N1-A). Las claves cuelgan de la raíz de cada rol
// (arrendador: "contratos", como los pagos y los documentos; inquilino: "inquilino"): aprobar un pago
// refresca el recibo del arrendador y el cierre de sesión limpia todo. Lo que se guarda en la caché NO
// lleva la URL firmada (caduca y es sensible): cada descarga vuelve a pedir el recurso.

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { ErrorApi, pudoLlegar } from '../api/cliente';
import {
  emitirPazYSalvo,
  listarPazYSalvo,
  listarPazYSalvoInquilino,
  listarRecibos,
  listarRecibosDeContrato,
  obtenerRecibo,
  obtenerVistaPreviaPazYSalvo,
  obtenerReciboInquilino,
  type PedidoPazYSalvo,
  sinUrlPagoConRecibo,
  sinUrlPazYSalvo,
  sinUrlRecibo,
} from '../api/recibos';
import { mensajeDeErrorPazYSalvo, type MotivoPazYSalvo, motivoPazYSalvo } from '../pagos/pazYSalvo';
import { STALE_TIME_CONTRATOS_MS, STALE_TIME_DOCUMENTOS_MS } from './contratos';

export const clavesRecibos = {
  /** Arrendador: cuelgan de "contratos" (aprobar o rechazar un pago ya los invalida). */
  recibo: (pagoId: string) => ['contratos', 'recibos', 'pago', pagoId] as const,
  recibosDeContrato: (contratoId: string) =>
    ['contratos', 'recibos', 'contrato', contratoId] as const,
  pazYSalvo: (contratoId: string) => ['contratos', 'paz-y-salvo', contratoId] as const,
  /** Inquilino: cuelgan de "inquilino", con el id del contrato. */
  recibosInquilino: (contratoId: string) =>
    ['inquilino', 'contrato', contratoId, 'recibos'] as const,
  reciboInquilino: (contratoId: string, pagoId: string) =>
    ['inquilino', 'contrato', contratoId, 'recibos', 'pago', pagoId] as const,
  pazYSalvoInquilino: (contratoId: string) =>
    ['inquilino', 'contrato', contratoId, 'paz-y-salvo'] as const,
};

/** El recibo de un pago aprobado (arrendador). Solo se pide cuando `habilitada`. */
export function useRecibo(pagoId: string, habilitada: boolean) {
  return useQuery({
    queryKey: clavesRecibos.recibo(pagoId),
    queryFn: async () => sinUrlRecibo(await obtenerRecibo(pagoId)),
    staleTime: STALE_TIME_DOCUMENTOS_MS,
    enabled: habilitada,
  });
}

/** Los pagos aprobados de un contrato con su recibo, en una sola petición (arrendador, G-13). */
export function useRecibosDeContrato(contratoId: string, habilitada = true) {
  return useQuery({
    queryKey: clavesRecibos.recibosDeContrato(contratoId),
    queryFn: async () => (await listarRecibosDeContrato(contratoId)).map(sinUrlPagoConRecibo),
    staleTime: STALE_TIME_DOCUMENTOS_MS,
    enabled: habilitada,
  });
}

const leerPazYSalvo = async (contratoId: string) =>
  (await listarPazYSalvo(contratoId)).map(sinUrlPazYSalvo);

export function usePazYSalvo(contratoId: string) {
  return useQuery({
    queryKey: clavesRecibos.pazYSalvo(contratoId),
    queryFn: () => leerPazYSalvo(contratoId),
    staleTime: STALE_TIME_CONTRATOS_MS,
  });
}

/** Lo que diría el completo. Siempre fresco: es lo que se va a firmar. */
export function useVistaPreviaPazYSalvo(contratoId: string) {
  return useQuery({
    queryKey: [...clavesRecibos.pazYSalvo(contratoId), 'vista-previa'],
    queryFn: () => obtenerVistaPreviaPazYSalvo(contratoId),
    staleTime: 0,
    gcTime: 0,
  });
}

export function usePazYSalvoInquilino(contratoId: string) {
  return useQuery({
    queryKey: clavesRecibos.pazYSalvoInquilino(contratoId),
    queryFn: async () => (await listarPazYSalvoInquilino(contratoId)).map(sinUrlPazYSalvo),
    staleTime: STALE_TIME_CONTRATOS_MS,
    // Pueden acabar de pedir que se anule: lo guardado no lo sabe.
    refetchOnMount: 'always',
  });
}

/** Pagos aprobados del contrato con su recibo (o null), del más reciente al más antiguo. */
export function useRecibosInquilino(contratoId: string, habilitada = true) {
  return useQuery({
    queryKey: clavesRecibos.recibosInquilino(contratoId),
    queryFn: async () => (await listarRecibos(contratoId)).map(sinUrlPagoConRecibo),
    staleTime: STALE_TIME_CONTRATOS_MS,
    enabled: habilitada,
  });
}

/** El recibo de un pago aprobado (inquilino): pedirlo lo crea si todavía no existía. */
export function useReciboInquilino(contratoId: string, pagoId: string) {
  return useQuery({
    queryKey: clavesRecibos.reciboInquilino(contratoId, pagoId),
    queryFn: async () => sinUrlRecibo(await obtenerReciboInquilino(contratoId, pagoId)),
    staleTime: STALE_TIME_DOCUMENTOS_MS,
  });
}

// ---- Emitir el paz y salvo (arrendador) ----

export type FaseEmision = 'inactivo' | 'enviando' | 'verificando' | 'incierto';

export interface ErrorEmision {
  mensaje: string;
  /** El motivo del 409 (para ofrecer "Ir a Validar pagos"); null en cualquier otro error. */
  motivo: MotivoPazYSalvo | null;
}

export const MENSAJE_EMISION_SIN_CONFIRMAR =
  'No pudimos confirmar si se emitió. Revisa la lista antes de intentarlo de nuevo.';
const MENSAJE_EMISION_SIN_LISTA =
  'No pudimos confirmar si se emitió ni leer la lista. Toca "Verificar".';

/**
 * Emitir el paz y salvo. El doble toque no repite la petición. Un 409 se explica por su motivo. Sin
 * respuesta (tiempo agotado o sin red) NO se da por emitido ni por fallido: se vuelve a leer la lista y
 * solo entonces se deja reintentar (el servidor es idempotente por día: repetir devuelve el de hoy).
 */
export function useEmitirPazYSalvo(contratoId: string) {
  const cliente = useQueryClient();
  const [fase, setFase] = useState<FaseEmision>('inactivo');
  const [error, setError] = useState<ErrorEmision | null>(null);
  const [emitido, setEmitido] = useState<{ etiqueta: string; nuevo: boolean } | null>(null);
  const enCurso = useRef(false);

  /** Vuelve a leer la lista del servidor; false si no se pudo. */
  async function releerLista(): Promise<boolean> {
    try {
      await cliente.fetchQuery({
        queryKey: clavesRecibos.pazYSalvo(contratoId),
        queryFn: () => leerPazYSalvo(contratoId),
        staleTime: 0,
      });
      return true;
    } catch {
      return false;
    }
  }

  async function comprobar(): Promise<void> {
    setFase('verificando');
    const leida = await releerLista();
    if (leida) {
      setFase('inactivo');
      setError({ mensaje: MENSAJE_EMISION_SIN_CONFIRMAR, motivo: null });
    } else {
      setFase('incierto');
      setError({ mensaje: MENSAJE_EMISION_SIN_LISTA, motivo: null });
    }
  }

  async function emitir(pedido?: PedidoPazYSalvo): Promise<void> {
    if (enCurso.current) return;
    enCurso.current = true;
    setFase('enviando');
    setError(null);
    setEmitido(null);
    try {
      const resultado = await (pedido
        ? emitirPazYSalvo(contratoId, pedido)
        : emitirPazYSalvo(contratoId));
      setEmitido({ etiqueta: resultado.documento.etiqueta, nuevo: resultado.creado });
      await cliente.invalidateQueries({ queryKey: clavesRecibos.pazYSalvo(contratoId) });
      setFase('inactivo');
    } catch (falla) {
      if (pudoLlegar(falla)) {
        await comprobar();
      } else {
        setFase('inactivo');
        setError({
          mensaje: mensajeDeErrorPazYSalvo(falla),
          motivo:
            falla instanceof ErrorApi && falla.codigo === 'PAZ_Y_SALVO_NO_PROCEDE'
              ? motivoPazYSalvo(falla.detalles)
              : null,
        });
      }
    } finally {
      enCurso.current = false;
    }
  }

  /** "Verificar": otra lectura de la lista cuando ni siquiera se pudo comprobar. */
  async function verificar(): Promise<void> {
    if (enCurso.current) return;
    enCurso.current = true;
    setError(null);
    try {
      await comprobar();
    } finally {
      enCurso.current = false;
    }
  }

  return { fase, error, emitido, emitir, verificar };
}
