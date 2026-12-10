// Pestañas de la barra inferior v5: las mismas rutas de navegacion/configuracion, con las etiquetas y
// los iconos del rediseño. Las claves (nombres de ruta) salen de allá para que no puedan divergir.
import {
  type ClaveArrendador,
  type ClaveInquilino,
  PESTANAS_ARRENDADOR,
  PESTANAS_INQUILINO,
} from '../navegacion/configuracion';
import type { NombreIconoV5 } from './iconos/IconoV5';

export interface PestanaV5 {
  clave: string;
  etiqueta: string;
  icono: NombreIconoV5;
}

type Aspecto = Omit<PestanaV5, 'clave'>;

const ARRENDADOR: Record<ClaveArrendador, Aspecto> = {
  panel: { etiqueta: 'Inicio', icono: 'inicio' },
  inmuebles: { etiqueta: 'Inmuebles', icono: 'inmuebles' },
  'contratos-arrendador': { etiqueta: 'Contratos', icono: 'contratos' },
  'pagos-arrendador': { etiqueta: 'Pagos', icono: 'pagos' },
  'mas-arrendador': { etiqueta: 'Cuenta', icono: 'perfil' },
};

const INQUILINO: Record<ClaveInquilino, Aspecto> = {
  'mi-panel': { etiqueta: 'Inicio', icono: 'inicio' },
  pagos: { etiqueta: 'Mis pagos', icono: 'pagos' },
  solicitudes: { etiqueta: 'Arreglos', icono: 'mantenimiento' },
  mas: { etiqueta: 'Cuenta', icono: 'perfil' },
};

export const PESTANAS_V5_ARRENDADOR: readonly PestanaV5[] = PESTANAS_ARRENDADOR.map(({ clave }) => ({
  clave,
  ...ARRENDADOR[clave],
}));

export const PESTANAS_V5_INQUILINO: readonly PestanaV5[] = PESTANAS_INQUILINO.map(({ clave }) => ({
  clave,
  ...INQUILINO[clave],
}));
