// Dos anuncios renglón por renglón. Lo que no se sabe de uno se dice así, nunca como «No», y nada dice cuál es mejor.
import type { AnuncioPublico, Comparacion, HistoriaDelLugar } from '../api/portal';
import { plural } from '../panel/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';
import { renglonesDe, textoArea, textoLibre } from './anuncio';

export const NO_SE_SABE = 'No se sabe';

export interface RenglonComparado {
  clave: string;
  nombre: string;
  a: string;
  b: string;
}

const RESPALDO: Record<NonNullable<AnuncioPublico['respaldo_pedido']>, string> = {
  CODEUDOR: 'Codeudor',
  POLIZA: 'Póliza',
  NINGUNO: 'No pide',
};
const PARQUEADERO: Record<NonNullable<AnuncioPublico['parqueadero']>, string> = {
  INCLUIDO: 'Incluido',
  APARTE: 'Se paga aparte',
  NO_TIENE: 'No tiene',
};
const de = <K extends string>(textos: Record<K, string>, clave: K | null): string | null =>
  clave !== null && Object.prototype.hasOwnProperty.call(textos, clave) ? textos[clave] : null;
const siONo = (valor: boolean | null, si: string, no: string) => (valor === null ? null : valor ? si : no);
const numero = (valor: number | null) => (valor === null ? null : String(valor));
const delMes = (a: AnuncioPublico, concepto: string) =>
  renglonesDe(a.al_mes, a.arrienda).find((r) => r.clave === concepto)?.valor ?? null;

/** Los que nadie respondió en ninguno de los dos no salen. */
export function renglonesComparados(a: AnuncioPublico, b: AnuncioPublico, hoy: string): RenglonComparado[] {
  const renglon = (clave: string, nombre: string, valor: (x: AnuncioPublico) => string | null): RenglonComparado[] => {
    const [deA, deB] = [valor(a), valor(b)];
    return deA === null && deB === null ? [] : [{ clave, nombre, a: deA ?? NO_SE_SABE, b: deB ?? NO_SE_SABE }];
  };
  return [
    ...renglon('arriendo', 'Arriendo', (x) => delMes(x, 'ARRIENDO')),
    ...renglon('administracion', 'Administración', (x) => delMes(x, 'ADMINISTRACION')),
    ...renglon('servicios', 'Servicios, más o menos', (x) => delMes(x, 'SERVICIOS')),
    ...renglon('area', 'Tamaño', (x) => (x.metros_cuadrados === null ? null : textoArea(x.metros_cuadrados))),
    ...renglon('habitaciones', 'Habitaciones', (x) => numero(x.numero_habitaciones)),
    ...renglon('banos', 'Baños', (x) => numero(x.numero_banos)),
    ...renglon('mascotas', 'Mascotas', (x) => siONo(x.acepta_mascotas, 'Acepta', 'No acepta')),
    ...renglon('amoblado', 'Muebles', (x) => siONo(x.amoblado, 'Amoblado', 'Sin amoblar')),
    ...renglon('parqueadero', 'Parqueadero', (x) => de(PARQUEADERO, x.parqueadero)),
    ...renglon('ascensor', 'Ascensor', (x) => siONo(x.ascensor, 'Tiene', 'No tiene')),
    ...renglon('piso', 'Piso', (x) => (x.piso !== null && x.piso < 0 ? `Sótano ${-x.piso}` : numero(x.piso))),
    ...renglon('respaldo', 'Respaldo', (x) => de(RESPALDO, x.respaldo_pedido)),
    ...renglon('libre', 'Libre', (x) => textoLibre(x.libre_desde, hoy).replace(/^Libre (el )?/, '').replace(/^ya$/, 'Ya')),
  ];
}

/** Cómo se nombra cada uno: por su título o, si son iguales, por su barrio o su puesto. */
export function nombresDe(a: AnuncioPublico, b: AnuncioPublico): [string, string] {
  if (a.titulo !== b.titulo) return [a.titulo, b.titulo];
  const [deA, deB] = [a.barrio ?? a.localidad, b.barrio ?? b.localidad];
  return deA && deB && deA !== deB ? [`El de ${deA}`, `El de ${deB}`] : ['El primero', 'El segundo'];
}

/** «El de Niza cuesta $115.000 menos al mes». Cuánto cambia lo dice el servidor. */
export function textoDiferencia({ a, b, diferencia_centavos: cuanto }: Comparacion): string {
  if (cuanto === 0) return 'Los dos cuestan lo mismo al mes';
  const [deA, deB] = nombresDe(a, b);
  return `${a.al_mes.total_centavos < b.al_mes.total_centavos ? deA : deB} cuesta ${centavosAPesosTexto(cuanto)} menos al mes`;
}

/** «2 arriendos, 1 arreglo». null si el lugar no tiene nada que contar. */
export function resumenDeHistoria(h: HistoriaDelLugar): string | null {
  const partes = [
    h.arriendos.length > 0 ? `${h.arriendos.length} ${plural(h.arriendos.length, 'arriendo', 'arriendos')}` : null,
    h.arreglos.length > 0 ? `${h.arreglos.length} ${plural(h.arreglos.length, 'arreglo', 'arreglos')}` : null,
  ].filter(Boolean);
  return partes.length > 0 ? partes.join(', ') : null;
}

const CADA_CUANTO = 10_000_000;
/** El máximo que ya alcanza para el más barato, en cifra redonda ($100.000). */
export const maximoQueAlcanza = (totalCentavos: number): number => Math.ceil(totalCentavos / CADA_CUANTO) * CADA_CUANTO;
