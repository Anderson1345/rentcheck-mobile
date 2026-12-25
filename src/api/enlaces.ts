// Enlaces privados (BK1-B). La `url` solo viene al crearlo: se comparte y se olvida. Nunca se guarda, se
// registra ni entra en la caché de consultas.

import { api } from './cliente';
import type { components } from './tipos.gen';

type Esquemas = components['schemas'];
export type Enlace = Esquemas['EnlaceDto'];
export type EnlaceCreado = Esquemas['EnlaceCreadoDto'];
export type PropositoEnlace = Esquemas['PropositoEnlace'];
export type EstadoEnlace = Esquemas['EstadoEnlace'];

export const crearEnlace = (pagoId: string, proposito: PropositoEnlace) =>
  api.post<EnlaceCreado>(`/pagos/${encodeURIComponent(pagoId)}/enlaces`, { proposito });

export const listarEnlaces = () => api.get<Enlace[]>('/enlaces');

export const anularEnlace = (id: string) =>
  api.post<Enlace>(`/enlaces/${encodeURIComponent(id)}/anular`);
