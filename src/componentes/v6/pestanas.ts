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
