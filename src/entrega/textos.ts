// Cómo se dice un acta de entrega o de devolución. Una foto sin nota dice «Sin comentarios», nunca que está bien.
import type { ActaEntrega, ResumenActa } from '../api/entrega';
import type { Momento } from '../api/inventario';
import type { RolDePago } from '../api/pagos';
import { diaYMes } from '../componentes/v6/inquilino/formato';
import { conMayuscula, enumerar } from '../pagos/presentacion';

export const esMomento = (texto: unknown): texto is Momento =>
  texto === 'ENTREGA' || texto === 'DEVOLUCION';

export const nombreDeActa = (momento: Momento) =>
  momento === 'ENTREGA' ? 'Entrega' : 'Devolución';

const ORDINAL = [
  '',
  'primera',
  'segunda',
  'tercera',
  'cuarta',
  'quinta',
  'sexta',
  'séptima',
  'octava',
  'novena',
];
export const textoVersion = (version: number) =>
  ORDINAL[version] ? `${ORDINAL[version]} versión` : `versión ${version}`;

/** «Entrega del 1 de junio, segunda versión». La primera no se dice si es la única. */
export const cualActa = (
  a: Pick<ResumenActa, 'momento' | 'version' | 'enviada_en' | 'creada_en'>,
) =>
  `${nombreDeActa(a.momento)} del ${diaYMes(a.enviada_en ?? a.creada_en)}${
    a.version > 1 ? `, ${textoVersion(a.version)}` : ''
  }`;

/** Cómo va, para quien mira. */
export function comoVaElActa(
  { estado }: Pick<ResumenActa, 'estado'>,
  rol: RolDePago,
  otra: string,
): string {
  const Otra = conMayuscula(otra);
  switch (estado) {
    case 'EN_ARMADO':
      return 'Sin enviar';
    case 'ENVIADA':
      return rol === 'arrendador' ? `Falta que ${otra} responda` : 'Falta tu respuesta';
    case 'ACEPTADA':
      return rol === 'arrendador'
        ? `${Otra} aceptó, sin comentarios`
        : 'Aceptaste, sin comentarios';
    case 'ACEPTADA_CON_NOTAS':
      return rol === 'arrendador' ? `${Otra} aceptó, con notas` : 'Aceptaste, con notas';
    default:
      return 'Por verificar';
  }
}

export const yaRespondio = ({ estado }: Pick<ResumenActa, 'estado'>) =>
  estado === 'ACEPTADA' || estado === 'ACEPTADA_CON_NOTAS';

export const porResponder = (a: Pick<ResumenActa, 'estado' | 'es_la_ultima'>) =>
  a.estado === 'ENVIADA' && a.es_la_ultima;

/** La última que se envió de ese momento. */
export const ultimaEnviada = (actas: readonly ResumenActa[] | undefined, momento: Momento) =>
  actas?.find((a) => a.momento === momento && a.es_la_ultima && a.estado !== 'EN_ARMADO') ?? null;

/** La versión más nueva, enviada o no. */
export const laMasNueva = (actas: readonly ResumenActa[] | undefined, momento: Momento) =>
  actas
    ?.filter((a) => a.momento === momento)
    .reduce<ResumenActa | null>((m, a) => (m === null || a.version > m.version ? a : m), null) ??
  null;

export const textoJuegos = (juegos: number) =>
  juegos === 0 ? 'Ninguno' : `${juegos} ${juegos === 1 ? 'juego' : 'juegos'}`;

/** «Agua 01482, luz 20931». `null`: no se anotó ninguna. */
export function textoLecturas(
  a: Pick<ActaEntrega, 'lectura_agua' | 'lectura_luz' | 'lectura_gas'>,
): string | null {
  const partes = [
    a.lectura_agua ? `agua ${a.lectura_agua}` : null,
    a.lectura_luz ? `luz ${a.lectura_luz}` : null,
    a.lectura_gas ? `gas ${a.lectura_gas}` : null,
  ].filter((p) => p !== null);
  return partes.length > 0 ? conMayuscula(partes.join(', ')) : null;
}

export const cuantasNotas = (a: Pick<ActaEntrega, 'fotos' | 'notas_generales'>) =>
  a.fotos.reduce((n, f) => n + f.notas.length, a.notas_generales.length);

/** «Sala, baño y alcoba»: las zonas cuyas fotos no tienen nota. */
export function zonasSinNota(a: Pick<ActaEntrega, 'fotos'>): string | null {
  const conNota = new Set(a.fotos.filter((f) => f.notas.length > 0).map((f) => f.zona));
  const zonas = [...new Set(a.fotos.map((f) => f.zona))].filter((z) => !conNota.has(z));
  if (zonas.length === 0) return null;
  return zonas.length > 4 ? `${zonas.length} lugares` : enumerar(zonas);
}
