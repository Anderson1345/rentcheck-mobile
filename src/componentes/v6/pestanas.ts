// Las pestañas de cada rol con sus dibujos. Las claves salen de navegacion/configuracion para que no puedan divergir;
// el orden es el de la maqueta: en el arrendador, Pagos va antes que Contratos.
import type { ClaveArrendador, ClaveInquilino } from '../navegacion/configuracion';
import { DIBUJOS } from './dibujos';

export interface PestanaV6 {
  clave: string;
  etiqueta: string;
  dibujo: number;
}

type De<C extends string> = readonly (PestanaV6 & { clave: C })[];

export const PESTANAS_V6_ARRENDADOR: De<ClaveArrendador> = [
  { clave: 'panel', etiqueta: 'Inicio', dibujo: DIBUJOS.casa },
  { clave: 'inmuebles', etiqueta: 'Inmuebles', dibujo: DIBUJOS.edificio },
  { clave: 'pagos-arrendador', etiqueta: 'Pagos', dibujo: DIBUJOS.billetes },
  { clave: 'contratos-arrendador', etiqueta: 'Contratos', dibujo: DIBUJOS.contrato },
  { clave: 'mas-arrendador', etiqueta: 'Cuenta', dibujo: DIBUJOS.cedula },
];

export const PESTANAS_V6_INQUILINO: De<ClaveInquilino> = [
  { clave: 'mi-panel', etiqueta: 'Inicio', dibujo: DIBUJOS.casa },
  { clave: 'pagos', etiqueta: 'Mis pagos', dibujo: DIBUJOS.billetes },
  { clave: 'solicitudes', etiqueta: 'Arreglos', dibujo: DIBUJOS.herramientas },
  { clave: 'mas', etiqueta: 'Cuenta', dibujo: DIBUJOS.cedula },
];

/** Las pestañas del portal, en el grupo de quien vive ahí o busca. */
export type ClavePortal = 'buscar-arriendo' | 'guardados' | 'mensajes';

const BUSCAR: PestanaV6 & { clave: ClavePortal } = {
  clave: 'buscar-arriendo',
  etiqueta: 'Buscar',
  dibujo: DIBUJOS.lupa,
};

/** Quien vive en arriendo, con el portal activo: las de siempre y Buscar. */
export const PESTANAS_V6_VIVE: De<ClaveInquilino | ClavePortal> = [
  ...PESTANAS_V6_INQUILINO.slice(0, 3),
  BUSCAR,
  ...PESTANAS_V6_INQUILINO.slice(3),
];

/** La cuenta sin contrato ni «Mi arriendo». */
export const PESTANAS_V6_BUSCA: De<ClaveInquilino | ClavePortal> = [
  BUSCAR,
  { clave: 'guardados', etiqueta: 'Guardados', dibujo: DIBUJOS.corazon },
  { clave: 'mensajes', etiqueta: 'Mensajes', dibujo: DIBUJOS.mensajes },
  ...PESTANAS_V6_INQUILINO.slice(3),
];
