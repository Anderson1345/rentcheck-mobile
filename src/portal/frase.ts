// La búsqueda en palabras: «Busco apartamento en Chapinero hasta $2.000.000 en total que acepte mascotas».
import type { Filtros } from '../api/portal';
import { conMayuscula, enumerar } from '../pagos/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';
import type { ParteDeBusqueda } from './busqueda';

const TIPO: Record<NonNullable<Filtros['tipo']>, string> = {
  APARTAMENTO: 'apartamento',
  CASA: 'casa',
  HABITACION: 'habitación',
  LOCAL: 'local',
  PARQUEADERO: 'parqueadero',
};

/** Los que se responden con sí o no. */
export type Detalle = 'mascotas' | 'amoblado' | 'sin_codeudor' | 'parqueadero' | 'ascensor' | 'con_historia';
/** Lo que se pide y su contrario, que también se puede pedir con las propias palabras. */
const DETALLE: Record<Detalle, { si: string; no: string }> = {
  mascotas: { si: 'acepte mascotas', no: 'no acepte mascotas' },
  amoblado: { si: 'esté amoblado', no: 'no esté amoblado' },
  sin_codeudor: { si: 'no pida codeudor', no: 'pida codeudor' },
  parqueadero: { si: 'tenga parqueadero', no: 'no tenga parqueadero' },
  ascensor: { si: 'tenga ascensor', no: 'no tenga ascensor' },
  con_historia: { si: 'tenga historia', no: 'no tenga historia' },
};
export const DETALLES = Object.keys(DETALLE) as Detalle[];
export const textoDetalle = (detalle: Detalle, valor: boolean | null | undefined): string =>
  DETALLE[detalle][valor === false ? 'no' : 'si'];

/** Hasta tres se nombran; de ahí en adelante, las dos primeras y cuántas más. */
const zonasEnPalabras = (zonas: readonly string[]): string =>
  zonas.length > 3
    ? `${zonas.slice(0, 2).join(', ')} y ${zonas.length - 2} más`
    : zonas.length > 1
      ? `${zonas.slice(0, -1).join(', ')} o ${zonas.at(-1)}`
      : (zonas[0] ?? '');

export interface TrozoDeFrase {
  parte: ParteDeBusqueda;
  /** Lo que va antes («en») y después («en total»), que no se toca. */
  antes: string;
  texto: string;
  despues?: string;
  /** La persona lo escogió; si no, da igual. */
  puesto: boolean;
}

export function fraseDe(f: Filtros): TrozoDeFrase[] {
  const zonas = f.zonas ?? [];
  const donde = [zonas.length > 0 ? zonasEnPalabras(zonas) : null, f.ciudad ?? null].filter(Boolean).join(', ');
  const detalles = DETALLES.filter((d) => typeof f[d] === 'boolean').map((d) => textoDetalle(d, f[d]));
  const tipo = f.tipo && Object.prototype.hasOwnProperty.call(TIPO, f.tipo) ? TIPO[f.tipo] : null;
  const habitaciones = f.habitaciones_minimas ?? null;
  return [
    { parte: 'tipo', antes: 'Busco', texto: tipo ?? 'un lugar', puesto: tipo !== null },
    ...(habitaciones
      ? [
          {
            parte: 'habitaciones' as const,
            antes: 'de',
            texto: habitaciones === 1 ? '1 habitación o más' : `${habitaciones} habitaciones o más`,
            puesto: true,
          },
        ]
      : []),
    { parte: 'zonas', antes: 'en', texto: donde || 'cualquier barrio', puesto: donde !== '' },
    f.maximo_centavos
      ? { parte: 'valor', antes: 'hasta', texto: centavosAPesosTexto(f.maximo_centavos), despues: 'en total', puesto: true }
      : { parte: 'valor', antes: 'por', texto: 'cualquier valor', puesto: false },
    { parte: 'detalles', antes: '', texto: detalles.length > 0 ? `que ${enumerar(detalles)}` : 'que tenga…', puesto: detalles.length > 0 },
  ];
}

/** La búsqueda en dos renglones, para una lista: «Apartamento en Chapinero» y «Hasta $2.000.000, que acepte mascotas». */
export function resumenDeBusqueda(f: Filtros): { titulo: string; detalle: string } {
  const trozos = fraseDe(f);
  const de = (parte: ParteDeBusqueda) => trozos.find((t) => t.parte === parte);
  const [tipo, habitaciones, zonas, valor, detalles] = (['tipo', 'habitaciones', 'zonas', 'valor', 'detalles'] as const).map(de);
  return {
    titulo: conMayuscula([tipo?.texto, 'en', zonas?.texto].join(' ')),
    detalle: conMayuscula(
      [
        habitaciones ? `de ${habitaciones.texto}` : null,
        valor?.puesto ? `hasta ${valor.texto}` : null,
        detalles?.puesto ? detalles.texto : null,
      ]
        .filter(Boolean)
        .join(', '),
    ),
  };
}
