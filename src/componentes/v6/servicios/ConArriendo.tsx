// De qué arriendo se habla, igual para los dos roles: el tablero, los recibos y el cierre son las mismas pantallas.
import type { Href } from 'expo-router';
import type { ReactNode } from 'react';

import type { EstadoContratoApi } from '../../../api/contratos';
import type { ContratoInquilinoDetalle } from '../../../api/inquilino';
import type { Rol } from '../../../api/servicios';
import { useDetalleInquilino } from '../../../consultas/inquilino';
import { primerNombre } from '../../../pagos/presentacion';
import { CargaContrato } from '../../contratos/AccionesContrato';
import { ContratoNoEncontrado } from '../../inquilino/PortalInquilino';

export interface Arriendo {
  rol: Rol;
  contratoId: string;
  estado: EstadoContratoApi;
  /** Primer nombre de la otra parte. */
  otra: string;
  /** «Apto 202». */
  lugar: string;
  /** El primer mes con cuentas, «AAAA-MM», hasta donde se sabe. */
  primerMes: string;
  /** Solo quien arrienda. */
  inmuebleId: string | null;
  unidadId: string;
}

export type PantallaArriendo =
  | 'al-dia'
  | 'servicio'
  | 'subir-recibo'
  | 'pago-recibo'
  | 'anular-recibo'
  | 'estado-cuenta'
  | 'partes'
  | 'reclamar'
  | 'historia'
  | 'saldo'
  | 'otros-cobros'
  | 'acuerdo'
  | 'proponer-acuerdo'
  | 'expediente'
  | 'cartas'
  | 'carta'
  | 'guardar-carta'
  | 'paz-y-salvo'
  | 'anular-paz'
  | 'entrega'
  | 'acta'
  | 'comparar'
  | 'inventario'
  | 'fotos';

export const rutaArriendo = (
  { rol, contratoId }: Pick<Arriendo, 'rol' | 'contratoId'>,
  pantalla: PantallaArriendo | null,
  params: Record<string, string> = {},
): Href =>
  ({
    pathname: `/${rol === 'arrendador' ? 'contrato' : 'mi-contrato'}/[id]${pantalla ? `/${pantalla}` : ''}`,
    params: { id: contratoId, ...params },
  }) as unknown as Href;

/** La pantalla de un mes («AAAA-MM»). */
export const rutaMes = (arriendo: Pick<Arriendo, 'rol' | 'contratoId'>, mes: string): Href =>
  ({
    pathname: `/${arriendo.rol === 'arrendador' ? 'contrato' : 'mi-contrato'}/[id]/mes/[periodo]`,
    params: { id: arriendo.contratoId, periodo: mes },
  }) as unknown as Href;

export function ConArriendo({
  rol,
  contratoId,
  titulo,
  children,
}: {
  rol: Rol;
  contratoId: string;
  /** Mientras carga o si falla. */
  titulo: string;
  children: (arriendo: Arriendo) => ReactNode;
}) {
  if (rol === 'arrendador') {
    return (
      <CargaContrato id={contratoId} titulo={titulo}>
        {(c) =>
          children({
            rol,
            contratoId,
            estado: c.estado,
            otra: primerNombre(c.inquilino.nombre),
            lugar: c.unidad.nombre,
            primerMes: (c.cuentas_desde ?? c.fecha_inicio).slice(0, 7),
            inmuebleId: c.unidad.inmueble_id ?? null,
            unidadId: c.unidad.id,
          })
        }
      </CargaContrato>
    );
  }
  return (
    <CargaContrato<ContratoInquilinoDetalle>
      id={contratoId}
      titulo={titulo}
      respaldo="/mi-panel"
      usar={useDetalleInquilino}
      noEncontrado={() => <ContratoNoEncontrado />}
    >
      {(c) =>
        children({
          rol,
          contratoId,
          estado: c.estado,
          otra: c.arrendador ? primerNombre(c.arrendador.nombre) : 'Tu arrendador',
          lugar: c.unidad?.nombre ?? '',
          primerMes: c.fecha_inicio.slice(0, 7),
          inmuebleId: null,
          unidadId: c.unidad?.id ?? '',
        })
      }
    </CargaContrato>
  );
}
