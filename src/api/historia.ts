// La historia del arriendo y el cierre de un mes (BK1-C), iguales para los dos roles.

import { api } from './cliente';
import type { ConServidorViejo } from './compatibilidad';
import type { Rol, ServicioAlDia } from './servicios';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
export type GrupoHistoria = Esquemas['GrupoHistoria'];
export type EntradaHistoria = Esquemas['EntradaHistoriaDto'];
export type TipoEntradaHistoria = Esquemas['TipoEntradaHistoria'];
export type PaginaHistoria = Esquemas['PaginaHistoriaDto'];
export type EntradaHistoriaUnidad = Esquemas['EntradaHistoriaUnidadDto'];
export type CierreMes = Omit<
  ConServidorViejo<Esquemas['CierreMesDto'], 'descuentos' | 'cobros' | 'cuotas' | 'entregas'>,
  'servicios'
> & { servicios: ServicioAlDia[] };

const contrato = (rol: Rol, contratoId: string) =>
  `${rol === 'arrendador' ? '' : '/inquilino'}/contratos/${encodeURIComponent(contratoId)}`;

const LIMITE = 20;

export const obtenerHistoria = (
  rol: Rol,
  contratoId: string,
  grupo: GrupoHistoria | null,
  cursor?: string,
) =>
  api.get<PaginaHistoria>(
    `${contrato(rol, contratoId)}/historia?limite=${LIMITE}${grupo ? `&grupo=${grupo}` : ''}${
      cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''
    }`,
  );

/** Todos los arriendos de un lugar y su ficha. Solo la ve quien arrienda. */
export const obtenerHistoriaDeUnidad = (
  inmuebleId: string,
  unidadId: string,
  grupo: GrupoHistoria | null,
  cursor?: string,
) =>
  api.get<Esquemas['PaginaHistoriaUnidadDto']>(
    `/inmuebles/${encodeURIComponent(inmuebleId)}/unidades/${encodeURIComponent(unidadId)}/historia?limite=${LIMITE}${
      grupo ? `&grupo=${grupo}` : ''
    }${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
  );

/** `mes` "AAAA-MM". 409 MES_SIN_TERMINAR si todavía corre. */
export const obtenerCierre = (rol: Rol, contratoId: string, mes: string) =>
  api.get<CierreMes>(`${contrato(rol, contratoId)}/meses/${mes}/cierre`);

/** La huella es la del cierre que se leyó: 409 CIERRE_CAMBIO si ya no es ese. */
export const aceptarCierre = (rol: Rol, contratoId: string, mes: string, huella: string) =>
  api.post<CierreMes>(`${contrato(rol, contratoId)}/meses/${mes}/cierre/conforme`, { huella });

// Los PDF se bajan con el token (no hay URL firmada): ver utilidades/documentos.ts.
export const rutaHistoriaPdf = (rol: Rol, contratoId: string, grupo: GrupoHistoria | null) =>
  `${contrato(rol, contratoId)}/historia/pdf${grupo ? `?grupo=${grupo}` : ''}`;
export const rutaCierrePdf = (rol: Rol, contratoId: string, mes: string) =>
  `${contrato(rol, contratoId)}/meses/${mes}/cierre/pdf`;
export const rutaHojaEmpresaPdf = (contratoId: string) =>
  `${contrato('arrendador', contratoId)}/hoja-empresa/pdf`;
