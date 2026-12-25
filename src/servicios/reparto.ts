// El recibo que se reparte, en palabras. La cuenta siempre es del servidor: aquí solo se nombra y se arma lo que la
// persona escribió para mandarlo.
import type { ContratoResumen } from '../api/contratos';
import type { UnidadInmueble } from '../api/inmuebles';
import type {
  AjusteReparto,
  EstadoParte,
  MetodoReparto,
  MotivoReclamo,
  Parte,
  Reclamo,
  ReglaDelInquilino,
  VistaPreviaReparto,
} from '../api/reparto';
import type { ServiciosDeUnidad, TipoServicio } from '../api/servicios';
import type { TonoV6 } from '../componentes/v6/Listas';
import { esActivo } from '../contratos/lectura';
import { primerNombre } from '../pagos/presentacion';
import { centavosAPesosTexto } from '../utilidades/dinero';

// ---- Cómo se reparte ----

const METODO: Record<MetodoReparto, { titulo: string; detalle: string; corto: string; libre: string }> = {
  PERSONAS: {
    titulo: 'Por personas',
    detalle: 'Quien tiene más gente paga más',
    corto: 'por personas',
    libre: 'Lo que esté libre no cuenta: el recibo se reparte entre quienes viven ahí.',
  },
  PARTES_IGUALES: {
    titulo: 'Partes iguales',
    detalle: 'Lo mismo para cada unidad',
    corto: 'en partes iguales',
    libre: 'La parte de una unidad libre la pagas tú.',
  },
  PORCENTAJE: {
    titulo: 'Porcentaje',
    detalle: 'Como lo hayan acordado',
    corto: 'por porcentaje',
    libre: 'La parte de una unidad libre la pagas tú.',
  },
};
export const METODOS = (Object.keys(METODO) as MetodoReparto[]).map((metodo) => ({
  metodo,
  ...METODO[metodo],
}));
/** «por personas». */
export const textoMetodo = (metodo: MetodoReparto): string => METODO[metodo]?.corto ?? 'de otra forma';
export const textoDeLoLibre = (metodo: MetodoReparto): string | null => METODO[metodo]?.libre ?? null;

const numero = (n: number) => String(n).replace('.', ',');

/** «2 personas», «25 %», «1 parte». */
export function textoPeso(metodo: MetodoReparto, peso: number): string {
  switch (metodo) {
    case 'PERSONAS':
      return peso === 1 ? '1 persona' : `${numero(peso)} personas`;
    case 'PORCENTAJE':
      return `${numero(peso)} %`;
    case 'PARTES_IGUALES':
      return peso === 1 ? '1 parte' : `${numero(peso)} partes`;
    default:
      return '';
  }
}

/** Los que se pueden repartir. La administración no. */
export const SERVICIOS_REPARTIBLES = ['AGUA', 'LUZ', 'GAS', 'INTERNET'] as const satisfies readonly TipoServicio[];

/** Lo que rige en un mes: lo último que empieza sin pasarse. */
export function modoEnMes(datos: ServiciosDeUnidad | undefined, servicio: TipoServicio, mes: string) {
  const suyo = datos?.servicios.find((s) => s.servicio === servicio);
  if (!suyo) return null;
  return (
    [...(suyo.actual ? [suyo.actual] : []), ...suyo.proximos].filter((m) => m.desde <= mes).at(-1)
      ?.modo ?? null
  );
}

// ---- Lo que se escribe ----

export interface FilaPeso {
  /** Null: quien arrienda. */
  unidadId: string | null;
  nombre: string;
  detalle?: string;
  personas: number;
  /** Como se escribe: «33,33». */
  porcentaje: string;
  entra: boolean;
}
export interface BorradorReparto {
  metodo: MetodoReparto | null;
  filas: FilaPeso[];
}

interface Peso {
  unidad_id: string | null;
  peso: number;
}

/** Una fila por unidad y la de quien arrienda al final; lo que ya se sabe viene puesto. */
export function borradorDe(
  metodo: MetodoReparto | null,
  unidades: readonly Pick<UnidadInmueble, 'id' | 'nombre'>[],
  contratos: readonly ContratoResumen[] | undefined,
  pesos: readonly Peso[],
): BorradorReparto {
  const deUna = (unidadId: string | null) => {
    const suyo = pesos.find((p) => p.unidad_id === unidadId);
    return {
      personas: metodo === 'PERSONAS' && suyo ? suyo.peso : 1,
      porcentaje: metodo === 'PORCENTAJE' && suyo ? numero(suyo.peso) : '',
      entra: suyo !== undefined,
    };
  };
  return {
    metodo,
    filas: [
      ...unidades.map((u) => {
        const activo = contratos?.find((c) => c.unidad_id === u.id && esActivo(c));
        const base = deUna(u.id);
        return {
          unidadId: u.id,
          nombre: activo ? primerNombre(activo.inquilino.nombre) : u.nombre,
          detalle: activo ? u.nombre : 'Está libre',
          ...base,
          // Sin una regla de antes, entran todas las que se dieron.
          entra: pesos.length === 0 || base.entra,
        };
      }),
      { unidadId: null, nombre: 'Tú', ...deUna(null) },
    ],
  };
}

/** Centésimas enteras: 33,33 → 3333. Null si no es un porcentaje. */
function centesimas(texto: string): number | null {
  const limpio = texto.trim().replace(',', '.');
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(limpio)) return null;
  const valor = Math.round(Number(limpio) * 100);
  return valor <= 10_000 ? valor : null;
}

/** Lo que se manda, o qué falta. La suma del 100 % se revisa aquí solo para avisar antes. */
export function ajusteDe({ metodo, filas }: BorradorReparto):
  | { ajuste: Required<Pick<AjusteReparto, 'metodo' | 'participantes'>>; falta: null }
  | { ajuste: null; falta: string } {
  const entran = filas.filter((f) => f.entra);
  if (metodo === null) return { ajuste: null, falta: 'Escoge cómo se reparte.' };
  if (!entran.some((f) => f.unidadId !== null)) {
    return { ajuste: null, falta: 'Deja al menos una unidad.' };
  }
  if (metodo !== 'PORCENTAJE') {
    return {
      ajuste: {
        metodo,
        participantes: entran.map((f) => ({
          unidad_id: f.unidadId,
          ...(metodo === 'PERSONAS' ? { peso: f.personas } : {}),
        })),
      },
      falta: null,
    };
  }
  const partes = entran.map((f) => centesimas(f.porcentaje));
  if (partes.some((p) => p === null)) {
    return { ajuste: null, falta: 'Escribe el porcentaje de cada quien, de 0 a 100.' };
  }
  const suma = partes.reduce<number>((s, p) => s + (p ?? 0), 0);
  if (suma !== 10_000) {
    return { ajuste: null, falta: `Los porcentajes suman ${numero(suma / 100)}. Tienen que sumar 100.` };
  }
  return {
    ajuste: {
      metodo,
      participantes: entran.map((f, i) => ({ unidad_id: f.unidadId, peso: (partes[i] ?? 0) / 100 })),
    },
    falta: null,
  };
}

// ---- Cómo va ----

type Cuentas = Pick<Parte, 'estado' | 'entregado_centavos' | 'diferencia_centavos'>;

const ESTADO: Record<EstadoParte, { suyo: string; mio: string; tono: TonoV6 }> = {
  POR_DAR: { suyo: 'Falta', mio: 'Falta que la des', tono: 'rojo' },
  DICE_QUE_DIO: { suyo: 'Dice que ya te lo dio', mio: 'Falta que lo confirme', tono: 'azul' },
  RECIBIDA: { suyo: 'Ya te lo dio', mio: 'Ya la recibió', tono: 'verde' },
  // Sin color de alarma: nadie queda señalado.
  EN_RECLAMO: { suyo: 'Dice que algo no le cuadra', mio: 'Falta que te responda', tono: 'azul' },
};

/** Lo de más o lo que falta también lo dice el servidor. */
export function cuentaDeParte(p: Cuentas): string | null {
  if (p.entregado_centavos <= 0 || p.diferencia_centavos === 0) return null;
  const dio = `Van ${centavosAPesosTexto(p.entregado_centavos)}`;
  return p.diferencia_centavos > 0
    ? `${dio}, faltan ${centavosAPesosTexto(p.diferencia_centavos)}`
    : `${dio}: ${centavosAPesosTexto(-p.diferencia_centavos)} de más`;
}

export function aspectoParte(p: Cuentas, deQuien: 'suyo' | 'mio'): { texto: string; tono: TonoV6 } {
  const estado = ESTADO[p.estado];
  if (!estado) return { texto: 'Por verificar', tono: 'apoyo' };
  return { texto: estado[deQuien], tono: estado.tono };
}

const plural = (nombres: readonly string[], uno: string, varios: string) =>
  nombres.length === 1 ? uno : varios;

/** Quién quedó por fuera ese mes y quién paga lo suyo. */
export function textosNoParticipan(previa: Pick<VistaPreviaReparto, 'no_participan'>): string[] {
  const de = (cuales: (n: VistaPreviaReparto['no_participan'][number]) => boolean) =>
    previa.no_participan.filter(cuales).map((n) => n.unidad);
  const asumidas = de((n) => n.la_asume_quien_arrienda);
  const libres = de((n) => !n.la_asume_quien_arrienda && n.motivo === 'SIN_ARRIENDO');
  const otras = de((n) => !n.la_asume_quien_arrienda && n.motivo !== 'SIN_ARRIENDO');
  return [
    asumidas.length > 0
      ? `${asumidas.join(', ')}: ese mes sin arriendo. ${plural(asumidas, 'Su parte la pagas', 'Sus partes las pagas')} tú.`
      : null,
    libres.length > 0 ? `${libres.join(', ')}: ese mes sin arriendo. No ${plural(libres, 'cuenta', 'cuentan')}.` : null,
    otras.length > 0 ? `${otras.join(', ')}: ese mes no se repartía ahí. No ${plural(otras, 'cuenta', 'cuentan')}.` : null,
  ].filter((t) => t !== null);
}

// ---- Los reclamos ----

const RECLAMO: Record<MotivoReclamo, { etiqueta: string; detalle?: string }> = {
  PERSONAS_EQUIVOCADAS: { etiqueta: 'El número de personas', detalle: 'No somos los que dice' },
  VALOR_NO_COINCIDE: { etiqueta: 'El valor del recibo', detalle: 'En la foto dice otra cosa' },
  NO_VIVIA_AHI: { etiqueta: 'No vivía ahí', detalle: 'Es de antes de que yo llegara' },
  YA_LA_DI: { etiqueta: 'Ya la di', detalle: 'Puedes poner una foto' },
  NO_USO_ESE_SERVICIO: { etiqueta: 'No uso ese servicio' },
  OTRO: { etiqueta: 'Otra cosa' },
};
export const MOTIVOS_RECLAMO = (Object.keys(RECLAMO) as MotivoReclamo[]).map((valor) => ({
  valor,
  ...RECLAMO[valor],
}));
export const textoReclamo = (motivo: MotivoReclamo): string =>
  RECLAMO[motivo]?.etiqueta ?? 'Algo no le cuadra';
export const MAXIMO_RECLAMO = 500;

export const reclamoAbierto = (reclamos: readonly Reclamo[]): Reclamo | undefined =>
  reclamos.find((r) => r.resuelto_en === null);

// ---- Quien vive ahí: de los demás, solo su peso ----

export const nombreDeQuien = (
  quien: ReglaDelInquilino['participantes'][number]['quien'],
  otra: string,
): string => (quien === 'TU' ? 'Tú' : quien === 'QUIEN_ARRIENDA' ? otra : 'Otra unidad');
