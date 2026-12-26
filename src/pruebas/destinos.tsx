// Las pestañas de los dos roles y «Avisos al celular», con sus layouts reales y algo que solo se ve cuando ya cargaron.
import AvisosArrendador from '../../app/(arrendador)/avisos-celular';
import LayoutArrendador from '../../app/(arrendador)/_layout';
import PestanasArrendador from '../../app/(arrendador)/(pestanas)/_layout';
import Contratos from '../../app/(arrendador)/(pestanas)/contratos-arrendador';
import Inmuebles from '../../app/(arrendador)/(pestanas)/inmuebles';
import CuentaArrendador from '../../app/(arrendador)/(pestanas)/mas-arrendador';
import PagosArrendador from '../../app/(arrendador)/(pestanas)/pagos-arrendador';
import Panel from '../../app/(arrendador)/(pestanas)/panel';
import AvisosInquilino from '../../app/(inquilino)/mis-avisos';
import LayoutInquilino from '../../app/(inquilino)/_layout';
import PestanasInquilino from '../../app/(inquilino)/(pestanas)/_layout';
import CuentaInquilino from '../../app/(inquilino)/(pestanas)/mas';
import MiPanel from '../../app/(inquilino)/(pestanas)/mi-panel';
import MisPagos from '../../app/(inquilino)/(pestanas)/pagos';
import Arreglos from '../../app/(inquilino)/(pestanas)/solicitudes';
import type { Destino } from './app';

const ARRENDADOR = { rol: 'arrendador', grupo: LayoutArrendador } as const;
const INQUILINO = { rol: 'inquilino', grupo: LayoutInquilino } as const;
const enPestanasA = { ...ARRENDADOR, pestanas: PestanasArrendador };
const enPestanasI = { ...INQUILINO, pestanas: PestanasInquilino };

export type DestinoDePrueba = Destino & { nombre: string; cargada: string };

const d = (base: Partial<Destino>, nombre: string, pantalla: React.ReactNode, cargada: string) =>
  ({ ...base, nombre, pantalla, cargada }) as DestinoDePrueba;

export const DESTINOS = {
  panel: d(enPestanasA, 'panel', <Panel />, 'Camilo te debe 1 mes'),
  inmuebles: d(enPestanasA, 'inmuebles', <Inmuebles />, 'Bogotá, 3 unidades'),
  pagosArrendador: d(enPestanasA, 'pagos-arrendador', <PagosArrendador />, 'Zoe Paz'),
  contratos: d(enPestanasA, 'contratos-arrendador', <Contratos />, 'Zoe Paz'),
  cuentaArrendador: d(enPestanasA, 'mas-arrendador', <CuentaArrendador />, 'Agrega tu llave Bre-B'),
  miPanel: d(enPestanasI, 'mi-panel', <MiPanel />, 'Te toca pagar octubre'),
  misPagos: d(enPestanasI, 'pagos', <MisPagos />, 'Al día hasta septiembre'),
  arreglos: d(enPestanasI, 'solicitudes', <Arreglos />, 'Goteo en el lavaplatos'),
  cuentaInquilino: d(enPestanasI, 'mas', <CuentaInquilino />, 'Marta Ríos'),
  avisosArrendador: d(ARRENDADOR, 'avisos-celular', <AvisosArrendador />, 'De noche no suenan'),
  avisosInquilino: d(INQUILINO, 'mis-avisos', <AvisosInquilino />, 'De noche no suenan'),
};
