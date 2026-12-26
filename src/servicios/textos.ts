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
import type { TonoCasilla } from '../componentes/v6/Tablero';
import { sumarMeses } from '../contratos/fechasContrato';
import { enumerar } from '../pagos/presentacion';
import { nombreDelMes } from '../panel/presentacion';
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

const ESTADO: Record<EstadoAlDia, { texto: string; tono: TonoCasilla }> = {
  PAGADO: { texto: 'Pagado', tono: 'verde' },
  POR_CONFIRMAR: { texto: 'Por confirmar', tono: 'azul' },
  FALTA: { texto: 'Falta', tono: 'rojo' },
  // No es una deuda: nadie sabe todavía.
  SIN_RECIBO: { texto: 'Nadie ha subido el recibo', tono: 'gris' },
  NO_LE_TOCA: { texto: 'No le toca', tono: 'gris' },
};

export function aspectoAlDia(estado: EstadoAlDia, rol: Rol): { texto: string; tono: TonoCasilla } {
  if (estado === 'NO_LE_TOCA' && rol === 'inquilino') return { texto: 'No te toca', tono: 'gris' };
  return ESTADO[estado] ?? { texto: 'Por verificar', tono: 'gris' };
}

/** Lo que va debajo del nombre en la casilla. */
export function valorDeServicio(s: ServicioAlDia): string | null {
  if (s.modo === 'VA_EN_EL_ARRIENDO') return textoModo(s.modo);
  if (s.valor_centavos !== null) return centavosAPesosTexto(s.valor_centavos);
  return s.modo === 'SE_REPARTE' ? textoModo(s.modo) : null;
}

export function valorDelArriendo({ valor_centavos: valor, pagado_centavos: pagado }: AlDia['arriendo']) {
  if (valor === null) return null;
  return pagado > 0 && pagado < valor
    ? `Van ${centavosAPesosTexto(pagado)} de ${centavosAPesosTexto(valor)}`
    : centavosAPesosTexto(valor);
}

/** Lo que no hay en ese lugar no ocupa una casilla. */
export const serviciosDelTablero = (alDia: AlDia) =>
  alDia.servicios.filter((s) => s.modo !== 'NO_HAY');

/** Una respuesta con la forma esperada: un servidor viejo puede contestar otra cosa. */
export const esAlDia = (x: unknown): x is AlDia => {
  const alDia = x as Partial<AlDia> | null | undefined;
  return !!alDia?.arriendo && typeof alDia.mes === 'string' && Array.isArray(alDia.servicios);
};

export interface ResumenDelMes {
  /** «Faltan 3 de 5». */
  cifra: string;
  /** «El arriendo, el agua y el gas»; null si no hace falta decir más. */
  cuales: string | null;
  /** «En diciembre faltan 3 cosas». */
  frase: string;
  tono: 'rojo' | 'azul' | 'verde' | 'apoyo';
}

/** Manda lo menos resuelto. Lo que no tiene recibo nunca se cuenta como deuda. */
export function resumenDelMes(alDia: AlDia): ResumenDelMes {
  const mes = nombreDelMes(alDia.mes);
  const cosas = [
    { con: 'el arriendo', estado: alDia.arriendo.estado },
    ...serviciosDelTablero(alDia).map((s) => ({
      con: textoServicio(s.servicio).con,
      estado: s.estado,
    })),
  ].filter((x) => x.estado !== 'NO_LE_TOCA');
  const con = (estado: EstadoAlDia) => cosas.filter((x) => x.estado === estado);
  const nombres = (lista: typeof cosas) => conMayuscula(enumerar(lista.map((x) => x.con)));

  const faltan = con('FALTA');
  if (faltan.length > 0) {
    const verbo = faltan.length === 1 ? 'falta' : 'faltan';
    return {
      cifra: `${conMayuscula(verbo)} ${faltan.length} de ${cosas.length}`,
      cuales: nombres(faltan),
      frase: `En ${mes} ${verbo} ${faltan.length} ${faltan.length === 1 ? 'cosa' : 'cosas'}`,
      tono: 'rojo',
    };
  }
  const porConfirmar = con('POR_CONFIRMAR');
  if (porConfirmar.length > 0) {
    return {
      cifra: `${porConfirmar.length} por confirmar`,
      cuales: nombres(porConfirmar),
      frase: `En ${mes} hay ${porConfirmar.length} por confirmar`,
      tono: 'azul',
    };
  }
  const sinRecibo = con('SIN_RECIBO');
  if (sinRecibo.length > 0) {
    return {
      cifra: `${sinRecibo.length} sin recibo`,
      cuales: `Nadie ha subido el recibo ${enumerar(
        serviciosDelTablero(alDia)
          .filter((s) => s.estado === 'SIN_RECIBO')
          .map((s) => textoServicio(s.servicio).de),
      )}`,
      frase: `En ${mes} hay ${sinRecibo.length} sin recibo`,
      tono: 'apoyo',
    };
  }
  if (cosas.length === 0) {
    return { cifra: 'Nada por pagar', cuales: null, frase: `Nada en ${mes}`, tono: 'apoyo' };
  }
  return cosas.every((x) => x.estado === 'PAGADO')
    ? { cifra: 'Todo al día', cuales: null, frase: `${conMayuscula(mes)} está al día`, tono: 'verde' }
    : { cifra: 'Por verificar', cuales: null, frase: `Mira cómo va ${mes}`, tono: 'apoyo' };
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
