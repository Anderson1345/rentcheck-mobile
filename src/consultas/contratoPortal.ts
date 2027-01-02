// Del anuncio al contrato: el que va casi lleno (quien arrienda) y el que espera que lo acepten (quien busca).
import { useQuery } from '@tanstack/react-query';

import { obtenerContratoLleno, obtenerContratoPorAceptar } from '../api/conversaciones';
import { ErrorApi } from '../api/cliente';
import { esCodigo } from '../api/errores';
import { clavesConversaciones } from './clavesPortal';

export const useContratoLleno = (id: string, habilitada = true) =>
  useQuery({
    queryKey: clavesConversaciones.contratoLleno(id),
    queryFn: () => obtenerContratoLleno(id),
    enabled: id !== '' && habilitada,
  });

/** De esta conversación ya salió uno: cuál. */
export function contratoQueYaSalio(falla: unknown): string | null {
  if (!esCodigo(falla, 'CONVERSACION_CON_CONTRATO') || !(falla instanceof ErrorApi)) return null;
  const id = (falla.detalles as { contrato_id?: unknown } | undefined)?.contrato_id;
  return typeof id === 'string' ? id : null;
}

/** La dirección del PDF vence en 1 hora: se pide otra vez justo antes de abrirlo. */
export const useContratoPorAceptar = (id: string) =>
  useQuery({
    queryKey: clavesConversaciones.contratoPorAceptar(id),
    queryFn: () => obtenerContratoPorAceptar(id),
    enabled: id !== '',
  });
