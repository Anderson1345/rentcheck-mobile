// Qué pestañas ve quien tiene cuenta para vivir o buscar: cambian solas al recibir un contrato, al empezar «Mi arriendo» y
// al terminar todo (EA3). Sin portal son las de siempre.
import { useState } from 'react';

import type { ContratoInquilinoResumen, PanelContratoInquilino } from '../api/inquilino';
import type { MiArriendoResumen } from '../api/miArriendo';
import { estaCerrado } from '../componentes/v6/inquilino/formato';
import { useEstadoPortal } from '../consultas/capacidades';
import { usePanelInquilino } from '../consultas/inquilino';
import { useMisArriendos } from '../consultas/miArriendo';
import { useContratoSeleccionado } from './ContratoSeleccionado';

/** `siempre`: sin portal. `vive`: las de siempre más Buscar. `busca`: Buscar, Guardados, Mensajes y Cuenta. */
export type JuegoDePestanas = 'siempre' | 'vive' | 'busca';

const esperaRespuesta = ({ pendientes }: ContratoInquilinoResumen): boolean =>
  Object.values(pendientes ?? {}).some((p) => ((p as { cantidad?: number } | null)?.cantidad ?? 0) > 0);

const debeAlgo = (panel: PanelContratoInquilino | undefined): boolean =>
  ((panel as { periodos_vencidos?: { cantidad: number } } | undefined)?.periodos_vencidos?.cantidad ?? 0) > 0;

/** Ya terminó y no espera nada suyo. Uno cerrado con deuda por pagar sigue mandando. */
const quedaAlgo = (c: ContratoInquilinoResumen) => !estaCerrado(c.estado) || esperaRespuesta(c);

/** null: todavía no se sabe. */
export function juegoDe({
  portal,
  contratos,
  panelDelUltimo,
  propios,
}: {
  portal: boolean;
  contratos: readonly ContratoInquilinoResumen[] | undefined;
  /** El del contrato a la vista, si todos terminaron; `pendiente` mientras llega. */
  panelDelUltimo: PanelContratoInquilino | 'pendiente' | undefined;
  /** `sin-ruta`: un servidor que no los conoce. */
  propios: readonly MiArriendoResumen[] | 'sin-ruta' | undefined;
}): JuegoDePestanas | null {
  if (!portal) return 'siempre';
  if (contratos === undefined) return null;
  if (contratos.some(quedaAlgo)) return 'vive';
  if (contratos.length > 0) {
    if (panelDelUltimo === 'pendiente') return null;
    if (debeAlgo(panelDelUltimo)) return 'vive';
  }
  if (propios === undefined) return null;
  if (propios === 'sin-ruta') return 'busca';
  return propios.some((a) => a.estado === 'ACTIVO') ? 'vive' : 'busca';
}

export function useJuegoDePestanas(): { juego: JuegoDePestanas; seSabe: boolean } {
  const estadoPortal = useEstadoPortal();
  const portal = estadoPortal === 'activo';
  // Mientras no contesta no se sabe si hay portal: la pantalla que se abrió desde un aviso no se cambia por otra.
  const seSabePortal = portal || estadoPortal === 'apagado';
  const { lista, contratoId } = useContratoSeleccionado();
  const contratos = lista.data;
  const todosTerminaron = portal && contratos !== undefined && !contratos.some(quedaAlgo);
  const conContratos = todosTerminaron && contratos.length > 0;
  const panel = usePanelInquilino(contratoId ?? '', conContratos && contratoId !== null);
  const propios = useMisArriendos(todosTerminaron);
  const ahora = !seSabePortal ? null : juegoDe({
    portal,
    contratos,
    panelDelUltimo: conContratos && panel.isPending ? 'pendiente' : panel.data,
    propios: propios.isError ? 'sin-ruta' : propios.data,
  });
  // Mientras se vuelve a saber (o sin conexión) quedan las que ya se veían.
  const [ultimo, setUltimo] = useState<JuegoDePestanas | null>(null);
  if (ahora !== null && ahora !== ultimo) setUltimo(ahora);
  return { juego: ahora ?? ultimo ?? (portal ? 'vive' : 'siempre'), seSabe: ahora !== null };
}
