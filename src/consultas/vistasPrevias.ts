// Vistas previas de incremento y prórroga (P1-A2, B-90): solo lectura, sin guardar nada. Cada valor
// pedido (porcentaje o meses) tiene su propia clave: una respuesta que llega tarde se guarda en SU clave y
// no pisa lo que se muestra para el valor actual. Dependen de la fecha de hoy (el incremento rige desde
// hoy) y no se reutilizan entre visitas: staleTime 0 y, mientras se vuelve a pedir, cuentan como cargando.
import { useQuery } from '@tanstack/react-query';

import {
  type DatosPrimerCobro,
  obtenerVistaPreviaIncremento,
  obtenerVistaPreviaPrimerCobro,
  obtenerVistaPreviaProrroga,
} from '../api/contratos';
import type { BorradorContrato } from '../contratos/esquemas';
import { RETRASO_VISTA_PREVIA_MS, useValorConRetraso } from '../contratos/vistaPrevia';
import { compararFechas } from '../utilidades/fechas';

export const clavesVistasPrevias = {
  primerCobro: (datos: DatosPrimerCobro | null) =>
    ['vistas-previas', 'primer-cobro', datos] as const,
  incremento: (id: string, porcentaje: number | undefined) =>
    ['vistas-previas', 'incremento', id, porcentaje ?? 'ipc'] as const,
  prorroga: (id: string, meses: number | undefined) =>
    ['vistas-previas', 'prorroga', id, meses ?? 'inicial'] as const,
};

/** `porcentaje` undefined = el IPC del año anterior. `habilitada` false = no se pide (valor ilegible). */
export function useVistaPreviaIncremento(
  id: string,
  porcentaje: number | undefined,
  habilitada: boolean,
) {
  return useQuery({
    queryKey: clavesVistasPrevias.incremento(id, porcentaje),
    queryFn: () => obtenerVistaPreviaIncremento(id, porcentaje),
    enabled: habilitada,
    staleTime: 0,
    retry: false,
  });
}

/** `meses` undefined = el término inicial del contrato. */
export function useVistaPreviaProrroga(id: string, meses: number | undefined, habilitada: boolean) {
  return useQuery({
    queryKey: clavesVistasPrevias.prorroga(id, meses),
    queryFn: () => obtenerVistaPreviaProrroga(id, meses),
    enabled: habilitada,
    staleTime: 0,
    retry: false,
  });
}

type CamposPrimerCobro = Pick<
  BorradorContrato,
  'canonCentavos' | 'fechaInicio' | 'fechaFin' | 'diaPago'
>;

/** Los datos para pedir el primer cobro, o null mientras falte alguno o no sirva. */
function datosPrimerCobro(v: CamposPrimerCobro): DatosPrimerCobro | null {
  const diaPago = /^\d{1,2}$/.test(v.diaPago.trim()) ? Number(v.diaPago) : 0;
  if (!v.canonCentavos || v.canonCentavos <= 0 || diaPago < 1 || diaPago > 31) return null;
  if (!v.fechaInicio || !v.fechaFin || compararFechas(v.fechaFin, v.fechaInicio) <= 0) return null;
  return {
    fechaInicio: v.fechaInicio,
    fechaFin: v.fechaFin,
    diaPago,
    canonCentavos: v.canonCentavos,
  };
}

/** El primer cobro del contrato que se está armando (G-3); undefined si aún no se sabe o falló. */
export function usePrimerCobro(valores: CamposPrimerCobro) {
  const clave = JSON.stringify(datosPrimerCobro(valores));
  const { valor, esperando } = useValorConRetraso(clave, RETRASO_VISTA_PREVIA_MS);
  const datos = JSON.parse(valor) as DatosPrimerCobro | null;
  const consulta = useQuery({
    queryKey: clavesVistasPrevias.primerCobro(datos),
    queryFn: () => obtenerVistaPreviaPrimerCobro(datos!),
    enabled: datos !== null,
    staleTime: 60_000,
    retry: false,
  });
  return esperando ? undefined : consulta.data;
}
