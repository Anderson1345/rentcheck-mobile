// Lo que repiten los recorridos de la plata: la misma cuenta leída por los dos, un arreglo listo y lo que se ve.
import { act, type ReactTestInstance } from 'react-test-renderer';

import { obtenerEstadoCuenta, type EstadoCuenta, type PeriodoCuenta } from '../../src/api/contratos';
import { ErrorApi, establecerProveedorToken } from '../../src/api/cliente';
import { mensajeDeErrorEnvio } from '../../src/api/errores';
import { obtenerEstadoCuentaInquilino } from '../../src/api/inquilino';
import {
  cambiarEstadoSolicitud,
  type CobroArreglo,
  crearSolicitud,
  type DetalleArrendador,
  type DetalleInquilino,
  obtenerMiSolicitud,
  obtenerSolicitud,
} from '../../src/api/mantenimiento';
import { listarMisPagos, type PagoRespuesta } from '../../src/api/pagos';
import { diaYMes } from '../../src/componentes/v6/inquilino/formato';
import { conMayuscula, mesDelPeriodo } from '../../src/pagos/presentacion';
import { centavosAPesosTexto } from '../../src/utilidades/dinero';
import { clave, enDias, pareja, type Pareja, type Persona } from '../personas';
import { red } from '../red';
import { pasar } from '../telefono';

declare const process: { env: Record<string, string | undefined> };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('node:fs') as { appendFileSync(r: string, t: string): void };

export const plata = centavosAPesosTexto;
/** Un millón, en centavos. */
export const MILLON = 100_000_000;

/** Con `VER=<archivo>`, deja ahí lo que se lee en la pantalla y lo que pidió. */
export function ver(quien: Persona, titulo: string) {
  const archivo = process.env.VER;
  if (!archivo || !quien.raiz) return;
  const pedidas = quien.peticiones.map((p) => `${p.metodo} ${p.ruta.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, '·')}`);
  fs.appendFileSync(archivo, `\n— ${titulo}\n  ${quien.dice()}\n  [${pedidas.join(' , ')}]\n`);
}

type Dos = Pick<Pareja, 'a' | 'i' | 'id'>;

/** La cuenta del contrato, comprobando que el servidor les dice lo mismo a los dos. */
export async function cuentaDe({ a, i, id }: Dos): Promise<EstadoCuenta> {
  const suya = await a.pide(() => obtenerEstadoCuenta(id));
  const mia = await i.pide(() => obtenerEstadoCuentaInquilino(id));
  expect(mia.periodos.map((p) => ({ ...p, referencia: undefined }))).toEqual(
    suya.periodos.map((p) => ({ ...p, referencia: undefined })),
  );
  expect({ ...mia, periodos: 0 }).toEqual({ ...suya, periodos: 0 });
  return suya;
}
export const mesDe = (cuenta: EstadoCuenta, periodo: string): PeriodoCuenta => {
  const mes = cuenta.periodos.find((p) => p.periodo.slice(0, 7) === periodo.slice(0, 7));
  if (!mes) throw new Error(`La cuenta no trae ${periodo}: ${cuenta.periodos.map((p) => p.periodo).join(', ')}`);
  return mes;
};
export const misPagos = ({ i, id }: Dos): Promise<PagoRespuesta[]> => i.pide(() => listarMisPagos(id));

/** Un arreglo que pidió quien vive ahí. Con `costo`, ya quedó listo y valió eso. */
export async function arreglo({ a, i, unidadId }: Pareja, costo?: number, descripcion = 'La llave del lavaplatos gotea'): Promise<string> {
  const { id } = await i.pide(() =>
    crearSolicitud({ unidadId, descripcion, urgencia: 'BAJO', adjunto: null, claveIdempotencia: clave() }),
  );
  if (costo !== undefined) await a.pide(() => cambiarEstadoSolicitud(id, 'RESUELTO', { costo_centavos: costo }));
  return id;
}
export const arregloDe = (quien: Persona, id: string): Promise<DetalleArrendador | DetalleInquilino> =>
  quien.pide<DetalleArrendador | DetalleInquilino>(() =>
    quien.tipo === 'arrendador' ? obtenerSolicitud(id) : obtenerMiSolicitud(id),
  );
export async function cobroDe(quien: Persona, id: string): Promise<CobroArreglo> {
  const cobro = (await arregloDe(quien, id)).cobros?.at(-1);
  if (!cobro) throw new Error('Ese arreglo no tiene cobros');
  return cobro;
}

/** La última respuesta con código de error a esa petición. */
export const errorDe = (cual: string | RegExp) => {
  const p = red.ultima(cual);
  return { estado: p?.estado, codigo: (p?.respuesta as { codigo?: string } | undefined)?.codigo, detalles: (p?.respuesta as { detalles?: unknown } | undefined)?.detalles };
};

/** Un círculo, una casilla o una opción de la barra, por lo que dice. `tocar` solo conoce botones y enlaces. */
export async function escoger(quien: Persona, que: string) {
  const raiz = quien.raiz;
  if (!raiz) throw new Error('No hay ninguna pantalla abierta');
  const dice = (n: ReactTestInstance) => [n.props.children].flat().filter((c) => typeof c === 'string' || typeof c === 'number').join('') === que;
  const [nodo] = raiz.root.findAll(
    (n) =>
      /^(radio|checkbox|switch|tab)$/.test(n.props.accessibilityRole) &&
      typeof n.props.onPress === 'function' &&
      (n.props.accessibilityLabel === que || n.findAll(dice).length > 0),
  );
  if (!nodo) throw new Error(`No se puede escoger «${que}» en: ${quien.dice()}`);
  await act(async () => void nodo.props.onPress());
  await quien.calma();
}
/** Un pago, como lo abre cada quien. */
export const abrirPago = (quien: Persona, contratoId: string, pagoId: string, o: { deCero?: boolean } = {}) =>
  quien.abrir(quien.tipo === 'arrendador' ? `/pago/${pagoId}` : { pathname: '/enviado/[id]', params: { id: pagoId, contratoId } }, o);

/** Lo que hace la otra persona mientras la pantalla de `abierta` sigue abierta y sin enterarse. */
export async function mientras<T>(abierta: Persona, otra: Persona, hacer: () => Promise<T>): Promise<T> {
  establecerProveedorToken(() => otra.controlador.obtenerToken());
  try {
    return await hacer();
  } finally {
    establecerProveedorToken(() => abierta.controlador.obtenerToken());
  }
}
export const ENTIENDO = 'Entiendo lo que esto significa';
/** Lo escrito se consulta un momento después de dejar de escribir. */
export async function dejarDeEscribir(quien: Persona) {
  await pasar(550);
  await quien.calma();
}

export interface ConMeses extends Pareja {
  /** Los tres meses vencidos, del más viejo al más nuevo: «2026-10-01». */
  P: string[];
  /** Sus nombres en una frase («octubre») y al empezar («Octubre»). */
  m: string[];
  M: string[];
  /** «5 de octubre»: cuándo se vencía cada uno. */
  vence: string[];
}
/** Un arriendo con tres meses vencidos (el último hace cinco días) y el que sigue todavía sin vencer, sea hoy el día que sea. */
export async function conTresVencidos(): Promise<ConMeses> {
  const p = await pareja({ dia_pago: Number(enDias(-5).slice(8)), fecha_inicio: enDias(-80) });
  const vencidos = (await cuentaDe(p)).periodos.filter((x) => x.en_mora);
  expect(vencidos).toHaveLength(3);
  const P = vencidos.map((x) => x.periodo.slice(0, 10));
  const m = P.map(mesDelPeriodo);
  return { ...p, P, m, M: m.map(conMayuscula), vence: vencidos.map((x) => diaYMes(x.fechaLimite)) };
}

/** Lo que la app diría si esa función de src/api falla: el código del servidor y el texto que lee la persona. */
export async function fallaDe(quien: Persona, hacer: () => Promise<unknown>) {
  try {
    await quien.pide(hacer);
  } catch (e) {
    if (!(e instanceof ErrorApi)) throw e;
    return { codigo: e.codigo, texto: mensajeDeErrorEnvio(e), detalles: e.detalles };
  }
  throw new Error('El servidor lo aceptó');
}
