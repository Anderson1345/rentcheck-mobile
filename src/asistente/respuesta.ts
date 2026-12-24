// Lo que la app entiende de la respuesta del asistente (IA2-A). Los campos nuevos son opcionales (un servidor
// anterior no los manda) y se leen con tolerancia: un tipo de tarjeta o de borrador que esta versión no conoce,
// o un dato con otra forma, se ignora sin romper el chat. Nada se calcula: las cifras pasan como llegan.
import { z } from 'zod';

import type { AccionAsistente, RespuestaAsistente } from '../api/asistente';
import type { RolSesion } from '../sesion/tipos';
import { diaDeNegocio } from '../utilidades/fechas';
import { type AccionPreparada, claveDe, type DestinoEjecutable, destinoDeAccion, prepararAcciones } from './acciones';

const texto = z.string().trim().min(1);
const textoONulo = texto.nullable().catch(null);
const entero = z.number().int();
const enteroONulo = entero.nullable().catch(null);
const fecha = z.string().refine((valor) => {
  try {
    return diaDeNegocio(valor) === valor;
  } catch {
    return false;
  }
});
const fechaONula = fecha.nullable().catch(null);

/** Una lista de la que se descartan los elementos que no se entienden. */
function listaDe<T>(elemento: z.ZodType<T>) {
  return z
    .array(z.unknown())
    .catch([])
    .transform((valores) =>
      valores.flatMap((valor) => {
        const leido = elemento.safeParse(valor);
        return leido.success ? [leido.data] : [];
      }),
    );
}

// ---- Borradores ----

const opcionUnidad = z.object({
  inmueble_id: texto,
  unidad_id: texto,
  unidad: texto,
  direccion: z.string().catch(''),
  libre: z.boolean().catch(false),
});

const borradorContrato = z.object({
  tipo: z.literal('CONTRATO'),
  datos: z.object({
    inmueble_id: textoONulo,
    unidad_id: textoONulo,
    unidad: textoONulo,
    direccion: textoONulo,
    inquilino_nombre: textoONulo,
    canon_centavos: enteroONulo,
    dia_pago: enteroONulo,
    forma_pago: textoONulo,
    fecha_inicio: fechaONula,
    fecha_fin: fechaONula,
    duracion_meses: enteroONulo,
  }),
  primer_cobro: z
    .object({ fecha_limite: fecha, monto_centavos: entero })
    .nullable()
    .catch(null),
  faltantes: listaDe(texto),
  opciones_unidad: listaDe(opcionUnidad),
  avisos: listaDe(z.object({ codigo: z.string(), mensaje: texto })),
});

const cobroPropuesto = z.object({
  contrato_id: texto,
  inquilino: textoONulo,
  unidad: texto,
  saldo_centavos: entero,
  periodos: entero,
  dias_mora: entero,
});

const borradorCobros = z.object({
  tipo: z.literal('COBROS'),
  contratos: listaDe(cobroPropuesto).refine((lista) => lista.length > 0),
  total_centavos: entero,
  omitidos: entero.catch(0),
});

const opcionContrato = z.object({
  contrato_id: texto,
  unidad: texto,
  direccion: z.string().catch(''),
});

const borradorArreglo = z.object({
  tipo: z.literal('ARREGLO'),
  contrato_id: textoONulo,
  unidad: textoONulo,
  descripcion: texto,
  urgencia: z.enum(['BAJO', 'MEDIO', 'ALTO']).catch('MEDIO'),
  opciones_contrato: listaDe(opcionContrato),
  emergencia: z.boolean().catch(false),
});

export type BorradorDeContrato = z.infer<typeof borradorContrato>;
export type BorradorDeCobros = z.infer<typeof borradorCobros>;
export type BorradorDeArreglo = z.infer<typeof borradorArreglo>;
export type BorradorAsistente = BorradorDeContrato | BorradorDeCobros | BorradorDeArreglo;
export type OpcionUnidad = z.infer<typeof opcionUnidad>;
export type CobroPropuesto = z.infer<typeof cobroPropuesto>;

/** Cada borrador se usa en una pantalla de su rol: en el otro rol no existe. */
const BORRADORES_POR_ROL = {
  arrendador: z.discriminatedUnion('tipo', [borradorContrato, borradorCobros]),
  inquilino: borradorArreglo,
} as const;

// ---- Tarjetas ----

const filaTarjeta = z.object({
  etiqueta: texto,
  detalle: texto.optional().catch(undefined),
  valor_centavos: entero.optional().catch(undefined),
  valor_anterior_centavos: entero.optional().catch(undefined),
  valor_texto: texto.optional().catch(undefined),
  tono: z.enum(['NEUTRO', 'BIEN', 'ATENCION', 'VENCIDO']).catch('NEUTRO'),
  destino: z.unknown().optional(),
});

const tarjeta = z.object({
  tipo: z.enum(['CIFRAS', 'BARRAS', 'LISTA']),
  titulo: texto,
  subtitulo: texto.optional().catch(undefined),
  total: entero.optional().catch(undefined),
  filas: listaDe(filaTarjeta),
});

export type FilaPreparada = Omit<z.infer<typeof filaTarjeta>, 'destino'> & {
  /** Qué abre la fila al tocarla; null si no abre nada (y entonces no parece tocable). */
  destino: (DestinoEjecutable & { clave: string }) | null;
};
export type TarjetaPreparada = Omit<z.infer<typeof tarjeta>, 'filas'> & { filas: FilaPreparada[] };

function prepararTarjeta(leida: z.infer<typeof tarjeta>, rol: RolSesion): TarjetaPreparada {
  return {
    ...leida,
    filas: leida.filas
      // Sin valor no hay barra que dibujar.
      .filter((fila) => leida.tipo !== 'BARRAS' || fila.valor_centavos !== undefined)
      .map(({ destino, ...fila }) => {
        const ejecutable = destino
          ? destinoDeAccion({ destino } as unknown as AccionAsistente, rol)
          : null;
        return { ...fila, destino: ejecutable && { ...ejecutable, clave: claveDe(ejecutable) } };
      }),
  };
}

// ---- Fuentes legales ----

const fuenteLegal = z.object({
  norma: texto,
  articulo: z.string().trim().catch(''),
  titulo: z.string().trim().catch(''),
  url: z.string().catch(''),
  fecha_verificacion: fechaONula,
});

export type FuentePreparada = Omit<z.infer<typeof fuenteLegal>, 'url'> & {
  /** Solo si es https; si no, la fuente se lee pero no se abre. */
  url: string | null;
};

const HTTPS = /^https:\/\/[^\s/]+/i;

// ---- Todo junto ----

interface RespuestaPreparada {
  texto: string;
  acciones: AccionPreparada[];
  tarjetas: TarjetaPreparada[];
  fuentes: FuentePreparada[];
  borrador: BorradorAsistente | null;
  /** Si lo que contó la persona es un peligro, según el servidor; undefined si no lo dice. */
  emergencia?: boolean;
  calculadoEn: string;
}

export function prepararRespuesta(
  respuesta: RespuestaAsistente,
  rol: RolSesion,
  /** Cuándo llegó: vale como hora de consulta si el servidor no la dice. */
  recibidaEn: number,
): RespuestaPreparada {
  const tarjetas = listaDe(tarjeta)
    .parse(respuesta.tarjetas)
    .map((leida) => prepararTarjeta(leida, rol))
    .filter((lista) => lista.filas.length > 0);
  const visibles = tarjetas.flatMap((t) => t.filas.flatMap((f) => (f.destino ? [f.destino.clave] : [])));
  const borrador = BORRADORES_POR_ROL[rol].safeParse(respuesta.borrador);
  const instante =
    typeof respuesta.calculado_en === 'string' ? Date.parse(respuesta.calculado_en) : NaN;
  return {
    texto: respuesta.respuesta,
    acciones: prepararAcciones(respuesta.acciones, rol, visibles),
    tarjetas,
    fuentes: listaDe(fuenteLegal)
      .parse(respuesta.fuentes_legales)
      .map((fuente) => ({ ...fuente, url: HTTPS.test(fuente.url) ? fuente.url : null })),
    borrador: borrador.success ? borrador.data : null,
    emergencia: typeof respuesta.emergencia === 'boolean' ? respuesta.emergencia : undefined,
    calculadoEn: new Date(Number.isNaN(instante) ? recibidaEn : instante).toISOString(),
  };
}
