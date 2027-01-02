// La ficha de una unidad (BK1-B): sus datos y las fotos por espacio. Las URLs de las fotos caducan.

import { api, type ArchivoSubida } from './cliente';
import type { ConServidorViejo } from './compatibilidad';
import type { FotoInventario } from './inventario';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
/** El ascensor llegó con el portal. */
export type DatosFicha = ConServidorViejo<Esquemas['DatosFichaDto'], 'ascensor'>;
/** La miniatura y si salió con alguien viviendo ahí llegaron con el portal. */
export type FotoFicha = ConServidorViejo<
  Esquemas['FotoFichaDto'],
  'miniatura_url' | 'con_alguien_viviendo' | 'mostrar_habitada'
>;
export type Ficha = Omit<Esquemas['FichaUnidadDto'], 'datos' | 'fotos'> & { datos: DatosFicha; fotos: FotoFicha[] };
export type CambiosFicha = Esquemas['ActualizarFichaDto'];
export type FaltaDeFicha = Ficha['faltan'][number];

const base = (inmuebleId: string, unidadId: string) =>
  `/inmuebles/${encodeURIComponent(inmuebleId)}/unidades/${encodeURIComponent(unidadId)}`;

export const obtenerFicha = (inmuebleId: string, unidadId: string) =>
  api.get<Ficha>(`${base(inmuebleId, unidadId)}/ficha`);

export const actualizarFicha = (inmuebleId: string, unidadId: string, cambios: CambiosFicha) =>
  api.patch<Ficha>(`${base(inmuebleId, unidadId)}/ficha`, cambios);

export const subirFotoFicha = (
  inmuebleId: string,
  unidadId: string,
  foto: ArchivoSubida,
  espacio: string,
  clave: string,
  /** Solo con un servidor que la conozca: uno de antes rechaza el envío. */
  miniatura?: ArchivoSubida | null,
) =>
  api.subirArchivo<FotoFicha>(
    `${base(inmuebleId, unidadId)}/fotos`,
    'foto',
    foto,
    { espacio },
    {
      encabezados: { 'Idempotency-Key': clave },
      ...(miniatura ? { otro: { campo: 'miniatura', archivo: miniatura } } : {}),
    },
  );

/** Todas las fotos de la ficha, en el orden nuevo. 409 FOTOS_DESACTUALIZADAS si cambiaron. */
export const ordenarFotosFicha = (inmuebleId: string, unidadId: string, ids: string[]) =>
  api.patch<Ficha>(`${base(inmuebleId, unidadId)}/fotos/orden`, { ids });

export const actualizarFotoFicha = (
  inmuebleId: string,
  unidadId: string,
  fotoId: string,
  cambios: Esquemas['ActualizarFotoFichaDto'],
) =>
  api.patch<FotoFicha>(
    `${base(inmuebleId, unidadId)}/fotos/${encodeURIComponent(fotoId)}`,
    cambios,
  );

export const quitarFotoFicha = (inmuebleId: string, unidadId: string, fotoId: string) =>
  api.delete<Ficha>(`${base(inmuebleId, unidadId)}/fotos/${encodeURIComponent(fotoId)}`);

/** La entrega parte de estas fotos de la ficha, tal como están. */
export const crearEntregaDesdeFicha = (contratoId: string, ids: string[]) =>
  api.post<FotoInventario[]>(
    `/contratos/${encodeURIComponent(contratoId)}/fotos-inventario/desde-ficha`,
    { ids },
  );
