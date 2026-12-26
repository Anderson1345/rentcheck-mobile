// Un arreglo ya cargado para las pantallas que cuelgan de él: espera, error o no encontrado se dicen igual en todas.
import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';

import type { DetalleArrendador, DetalleInquilino } from '../../../api/mantenimiento';
import { esNoEncontrado, useContratoInquilino } from '../../../consultas/inquilino';
import { useMiSolicitud, useSolicitud } from '../../../consultas/mantenimiento';
import { primerNombre } from '../../../pagos/presentacion';
import { useVolver } from '../../navegacion/useVolver';
import { CabeceraTitulo } from '../Cabeceras';
import { ErrorConReintento } from '../ErrorConReintento';
import { EstadoVacio } from '../EstadoVacio';
import { Esqueleto } from '../Esqueleto';
import { Pantalla } from '../Pantalla';

interface Consulta<D> {
  data: D | undefined;
  isPending: boolean;
  error: unknown;
  refetch: (opciones?: { throwOnError?: boolean }) => Promise<{ data?: D }>;
}

export interface Cargado<D> {
  arreglo: D;
  /** Primer nombre de la otra persona, o «tu inquilino» si no se sabe. */
  otra: string;
  /** Con throwOnError: un fallo de red llega a quien abre el archivo. */
  refrescar: () => Promise<D | undefined>;
}

function Marco<D>({
  consulta,
  titulo,
  children,
}: {
  consulta: Consulta<D>;
  titulo: string;
  children: (arreglo: D) => ReactNode;
}) {
  const volver = useVolver('/');
  if (consulta.data !== undefined) return children(consulta.data);
  return (
    <Pantalla cabecera={<CabeceraTitulo titulo={titulo} onVolver={volver} />}>
      {consulta.isPending ? (
        <Esqueleto filas={3} />
      ) : esNoEncontrado(consulta.error) ? (
        <EstadoVacio
          dibujo="herramientas"
          titulo="No encontramos este arreglo"
          detalle="Puede que ya no exista o que no tengas acceso."
        />
      ) : (
        <ErrorConReintento
          que="el arreglo"
          error={consulta.error}
          onReintentar={() => void consulta.refetch()}
        />
      )}
    </Pantalla>
  );
}

export const otraDelArreglo = (arreglo: Pick<DetalleArrendador, 'inquilino'>) =>
  arreglo.inquilino.nombre ? primerNombre(arreglo.inquilino.nombre) : 'tu inquilino';

export function ConArregloArrendador({
  titulo = 'Un arreglo',
  children,
}: {
  titulo?: string;
  children: (cargado: Cargado<DetalleArrendador>) => ReactNode;
}) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const consulta = useSolicitud(id);
  const refrescar = async () => (await consulta.refetch({ throwOnError: true })).data;
  return (
    <Marco consulta={consulta} titulo={titulo}>
      {(arreglo) => children({ arreglo, otra: otraDelArreglo(arreglo), refrescar })}
    </Marco>
  );
}

/** El nombre de quien arrienda no viene con el arreglo: se lee del contrato. Sin él, se dice «tu arrendador». */
export function useNombreDeQuienArrienda(contratoId: string | null | undefined): string {
  const nombre = useContratoInquilino(contratoId ?? '', Boolean(contratoId)).data?.arrendador
    ?.nombre;
  return nombre ? primerNombre(nombre) : 'tu arrendador';
}

export function ConArregloInquilino({
  titulo = 'Un arreglo',
  children,
}: {
  titulo?: string;
  children: (cargado: Cargado<DetalleInquilino>) => ReactNode;
}) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const consulta = useMiSolicitud(id);
  const otra = useNombreDeQuienArrienda(consulta.data?.contrato_id);
  const refrescar = async () => (await consulta.refetch({ throwOnError: true })).data;
  return (
    <Marco consulta={consulta} titulo={titulo}>
      {(arreglo) => children({ arreglo, otra, refrescar })}
    </Marco>
  );
}
