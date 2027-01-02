// La ficha del lugar: qué se muestra y qué cambió. Qué campos aplican lo dice el servidor (`faltan` y lo que ya tiene
// respuesta); aquí no se repite esa regla.
import type { CambiosFicha, DatosFicha, FaltaDeFicha, Ficha } from '../api/ficha';

/** Lo escrito: los números como texto, para no perder un campo a medio llenar. */
export interface ValoresFicha
  extends Omit<
    DatosFicha,
    'metros_cuadrados' | 'numero_habitaciones' | 'numero_banos' | 'ocupantes_maximos' | 'piso'
  > {
  metros_cuadrados: string;
  numero_habitaciones: string;
  numero_banos: string;
  ocupantes_maximos: string;
  piso: string;
}

type CampoNumero =
  | 'metros_cuadrados'
  | 'numero_habitaciones'
  | 'numero_banos'
  | 'ocupantes_maximos'
  | 'piso';

/** Entre qué valores acepta cada número el servidor. */
const NUMEROS: Record<CampoNumero, { minimo: number; maximo: number; decimales?: boolean }> = {
  metros_cuadrados: { minimo: 1, maximo: 1_000_000, decimales: true },
  numero_habitaciones: { minimo: 0, maximo: 100 },
  numero_banos: { minimo: 0, maximo: 100 },
  ocupantes_maximos: { minimo: 1, maximo: 1000 },
  piso: { minimo: -10, maximo: 200 },
};
const CAMPOS_NUMERO = Object.keys(NUMEROS) as CampoNumero[];
const CAMPOS: Record<keyof DatosFicha, true> = {
  metros_cuadrados: true,
  numero_habitaciones: true,
  numero_banos: true,
  ocupantes_maximos: true,
  acepta_mascotas: true,
  piso: true,
  ascensor: true,
  amoblado: true,
  parqueadero: true,
  administracion: true,
  administracion_centavos: true,
  servicios_incluidos: true,
  servicios_estimado_centavos: true,
  respaldo_pedido: true,
  disponible_desde: true,
};

const aTexto = (n: number | null) => (n === null ? '' : String(n).replace('.', ','));

export const valoresDeFicha = (datos: DatosFicha): ValoresFicha => ({
  ...datos,
  metros_cuadrados: aTexto(datos.metros_cuadrados),
  numero_habitaciones: aTexto(datos.numero_habitaciones),
  numero_banos: aTexto(datos.numero_banos),
  ocupantes_maximos: aTexto(datos.ocupantes_maximos),
  piso: aTexto(datos.piso),
});

/** null: vacío; undefined: no es un número que se pueda guardar. */
function leerNumero(texto: string, campo: CampoNumero): number | null | undefined {
  const limpio = texto.trim();
  if (limpio === '') return null;
  const { minimo, maximo, decimales } = NUMEROS[campo];
  if (!(decimales ? /^\d+([.,]\d{1,2})?$/ : /^-?\d+$/).test(limpio)) return undefined;
  const n = Number(limpio.replace(',', '.'));
  return n >= minimo && n <= maximo ? n : undefined;
}

export type ErroresFicha = Partial<Record<CampoNumero, string>>;

export function erroresFicha(valores: ValoresFicha): ErroresFicha {
  const errores: ErroresFicha = {};
  for (const campo of CAMPOS_NUMERO) {
    if (leerNumero(valores[campo], campo) === undefined) errores[campo] = 'Revisa este número.';
  }
  return errores;
}

/** Solo lo que cambió. Un valor que ya no se pregunta (no hay administración) lo borra el servidor: no se manda. */
export function cambiosDeFicha(antes: DatosFicha, valores: ValoresFicha): CambiosFicha {
  const ahora = { ...valores } as unknown as DatosFicha;
  for (const campo of CAMPOS_NUMERO) ahora[campo] = leerNumero(valores[campo], campo) ?? null;
  const cambios = Object.fromEntries(
    (Object.keys(CAMPOS) as (keyof DatosFicha)[])
      .filter((campo) => ahora[campo] !== antes[campo])
      .map((campo) => [campo, ahora[campo]]),
  ) as CambiosFicha;
  if (ahora.administracion === 'NO_HAY') delete cambios.administracion_centavos;
  return cambios;
}

/**
 * ¿Este dato es de este lugar? Lo que no aplica llega vacío y sin pedirse. El ascensor nunca se pide: va con el piso, y un
 * servidor de antes no lo conoce.
 */
export const aplica = (ficha: Ficha, campo: keyof DatosFicha): boolean =>
  campo === 'ascensor'
    ? ficha.datos.ascensor !== undefined && aplica(ficha, 'piso')
    : ficha.datos[campo] !== null || ficha.faltan.includes(campo);

/** Cuántas respuestas faltan, sin contar las fotos (que tienen su propia fila). */
export const respuestasQueFaltan = (faltan: readonly FaltaDeFicha[]): number =>
  faltan.filter((f) => f !== 'fotos').length;

/** Los que en una vivienda se responden en Datos: aquí no se preguntan otra vez. */
const EN_DATOS: readonly FaltaDeFicha[] = [
  'metros_cuadrados',
  'numero_habitaciones',
  'numero_banos',
  'ocupantes_maximos',
];
export const seRespondeEnDatos = (ficha: Pick<Ficha, 'uso_permitido'>, campo: FaltaDeFicha): boolean =>
  ficha.uso_permitido === 'RESIDENCIAL' && EN_DATOS.includes(campo);

/** Lo que falta en «Lo que preguntan antes de arrendar». */
export const faltanAntesDeArrendar = (ficha: Ficha): FaltaDeFicha[] =>
  ficha.faltan.filter((f) => f !== 'fotos' && !seRespondeEnDatos(ficha, f));

export const textoFaltan = (cuantas: number): string =>
  cuantas === 0
    ? 'Todo respondido'
    : cuantas === 1
      ? 'Falta 1 respuesta'
      : `Faltan ${cuantas} respuestas`;

/** Una respuesta con la forma esperada: un servidor viejo puede contestar otra cosa. */
export const esFicha = (f: unknown): f is Ficha => {
  const ficha = f as Partial<Ficha> | null | undefined;
  return !!ficha?.datos && Array.isArray(ficha.fotos) && Array.isArray(ficha.faltan);
};

/** La foto un puesto antes o después; null si ya está en la punta. */
export function moverFoto(ids: readonly string[], id: string, pasos: 1 | -1): string[] | null {
  const desde = ids.indexOf(id);
  const hasta = desde + pasos;
  if (desde < 0 || hasta < 0 || hasta >= ids.length) return null;
  const nuevo = [...ids];
  [nuevo[desde], nuevo[hasta]] = [nuevo[hasta], nuevo[desde]];
  return nuevo;
}
