// Preferencias de avisos al celular (BK1-C). Registrar el celular no se hace todavía: necesita un APK.

import { api } from './cliente';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
export type PreferenciasAvisos = Esquemas['PreferenciasDto'];
export type GrupoAviso = Esquemas['GrupoAviso'];

export const obtenerPreferencias = () => api.get<PreferenciasAvisos>('/avisos/preferencias');

export const cambiarPreferencia = (grupo: GrupoAviso, activo: boolean) =>
  api.patch<PreferenciasAvisos>('/avisos/preferencias', { preferencias: [{ grupo, activo }] });
