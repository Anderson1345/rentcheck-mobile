// Los seis pasos v5 (RD5-5). Las reglas de validación son las de siempre (contratos/esquemas): aquí solo se
// reparten por el paso donde ahora está cada campo.

import type { InquilinoFicha } from '../../../api/contratos';
import type { Inmueble } from '../../../api/inmuebles';
import {
  type BorradorContrato,
  type ErroresPaso,
  erroresDePaso,
  PASO,
  TOTAL_PASOS,
} from '../../../contratos/esquemas';
import { sumarDias } from '../../../contratos/fechasContrato';
import {
  esPlantillaVivienda,
  plantillaParaUnidad,
  type TipoPlantilla,
} from '../../../contratos/plantilla';
import { formatearFechaLarga } from '../../../utilidades/fechas';

export const PASO_NUEVO = {
  UNIDAD: 0,
  INQUILINO: 1,
  ARRIENDO: 2,
  FECHAS: 3,
  PAGA: 4,
  REVISAR: 5,
} as const;

export const NOMBRES_PASO = [
  'Unidad',
  'Inquilino',
  'Arriendo',
  'Fechas',
  'Cómo te paga',
  'Revisar',
];

export function preguntaDePaso(
  paso: number,
  unidad: string | undefined,
  plantilla: TipoPlantilla | null,
): string {
  switch (paso) {
    case PASO_NUEVO.UNIDAD:
      return '¿Qué vas a arrendar?';
    case PASO_NUEVO.INQUILINO:
      if (!unidad || !plantilla) return '¿Quién va a arrendar?';
      return esPlantillaVivienda(plantilla)
        ? `¿Quién va a vivir en el ${unidad}?`
        : `¿A quién le arriendas el ${unidad}?`;
    case PASO_NUEVO.ARRIENDO:
      return '¿Cuánto paga al mes?';
    case PASO_NUEVO.FECHAS:
      return '¿Desde cuándo y qué día paga?';
    case PASO_NUEVO.PAGA:
      return '¿Cómo te paga?';
    default:
      return 'Revisa antes de crear';
  }
}

function soloCampos(errores: ErroresPaso, campos: (keyof BorradorContrato)[]): ErroresPaso {
  return Object.fromEntries(
    campos.filter((campo) => errores[campo] !== undefined).map((campo) => [campo, errores[campo]]),
  );
}

export function erroresDePasoNuevo(paso: number, b: BorradorContrato, hoy: string): ErroresPaso {
  const pago = () => erroresDePaso(PASO.PAGO, b, hoy);
  switch (paso) {
    case PASO_NUEVO.UNIDAD:
      return erroresDePaso(PASO.UNIDAD, b, hoy);
    case PASO_NUEVO.INQUILINO:
      return erroresDePaso(PASO.INQUILINO, b, hoy);
    case PASO_NUEVO.ARRIENDO:
      return soloCampos(pago(), ['canonCentavos']);
    case PASO_NUEVO.FECHAS:
      return { ...erroresDePaso(PASO.FECHAS, b, hoy), ...soloCampos(pago(), ['diaPago']) };
    case PASO_NUEVO.PAGA:
      return soloCampos(pago(), ['formaPago', 'datosRecaudo']);
    default:
      return soloCampos(pago(), ['depositoCentavos']);
  }
}

/** El primer paso que no pasa la validación (para un borrador viejo, por ejemplo); null si todo pasa. */
export function primerPasoConErrores(b: BorradorContrato, hoy: string): number | null {
  for (let paso = 0; paso < TOTAL_PASOS; paso += 1) {
    if (Object.keys(erroresDePasoNuevo(paso, b, hoy)).length > 0) return paso;
  }
  return null;
}

/**
 * Lo guardado en un borrador, puesto al día con lo que hoy existe: sin la unidad se vuelve al paso 1; sin
 * el inquilino elegido, a ese paso.
 */
export function prepararRetoma(
  guardado: { paso: number; datos: BorradorContrato },
  inmuebles: Inmueble[],
  inquilinos: InquilinoFicha[],
): { datos: BorradorContrato; destino: number } {
  const datos = { ...guardado.datos };
  let destino = guardado.paso;
  const inmueble = inmuebles.find((i) => i.unidades.some((u) => u.id === datos.unidadId));
  const unidad = inmueble?.unidades.find((u) => u.id === datos.unidadId);
  if (inmueble && unidad) {
    datos.inmuebleId = inmueble.id;
    datos.plantilla = plantillaParaUnidad(unidad.tipo, unidad.uso_permitido);
  } else {
    datos.unidadId = null;
    datos.plantilla = null;
    if (!inmuebles.some((i) => i.id === datos.inmuebleId)) datos.inmuebleId = null;
    destino = PASO_NUEVO.UNIDAD;
  }
  if (datos.inquilinoId && !inquilinos.some((q) => q.id === datos.inquilinoId)) {
    datos.inquilinoId = null;
    if (datos.modoInquilino === 'existente') destino = Math.min(destino, PASO_NUEVO.INQUILINO);
  }
  return { datos, destino };
}

export interface OpcionInicio {
  titulo: string;
  fecha: string;
}

/**
 * «Empieza»: en una unidad libre, hoy o el 1 del mes siguiente; en una con contrato, el día siguiente a su
 * fin (la misma sugerencia de siempre; el fin nominal no garantiza que quede libre).
 */
export function opcionesInicio(hoy: string, sugerida: string | null | undefined): OpcionInicio[] {
  if (sugerida) return [{ titulo: 'Después del actual', fecha: sugerida }];
  const [anio, mes] = hoy.split('-').map(Number);
  // Primer día del mes siguiente: el día 1 de este mes más 31 días cae siempre en el siguiente.
  const siguiente = `${sumarDias(`${anio}-${String(mes).padStart(2, '0')}-01`, 31).slice(0, 7)}-01`;
  return [
    { titulo: 'Hoy', fecha: hoy },
    { titulo: formatearFechaLarga(siguiente).replace(/ de \d{4}$/, ''), fecha: siguiente },
  ];
}
