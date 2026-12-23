// Del borrador de contrato que preparó el asistente al del formulario (IA2-A). Solo reorganiza lo que dijo la
// persona; lo que no dijo queda vacío y, al abrir el formulario, lo llenan las sugerencias de siempre
// (plantilla, canon base e inicio sugerido por la unidad). La cédula y el teléfono nunca vienen del chat.
import type { Inmueble, UnidadInmueble } from '../api/inmuebles';
import type { BorradorDeContrato, OpcionUnidad } from '../asistente/respuesta';
import { PASO_NUEVO, primerPasoConErrores } from '../componentes/v5/nuevo-contrato/pasos';
import type { BorradorGuardado } from './borrador';
import { type BorradorContrato, borradorInicial } from './esquemas';
import { fechaFinPorMeses } from './fechasContrato';
import type { OcupacionUnidad } from './ocupacion';
import { plantillaParaUnidad } from './plantilla';

/** Las duraciones que el formulario ofrece en meses; cualquier otra se maneja con la fecha de fin. */
const DURACIONES = [6, 12, 24, 36];

const FORMAS: [RegExp, string][] = [
  [/transfer|nequi|daviplata|bre-?b|llave/i, 'Transferencia'],
  [/consigna/i, 'Consignación'],
  [/efectivo/i, 'Efectivo'],
];

/** Lo dicho → una de las 3 opciones de la app; vacío si no encaja en ninguna o encaja en varias. */
export function formaDePago(dicha: string | null): string {
  const posibles = FORMAS.filter(([patron]) => dicha && patron.test(dicha));
  return posibles.length === 1 ? posibles[0][1] : '';
}

/** `clave` identifica el mensaje del chat: así la app sabe si lo guardado o lo creado salió de ahí. */
export function borradorDesdeAsistente(
  { datos }: BorradorDeContrato,
  unidad: OpcionUnidad | null,
  hoy: string,
  clave: string,
): BorradorGuardado {
  const contrato: BorradorContrato = {
    ...borradorInicial(''),
    inmuebleId: unidad?.inmueble_id ?? datos.inmueble_id,
    unidadId: unidad?.unidad_id ?? datos.unidad_id,
    nombre: datos.inquilino_nombre ?? '',
    canonCentavos: datos.canon_centavos,
    diaPago: datos.dia_pago === null ? '' : String(datos.dia_pago),
    formaPago: formaDePago(datos.forma_pago),
    fechaInicio: datos.fecha_inicio ?? '',
    fechaFin: datos.fecha_fin ?? '',
    duracionMeses: datos.duracion_meses,
  };
  return {
    paso: primerPasoConErrores(contrato, hoy) ?? PASO_NUEVO.REVISAR,
    datos: contrato,
    canonEditado: datos.canon_centavos !== null,
    inicioManual: datos.fecha_inicio !== null,
    delAsistente: clave,
  };
}

/** Lo que una unidad pone en el contrato al elegirla; el canon base, solo si no hay uno. */
export function datosDeUnidad(
  inmueble: Inmueble,
  unidad: UnidadInmueble,
  canonActual: number | null,
): Partial<BorradorContrato> {
  return {
    inmuebleId: inmueble.id,
    unidadId: unidad.id,
    plantilla: plantillaParaUnidad(unidad.tipo, unidad.uso_permitido),
    ...(unidad.canon_base_centavos > 0 && canonActual === null
      ? { canonCentavos: unidad.canon_base_centavos }
      : {}),
  };
}

/** Llena lo que la persona no dijo con las sugerencias del formulario y ubica el primer paso incompleto. */
export function completarDelAsistente(
  datos: BorradorContrato,
  inmuebles: Inmueble[],
  ocupacion: Record<string, OcupacionUnidad>,
  hoy: string,
): { datos: BorradorContrato; destino: number } {
  const inmueble = inmuebles.find((i) => i.unidades.some((u) => u.id === datos.unidadId));
  const unidad = inmueble?.unidades.find((u) => u.id === datos.unidadId);
  const fechaInicio =
    datos.fechaInicio || ocupacion[datos.unidadId ?? '']?.fechaInicioSugerida || hoy;
  const porMeses =
    datos.duracionMeses === null ? '' : fechaFinPorMeses(fechaInicio, datos.duracionMeses);
  const fechaFin = datos.fechaFin || porMeses;
  const enFichas = DURACIONES.includes(datos.duracionMeses ?? 0) && fechaFin === porMeses;
  const completo: BorradorContrato = {
    ...datos,
    ...(inmueble && unidad ? datosDeUnidad(inmueble, unidad, datos.canonCentavos) : {}),
    fechaInicio,
    fechaFin,
    duracionMeses: enFichas ? datos.duracionMeses : null,
  };
  return { datos: completo, destino: primerPasoConErrores(completo, hoy) ?? PASO_NUEVO.REVISAR };
}
