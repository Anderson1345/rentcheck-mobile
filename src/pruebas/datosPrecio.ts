// Una respuesta de POST /unidades/{id}/precio-sugerido para las pruebas (forma real del servidor).
import type { PrecioSugerido } from '../api/precioSugerido';

export function precioEjemplo(extra: Partial<PrecioSugerido> = {}): PrecioSugerido {
  return {
    version_reglas: '2026.12-1',
    rango: { minimo_centavos: 160_000_000, maximo_centavos: 200_000_000 },
    sugerido_centavos: 185_000_000,
    tope_legal: {
      aplica: true,
      tope_centavos: 230_000_000,
      base: 'DOS_VECES_AVALUO',
      motivo_sin_tope: null,
      avaluo_anio: 2026,
      advertencias: [],
    },
    confianza: 'MEDIA',
    anclas: [
      { origen: 'PROPIO', cantidad: 2, peso: 0.6 },
      { origen: 'DECLARADO', cantidad: 1, peso: 0.4 },
    ],
    ajustes: [
      { caracteristica: 'REMODELADO', porcentaje: 4 },
      { caracteristica: 'PISO_ALTO_SIN_ASCENSOR', porcentaje: -2.5 },
    ],
    advertencias: ['ES_ESTIMACION_NO_AVALUO'],
    explicacion: 'Sale de comparar con arriendos parecidos.',
    caracteristicas: {
      parqueadero: 'NO_DICE',
      amoblado: 'NO_DICE',
      estado: 'REMODELADO',
      ascensor: 'NO',
      piso: 5,
      zonas_comunes: [],
      transporte_cercano: 'NO_DICE',
      incluye_administracion: 'NO_DICE',
      incluye_servicios: 'NO_DICE',
      no_entendido: [],
    },
    ia: { usada: true },
    base: { area_m2: 58.5, comparables_propios: 2, comparables_declarados: 1 },
    ...extra,
  };
}

/** Sin nada con qué comparar: no hay cifra. */
export const precioSinDatos = (extra: Partial<PrecioSugerido> = {}) =>
  precioEjemplo({
    rango: null,
    sugerido_centavos: null,
    confianza: 'SIN_DATOS',
    anclas: [],
    ajustes: [],
    explicacion: 'Todavía no hay arriendos parecidos para comparar.',
    base: { area_m2: 58.5, comparables_propios: 0, comparables_declarados: 0 },
    ...extra,
  });
