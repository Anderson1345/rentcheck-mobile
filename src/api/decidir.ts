// Los contratos cerca de su fin sin nada decidido (BK1 F12). El servidor los ordena por fecha límite y dice cómo han
// pagado, sin puntaje ni recomendación. Tipos GENERADOS desde el OpenAPI.
import { api } from './cliente';
import type { components } from './tipos.gen';

export type ContratoPorDecidir = components['schemas']['ContratoPorDecidirDto'];

/** Un servidor publicado antes que la app lo toma por el id de un contrato y responde 400 o 404. */
export const listarPorDecidir = () => api.get<ContratoPorDecidir[]>('/contratos/por-decidir');
