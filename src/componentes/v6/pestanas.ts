// Las pestañas de cada rol con sus dibujos. Las claves salen de navegacion/configuracion para que no puedan divergir;
// el orden es el de la maqueta: en el arrendador, Pagos va antes que Contratos.
import type { ClaveArrendador, ClaveInquilino } from '../navegacion/configuracion';
import { DIBUJOS } from './dibujos';

export interface PestanaV6 {
  clave: string;
  etiqueta: string;
  dibujo: number;
  /** El mismo dibujo en gris (assets/v6/barra): los filtros de imagen no funcionan en todos los Android. */
  dibujoGris: number;
}

const ASPECTO = {
  casa: { dibujo: DIBUJOS.casa, dibujoGris: require('../../../assets/v6/barra/casa.webp') },
  edificio: { dibujo: DIBUJOS.edificio, dibujoGris: require('../../../assets/v6/barra/edificio.webp') },
  billetes: { dibujo: DIBUJOS.billetes, dibujoGris: require('../../../assets/v6/barra/billetes.webp') },
  contrato: { dibujo: DIBUJOS.contrato, dibujoGris: require('../../../assets/v6/barra/contrato.webp') },
  cedula: { dibujo: DIBUJOS.cedula, dibujoGris: require('../../../assets/v6/barra/cedula.webp') },
  herramientas: {
    dibujo: DIBUJOS.herramientas,
    dibujoGris: require('../../../assets/v6/barra/herramientas.webp'),
  },
} as const;

type De<C extends string> = readonly (PestanaV6 & { clave: C })[];

export const PESTANAS_V6_ARRENDADOR: De<ClaveArrendador> = [
  { clave: 'panel', etiqueta: 'Inicio', ...ASPECTO.casa },
  { clave: 'inmuebles', etiqueta: 'Inmuebles', ...ASPECTO.edificio },
  { clave: 'pagos-arrendador', etiqueta: 'Pagos', ...ASPECTO.billetes },
  { clave: 'contratos-arrendador', etiqueta: 'Contratos', ...ASPECTO.contrato },
  { clave: 'mas-arrendador', etiqueta: 'Cuenta', ...ASPECTO.cedula },
];

export const PESTANAS_V6_INQUILINO: De<ClaveInquilino> = [
  { clave: 'mi-panel', etiqueta: 'Inicio', ...ASPECTO.casa },
  { clave: 'pagos', etiqueta: 'Mis pagos', ...ASPECTO.billetes },
  { clave: 'solicitudes', etiqueta: 'Arreglos', ...ASPECTO.herramientas },
  { clave: 'mas', etiqueta: 'Cuenta', ...ASPECTO.cedula },
];
