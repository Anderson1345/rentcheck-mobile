import type { ReactNode } from 'react';

import type { UnidadInmueble } from '../../../api/inmuebles';
import { claveFotoUnidad } from '../../../consultas/inmuebles';
import { claveCachePortada } from '../../../inmuebles/claveImagen';
import type { TemaV6 } from '../../../tema';
import { CabeceraLugar } from '../Cabeceras';
import { dibujoDeUnidad } from '../lugares';
import type { RenovarFoto } from '../useFotoConRelevo';

/** Lo que comparten una unidad con contrato y una libre. */
export interface PropsUnidad {
  inmuebleId: string;
  direccion: string;
  unidad: UnidadInmueble;
  /** Su puesto en el inmueble: el mismo dibujo que en la cuadrícula. */
  orden: number;
  /** Es la única del inmueble: aquí se llega directo desde la lista, sin pasar por él. */
  unica: boolean;
  renovar: RenovarFoto;
  onVolver: () => void;
}

/** La foto del lugar y su franja: cómo se llama, quién o desde cuándo y, si toca hacer algo, su botón. */
export function CabeceraUnidad({
  direccion,
  unidad,
  orden,
  unica,
  renovar,
  onVolver,
  tema,
  frase,
  children,
}: PropsUnidad & { tema: TemaV6; frase: string | null; children?: ReactNode }) {
  return (
    <CabeceraLugar
      testID="cabecera-unidad"
      tema={tema}
      uri={unidad.foto_principal_url}
      claveCache={claveCachePortada(claveFotoUnidad(unidad.id), unidad.foto_principal_url)}
      dibujo={dibujoDeUnidad(unidad.tipo, orden)}
      descripcion={`Foto de ${unidad.nombre}`}
      renovar={renovar}
      onVolver={onVolver}
      titulo={unidad.nombre}
      // Con varias, la dirección ya se vio en el inmueble.
      bajada={[frase, unica ? direccion : null].filter(Boolean).join('\n') || undefined}
    >
      {children}
    </CabeceraLugar>
  );
}
