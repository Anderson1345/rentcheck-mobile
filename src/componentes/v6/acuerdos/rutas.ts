import type { Arriendo } from '../servicios/ConArriendo';
import { rutaArriendo } from '../servicios/ConArriendo';

type DeQuien = Pick<Arriendo, 'rol' | 'contratoId'>;

/** Sin decir cuál, abre el que espera respuesta o el vigente. */
export const rutaAcuerdo = (arriendo: DeQuien, acuerdoId?: string) =>
  rutaArriendo(arriendo, 'acuerdo', acuerdoId ? { acuerdoId } : {});

/** Con `desde`, ya lleno con lo de ese acuerdo: «Pedir otro plazo» o «Cambiar el acuerdo». */
export const rutaProponerAcuerdo = (arriendo: DeQuien, desde?: string) =>
  rutaArriendo(arriendo, 'proponer-acuerdo', desde ? { desde } : {});
