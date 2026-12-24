// Los ocho pasos (RV6, LEEME §6). Las reglas de validación son las de siempre (contratos/esquemas): aquí solo se
// reparten por el paso donde ahora está cada campo.

import type { InquilinoFicha } from '../../../api/contratos';
import type { Inmueble } from '../../../api/inmuebles';
import { errorDeRespaldo } from '../../../contratos/acuerdos';
import {
  type BorradorContrato,
  type ErroresPaso,
  erroresDePaso,
  PASO,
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
  RESPALDO: 5,
  REGLAS: 6,
  REVISAR: 7,
} as const;

/** Qué se responde en cada paso (LEEME v6 §6). */
export const NOMBRES_PASO = [
  'Qué',
  'Quién',
  'Cuánto',
  'Fechas',
  'Cómo paga',
  'Respaldo',
  'Reglas',
  'Leer y crear',
];

export function preguntaDePaso(paso: number, plantilla: TipoPlantilla | null): string {
  switch (paso) {
    case PASO_NUEVO.UNIDAD:
      return '¿Qué vas a arrendar?';
    case PASO_NUEVO.INQUILINO:
      return plantilla && esPlantillaVivienda(plantilla)
        ? '¿Quién va a vivir ahí?'
        : '¿A quién le arriendas?';
    case PASO_NUEVO.ARRIENDO:
      return '¿Cuánto paga al mes?';
    case PASO_NUEVO.FECHAS:
      return '¿Desde cuándo y qué día paga?';
    case PASO_NUEVO.PAGA:
      return '¿Cómo te va a pagar?';
    case PASO_NUEVO.RESPALDO:
      return '¿Alguien responde si no paga?';
    case PASO_NUEVO.REGLAS:
      return '¿Qué más acuerdan?';
    default:
      return 'Así queda el contrato';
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
      return soloCampos(pago(), ['canonCentavos', 'depositoCentavos']);
    case PASO_NUEVO.FECHAS:
      return { ...erroresDePaso(PASO.FECHAS, b, hoy), ...soloCampos(pago(), ['diaPago']) };
    case PASO_NUEVO.PAGA:
      return soloCampos(pago(), ['formaPago', 'datosRecaudo']);
    case PASO_NUEVO.RESPALDO: {
      const datosFiador = errorDeRespaldo(b.datosFiador);
      return datosFiador ? { datosFiador } : {};
    }
    default:
      return {};
  }
}

/** El primer paso que no pasa la validación (para un borrador viejo, por ejemplo); null si todo pasa. */
export function primerPasoConErrores(b: BorradorContrato, hoy: string): number | null {
  for (let paso = 0; paso < NOMBRES_PASO.length; paso += 1) {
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
