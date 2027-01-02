// El contrato que sale de una conversación del portal: lo que ya se sabe de la persona y del lugar, en el formulario de
// siempre. Puro: no guarda ni crea nada.
import type { ContratoLleno } from '../api/conversaciones';
import { PASO_NUEVO, primerPasoConErrores } from '../componentes/v6/nuevo-contrato/pasos';
import { compararFechas } from '../utilidades/fechas';
import type { BorradorGuardado } from './borrador';
import { completarDelAsistente } from './borradorAsistente';
import { type BorradorContrato, borradorInicial } from './esquemas';
import type { OcupacionUnidad } from './ocupacion';
import type { Inmueble } from '../api/inmuebles';

const laMayor = (...fechas: (string | null | undefined)[]): string =>
  fechas.filter((f): f is string => Boolean(f)).reduce((a, b) => (compararFechas(a, b) >= 0 ? a : b), '');

/** Lo que falta, como se le dice a la persona. Lo que va junto en el formulario sale una sola vez. */
const FALTA: Record<ContratoLleno['faltan'][number], string> = {
  nombre_completo: 'Su nombre completo',
  cedula: 'Su cédula',
  telefono: 'Su celular',
  canon_centavos: 'Cuánto paga al mes',
  fecha_inicio: 'Las fechas',
  fecha_fin: 'Las fechas',
  dia_pago: 'Qué día te paga',
  forma_pago: 'Cómo te va a pagar',
  datos_recaudo: 'Cómo te va a pagar',
};
export const loQueFalta = (faltan: ContratoLleno['faltan']): string[] => [
  ...new Set(faltan.map((f) => (Object.prototype.hasOwnProperty.call(FALTA, f) ? FALTA[f] : 'Un dato del contrato'))),
  'El respaldo y las reglas, si quieres',
];

/** `mudanza`: desde cuándo dijo que se quiere pasar. Se propone ese día, y se puede cambiar. */
export function borradorDeConversacion(
  { contrato }: ContratoLleno,
  { mudanza, hoy }: { mudanza: string | null; hoy: string },
): BorradorGuardado {
  const { conversacion_id, unidad_id, tipo_plantilla, canon_centavos, inquilino_nuevo } = contrato;
  const datos: BorradorContrato = {
    ...borradorInicial(''),
    unidadId: unidad_id,
    plantilla: tipo_plantilla,
    nombre: inquilino_nuevo.nombre ?? '',
    telefono: inquilino_nuevo.telefono ?? '',
    canonCentavos: canon_centavos,
    fechaInicio: mudanza && compararFechas(mudanza, hoy) > 0 ? mudanza : '',
  };
  return {
    paso: primerPasoConErrores(datos, hoy) ?? PASO_NUEVO.REVISAR,
    datos,
    canonEditado: false,
    inicioManual: false,
    deConversacion: { id: conversacion_id, nombre: inquilino_nuevo.nombre ?? '' },
  };
}

/** Con lo que dicen hoy el lugar y sus contratos: no empieza antes de que se desocupe. Abre en lo primero que falta. */
export function completarDeConversacion(
  datos: BorradorContrato,
  inmuebles: Inmueble[],
  ocupacion: Record<string, OcupacionUnidad>,
  hoy: string,
): { datos: BorradorContrato; destino: number } {
  const fechaInicio = laMayor(datos.fechaInicio, ocupacion[datos.unidadId ?? '']?.fechaInicioSugerida);
  return completarDelAsistente({ ...datos, fechaInicio }, inmuebles, ocupacion, hoy);
}
