// «Todo al día» en palabras: servicios, quién los paga, cómo va cada cosa del mes y qué falta. El estado siempre es el
// del servidor; aquí solo se nombra y se cuenta.
import type {
  AlDia,
  EstadoAlDia,
  FacturaServicio,
  ModoServicio,
  MotivoAnulacionFactura,
  Rol,
  ServicioAlDia,
  TipoServicio,
} from '../api/servicios';
import type { NombreDibujo } from '../componentes/v6/dibujos';
import type { TonoV6 } from '../componentes/v6/Listas';
import { sumarMeses } from '../contratos/fechasContrato';
import { enumerar } from '../pagos/presentacion';
import type { TemaV6 } from '../tema';
import { centavosAPesosTexto } from '../utilidades/dinero';

interface TextoServicio {
  nombre: string;
  /** «la luz». */
  con: string;
  /** «de la luz». */
  de: string;
  dibujo: NombreDibujo;
}

const SERVICIO: Record<TipoServicio, TextoServicio> = {
  AGUA: { nombre: 'Agua', con: 'el agua', de: 'del agua', dibujo: 'gota' },
  LUZ: { nombre: 'Luz', con: 'la luz', de: 'de la luz', dibujo: 'bombillo' },
  GAS: { nombre: 'Gas', con: 'el gas', de: 'del gas', dibujo: 'gas' },
  INTERNET: { nombre: 'Internet', con: 'el internet', de: 'del internet', dibujo: 'internet' },
  ADMINISTRACION: {
    nombre: 'Administración',
    con: 'la administración',
    de: 'de la administración',
    dibujo: 'edificio',
  },
};
/** Uno que esta versión no conoce se nombra sin inventar. */
export const textoServicio = (servicio: TipoServicio): TextoServicio =>
  SERVICIO[servicio] ?? {
    nombre: 'Otro servicio',
    con: 'otro servicio',
    de: 'de otro servicio',
    dibujo: 'factura',
  };

const conMayuscula = (t: string) => `${t.charAt(0).toUpperCase()}${t.slice(1)}`;
export const servicioConMayuscula = (servicio: TipoServicio) =>
  conMayuscula(textoServicio(servicio).con);

const MODO: Record<ModoServicio, { titulo: string; detalle?: string }> = {
  QUIEN_VIVE_AHI: { titulo: 'Quien vive ahí', detalle: 'Le paga a la empresa y sube el recibo' },
  SE_REPARTE: { titulo: 'Se reparte', detalle: 'Llega un solo recibo para varios' },
  VA_EN_EL_ARRIENDO: { titulo: 'Va en el arriendo', detalle: 'Le pagas tú a la empresa' },
  NO_HAY: { titulo: 'No hay' },
};

/** Cómo se puede pagar cada uno: la administración no se reparte. */
export const modosDe = (servicio: TipoServicio) =>
  (Object.keys(MODO) as ModoServicio[])
    .filter((modo) => !(servicio === 'ADMINISTRACION' && modo === 'SE_REPARTE'))
    .map((modo) => ({ modo, ...MODO[modo] }));

const MODO_CORTO: Record<ModoServicio, string> = {
  QUIEN_VIVE_AHI: 'Paga quien vive ahí',
  SE_REPARTE: 'Se reparte',
  VA_EN_EL_ARRIENDO: 'Va en el arriendo',
  NO_HAY: 'No hay',
};
export const textoModo = (modo: ModoServicio): string => MODO_CORTO[modo] ?? 'Por verificar';

// ---- El mes ----

export const mesVecino = (mes: string, cuantos: number): string =>
  sumarMeses(`${mes}-01`, cuantos).slice(0, 7);

const ESTADO: Record<EstadoAlDia, { texto: string; tono: TonoV6 }> = {
  PAGADO: { texto: 'Pagado', tono: 'verde' },
  POR_CONFIRMAR: { texto: 'Por confirmar', tono: 'azul' },
  FALTA: { texto: 'Falta', tono: 'rojo' },
  // No es una deuda: nadie sabe todavía.
  SIN_RECIBO: { texto: 'Nadie ha subido el recibo', tono: 'apoyo' },
  NO_LE_TOCA: { texto: 'No le toca', tono: 'apoyo' },
};

export function aspectoAlDia(estado: EstadoAlDia, rol: Rol): { texto: string; tono: TonoV6 } {
  if (estado === 'NO_LE_TOCA' && rol === 'inquilino') return { texto: 'No te toca', tono: 'apoyo' };
  return ESTADO[estado] ?? { texto: 'Por verificar', tono: 'apoyo' };
}

/** Lo que va debajo del nombre en la casilla. */
export function valorDeServicio(s: ServicioAlDia): string | null {
  if (s.modo === 'VA_EN_EL_ARRIENDO') return textoModo(s.modo);
  if (s.valor_centavos !== null) return centavosAPesosTexto(s.valor_centavos);
  return s.modo === 'SE_REPARTE' ? textoModo(s.modo) : null;
}

/** Lo que no hay en ese lugar no ocupa una casilla. */
export const serviciosDelTablero = (alDia: AlDia) =>
  alDia.servicios.filter((s) => s.modo !== 'NO_HAY');

/** Una respuesta con la forma esperada: un servidor viejo puede contestar otra cosa. */
export const esAlDia = (x: unknown): x is AlDia => {
  const alDia = x as Partial<AlDia> | null | undefined;
  return !!alDia?.arriendo && typeof alDia.mes === 'string' && Array.isArray(alDia.servicios);
};

export interface LoQueFalta {
  /** «Falta la luz»; null si no hay nada que decir. */
  texto: string | null;
  tema: TemaV6;
  /** Todo lo que tocaba está pagado. */
  completo: boolean;
}

/** Con más cosas que estas, se cuentan en vez de nombrarlas. */
const COSAS_NOMBRADAS = 3;

/**
 * Lo que falta de un mes, en una línea. Manda lo menos resuelto. Lo que no tiene recibo nunca se cuenta como deuda, y
 * un pago en el que no coinciden no se da ni por pagado ni por debido.
 */
export function loQueFaltaDelMes(
  { arriendo, servicios }: Pick<AlDia, 'arriendo' | 'servicios'>,
  rol: Rol,
  { arriendoPorRevisar = false, noCoincide = false, tarde = true, enAcuerdo = false } = {},
): LoQueFalta {
  const cosas = [
    ...(noCoincide || (enAcuerdo && arriendo.estado === 'FALTA')
      ? []
      : [
          {
            con: 'el arriendo',
            de: 'del arriendo',
            estado: arriendoPorRevisar ? ('POR_CONFIRMAR' as const) : arriendo.estado,
          },
        ]),
    ...servicios
      .filter((s) => s.modo !== 'NO_HAY')
      .map((s) => ({ ...textoServicio(s.servicio), estado: s.estado })),
  ].filter((x) => x.estado !== 'NO_LE_TOCA');
  const con = (estado: EstadoAlDia) => cosas.filter((x) => x.estado === estado);
  const nombres = (lista: typeof cosas) => enumerar(lista.map((x) => x.con));

  const faltan = con('FALTA');
  if (faltan.length > 0) {
    const soloLoQueNoSeVence = !tarde && faltan.length === 1 && faltan[0].con === 'el arriendo';
    return {
      texto:
        faltan.length > COSAS_NOMBRADAS
          ? `Faltan ${faltan.length} cosas`
          : `${faltan.length === 1 ? 'Falta' : 'Faltan'} ${nombres(faltan)}`,
      tema: soloLoQueNoSeVence ? 'ambarSuave' : 'rojoSuave',
      completo: false,
    };
  }
  const porConfirmar = con('POR_CONFIRMAR');
  if (porConfirmar.length > 0) {
    return {
      texto: rol === 'arrendador' ? `Te toca revisar ${nombres(porConfirmar)}` : `En revisión: ${nombres(porConfirmar)}`,
      tema: 'azulSuave',
      completo: false,
    };
  }
  const sinRecibo = con('SIN_RECIBO');
  if (sinRecibo.length > 0) {
    return {
      texto: `Nadie ha subido el recibo ${enumerar(sinRecibo.map((x) => x.de))}`,
      tema: 'gris',
      completo: false,
    };
  }
  if (enAcuerdo && arriendo.estado === 'FALTA' && !noCoincide) {
    return { texto: 'El arriendo va en el acuerdo de pago', tema: tarde ? 'rojoSuave' : 'azulSuave', completo: false };
  }
  if (noCoincide || cosas.length === 0) return { texto: null, tema: 'gris', completo: false };
  return cosas.every((x) => x.estado === 'PAGADO')
    ? { texto: 'Todo está pagado', tema: 'menta', completo: true }
    : { texto: 'Falta verificar algo', tema: 'gris', completo: false };
}

/** Lo que falta de los servicios, para su puerta: «Falta la luz». El arriendo va aparte. */
export function faltaDeServicios(alDia: AlDia): { dato: string; tono: 'rojo' | 'azul' } | null {
  const con = (estado: EstadoAlDia) => serviciosDelTablero(alDia).filter((s) => s.estado === estado);
  const faltan = con('FALTA');
  if (faltan.length === 1) return { dato: `Falta ${textoServicio(faltan[0].servicio).con}`, tono: 'rojo' };
  if (faltan.length > 1) return { dato: `Faltan ${faltan.length}`, tono: 'rojo' };
  const porConfirmar = con('POR_CONFIRMAR').length;
  return porConfirmar > 0 ? { dato: `${porConfirmar} por confirmar`, tono: 'azul' } : null;
}

// ---- Los recibos ----

const MOTIVO: Record<MotivoAnulacionFactura, string> = {
  VALOR_EQUIVOCADO: 'El valor no era ese',
  MES_EQUIVOCADO: 'Era de otro mes',
  REPETIDA: 'Estaba repetido',
  NO_ES_DE_AQUI: 'No es de este lugar',
  OTRO: 'Otro motivo',
};
export const MOTIVOS_RECIBO = (Object.keys(MOTIVO) as MotivoAnulacionFactura[]).map((valor) => ({
  valor,
  etiqueta: MOTIVO[valor],
}));

/** ¿Este rol puede anotar o anular algo en este recibo? El que se reparte solo lo maneja quien arrienda. */
export const loManeja = (rol: Rol, factura: FacturaServicio, modo: ModoServicio): boolean =>
  rol === 'arrendador' || (!factura.compartida && modo === 'QUIEN_VIVE_AHI');

/** Quien vive ahí sube los de lo que le toca pagar; quien arrienda, también los de lo que va en el arriendo. */
export const puedeSubir = (rol: Rol, modo: ModoServicio): boolean =>
  modo === 'QUIEN_VIVE_AHI' || (rol === 'arrendador' && modo === 'VA_EN_EL_ARRIENDO');

/** La extensión va en la ruta de la URL firmada; sin ella se abre como archivo. */
export const tipoDeArchivo = (url: string | null): 'IMAGEN' | 'PDF' =>
  url && /^[^?]*\.(jpe?g|png)(\?|$)/i.test(url) ? 'IMAGEN' : 'PDF';
