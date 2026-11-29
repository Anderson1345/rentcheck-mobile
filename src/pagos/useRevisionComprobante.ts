import { useMutation } from '@tanstack/react-query';
import { useRef } from 'react';

import { type DatosLectura, leerComprobante } from '../api/lectorComprobante';
import type { Comprobante } from '../utilidades/comprobante';
import { mensajeDeErrorLectura } from './lecturaComprobante';

const claveDe = (d: { comprobante: { uri: string }; periodo?: string }) =>
  `${d.comprobante.uri}|${d.periodo ?? ''}`;

/**
 * Revisión del comprobante con IA (RP20-B). Mutación informativa: no invalida nada ni guarda nada. El
 * resultado (o el error) solo vale para la foto y el período con que se pidió: si cambian, deja de
 * mostrarse aunque una respuesta vieja llegue tarde. Un segundo toque mientras se revisa la misma foto
 * no repite la llamada.
 */
export function useRevisionComprobante(actual: { comprobante: Comprobante | null; periodo: string }) {
  const enCurso = useRef<string | null>(null);
  const mutacion = useMutation({
    mutationFn: leerComprobante,
    retry: false,
    onSettled: (_datos, _error, variables) => {
      if (enCurso.current === claveDe(variables)) enCurso.current = null;
    },
  });

  const vigente =
    mutacion.variables !== undefined &&
    actual.comprobante !== null &&
    claveDe(mutacion.variables) === claveDe({ comprobante: actual.comprobante, periodo: actual.periodo });

  function revisar(datos: DatosLectura) {
    const clave = claveDe(datos);
    if (enCurso.current === clave) return;
    enCurso.current = clave;
    mutacion.mutate(datos);
  }

  function reiniciar() {
    enCurso.current = null;
    mutacion.reset();
  }

  return {
    revisar,
    reiniciar,
    revisando: vigente && mutacion.isPending,
    resultado: vigente ? (mutacion.data ?? null) : null,
    error: vigente && mutacion.isError ? mensajeDeErrorLectura(mutacion.error) : null,
  };
}
