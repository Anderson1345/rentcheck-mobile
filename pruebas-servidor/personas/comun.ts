// Lo que usan los recorridos de personas y papeles: contestar una pregunta de la app, escoger una opción o una fecha,
// lo compartido, las tareas diarias y un paseo por varias rutas.
import DateTimePicker from '@react-native-community/datetimepicker';
import { Alert, Share, TextInput, type AlertButton } from 'react-native';
import { act, type ReactTestInstance } from 'react-test-renderer';

import { establecerProveedorToken } from '../../src/api/cliente';
import { conexionDeLaApp } from '../../src/api/conexion';
import { crearUnidad } from '../../src/api/inmuebles';
import { direccionLocal } from '../direccion';
import type { Href } from '../navegador';
import type { Persona } from '../personas';
import { red } from '../red';

declare const process: { env: Record<string, string | undefined> };
// eslint-disable-next-line @typescript-eslint/no-require-imports
const hijo = require('node:child_process') as {
  execFileSync(p: string, a: string[], o: object): { toString(): string };
};
// eslint-disable-next-line @typescript-eslint/no-require-imports
const fs = require('node:fs') as { appendFileSync(r: string, c: string): void };

export interface Pregunta {
  titulo: string;
  mensaje: string;
  botones: AlertButton[];
}
/** Lo que la app preguntó con una ventana del teléfono, de lo más viejo a lo más nuevo. */
export const preguntas: Pregunta[] = [];
/** Lo que se mandó por el menú de compartir (los enlaces se ven una sola vez). */
export const mensajes: string[] = [];

beforeEach(() => {
  preguntas.length = 0;
  mensajes.length = 0;
  jest.spyOn(Alert, 'alert').mockImplementation((titulo, mensaje, botones) => {
    preguntas.push({ titulo: titulo ?? '', mensaje: mensaje ?? '', botones: botones ?? [] });
  });
  jest.spyOn(Share, 'share').mockImplementation(async (c) => {
    mensajes.push(String('message' in c ? c.message : c.url));
    return { action: 'sharedAction', activityType: undefined };
  });
});

/** Contesta la última pregunta con ese botón. */
export async function contestar(quien: Persona, texto: string): Promise<Pregunta> {
  const ultima = preguntas.at(-1);
  const boton = ultima?.botones.find((b) => b.text === texto);
  if (!ultima || !boton) throw new Error(`La app no preguntó nada con «${texto}»: ${JSON.stringify(ultima)}`);
  await act(async () => void boton.onPress?.());
  await quien.calma();
  return ultima;
}

const raizDe = (quien: Persona): ReactTestInstance => {
  if (!quien.raiz) throw new Error('No hay ninguna pantalla abierta');
  return quien.raiz.root;
};
const textoDe = (n: ReactTestInstance): string =>
  n.children.map((c) => (typeof c === 'string' ? c : textoDe(c))).join('');

const ESCOGIBLE = /^(radio|checkbox|switch|tab|menuitem|togglebutton|button)$/;
/** Una opción, casilla o interruptor: su testID, lo que dice o cómo empieza lo que dice. */
export async function marcar(quien: Persona, que: string) {
  const todas = raizDe(quien).findAll(
    (n) =>
      typeof (n.props.onPress ?? n.props.onValueChange) === 'function' &&
      (n.props.testID === que || ESCOGIBLE.test(String(n.props.accessibilityRole))),
  );
  const nodo =
    todas.find((n) => n.props.testID === que) ??
    todas.find((n) => n.props.accessibilityLabel === que || textoDe(n) === que) ??
    todas.find((n) => `${n.props.accessibilityLabel ?? ''}`.startsWith(que) || textoDe(n).startsWith(que));
  if (!nodo) throw new Error(`No hay una opción «${que}» en: ${quien.dice()}`);
  await act(async () => void (nodo.props.onPress ? nodo.props.onPress() : nodo.props.onValueChange(!nodo.props.value)));
  await quien.calma();
}
export const estaMarcada = (quien: Persona, que: string): boolean => {
  const nodo = raizDe(quien).findAll(
    (n) => n.props.accessibilityState && (n.props.testID === que || n.props.accessibilityLabel === que || textoDe(n) === que),
  )[0];
  return Boolean(nodo?.props.accessibilityState.checked ?? nodo?.props.accessibilityState.selected);
};

/** Escoge un día en el calendario del teléfono. Falla si el calendario no deja escogerlo. */
export async function ponerFecha(quien: Persona, etiqueta: string, dia: string) {
  await quien.tocar(etiqueta);
  const calendario = raizDe(quien).findAllByType(DateTimePicker)[0];
  if (!calendario) throw new Error(`No se abrió el calendario de «${etiqueta}»`);
  const [a, m, d] = dia.split('-').map(Number);
  const fecha = new Date(a, m - 1, d, 12);
  const { minimumDate: minimo, maximumDate: maximo } = calendario.props;
  if ((minimo && fecha < minimo) || (maximo && fecha > maximo)) {
    throw new Error(`«${etiqueta}» no deja escoger ${dia}: va de ${String(minimo)} a ${String(maximo)}`);
  }
  await act(async () => void calendario.props.onChange({ type: 'set' }, fecha));
  await quien.calma();
}

/** Alguien hace algo con su cuenta mientras `mira` sigue con su pantalla abierta: así se provocan los «cambió». */
export async function mientras<T>(mira: Persona, otra: Persona, haz: () => Promise<T>): Promise<T> {
  establecerProveedorToken(() => otra.controlador.obtenerToken());
  try {
    return await haz();
  } finally {
    establecerProveedorToken(() => mira.controlador.obtenerToken());
  }
}

/** Corre las tareas de cada día en el servidor de esta máquina: avisos, vencimientos, mora y ajuste. */
export async function tareasDiarias() {
  const r = await red.pedir(`${direccionLocal()}/interno/tareas-diarias?esperar=true`, {
    method: 'POST',
    headers: { 'X-Tareas-Secret': 'solo-para-pruebas-locales' },
  });
  if (r.status !== 200) throw new Error(`Las tareas diarias respondieron ${r.status}: ${await r.text()}`);
}
/** El de este servidor (docs/encargos/bk3/nube/preparar.sh): de él salen la base y el almacén. */
// 3003: el servidor de `main`, con el almacén de «p» y su propia base.
export function carril(): 'a' | 'b' | 'p' {
  const { port } = new URL(direccionLocal());
  const suyo = ({ 3000: 'a', 3001: 'b', 3002: 'p', 3003: 'p' } as const)[port as '3000'];
  if (!suyo) throw new Error(`No sé cuál es el carril del servidor ${port}`);
  return suyo;
}
/** La carpeta de ese servidor en el almacén: el de `main` usa el almacén de p, con su propia carpeta. */
export const carpetaDelAlmacen = () => (new URL(direccionLocal()).port === '3003' ? 'main' : carril());
const base = () => (new URL(direccionLocal()).port === '3003' ? 'rentcheck_main' : `rentcheck_test_${carril()}`);
/**
 * Directo a la base de pruebas de este carril, para lo que no tiene pantalla (el IPC de un año) o tardaría mucho (volumen).
 * La cuenta es la de docs/encargos/bk3/nube/preparar.sh: solo existe en esta máquina.
 */
export function sql(consulta: string): string {
  return hijo
    .execFileSync('psql', ['-h', '127.0.0.1', '-U', 'nube', base(), '-qtA', '-v', 'ON_ERROR_STOP=1'], {
      input: consulta,
      env: { ...process.env, PGPASSWORD: 'nube' },
    })
    .toString();
}
/** Otra unidad residencial, con lo que el servidor exige. */
export const unidadNueva = (a: Persona, inmuebleId: string, nombre: string) =>
  a.pide(() =>
    crearUnidad(inmuebleId, {
      nombre,
      tipo: 'APARTAMENTO',
      canon_base_centavos: 100_000_000,
      acepta_mascotas: false,
      uso_permitido: 'RESIDENCIAL',
      metros_cuadrados: 60,
      numero_habitaciones: 2,
      numero_banos: 1,
      ocupantes_maximos: 4,
    }),
  );
/** El IPC de los últimos dos años cerrados: sin él no hay aumento. */
export const ponerIpc = () =>
  sql(
    `insert into "ConfiguracionIpc" (id, anio, porcentaje) select gen_random_uuid(), a, 5.2 from generate_series(2023, 2030) a on conflict do nothing`,
  );

/** Una página pública del servidor, como la abre alguien sin cuenta. */
export async function paginaPublica(url: string, cuerpo?: Record<string, string | string[]>) {
  const datos = new URLSearchParams();
  for (const [k, v] of Object.entries(cuerpo ?? {})) for (const x of [v].flat()) datos.append(k, x);
  const r = await red.pedir(url, {
    method: cuerpo ? 'POST' : 'GET',
    ...(cuerpo
      ? { body: datos as unknown as string, headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
      : {}),
  });
  return { estado: r.status, html: await r.text() };
}

/** Lo que cuenta como petición de una pantalla: sin la versión de la política ni el perfil que pide el layout. */
export const propias = (quien: Persona) =>
  quien.peticiones
    .map((p) => `${p.metodo} ${p.ruta}`)
    .filter((l) => !/\/legal\/politica\/version|GET \/(arrendadores|inquilino)\/perfil$|nube-|:499\d/.test(l));

/** Toca un botón por su testID o su título y no espera: para ver lo que dice la app mientras envía. */
export async function tocarYa(quien: Persona, que: string, veces = 1) {
  const [nodo] = raizDe(quien).findAll(
    (n) => (n.props.testID === que || n.props.titulo === que) && typeof n.props.onPress === 'function',
  );
  if (!nodo) throw new Error(`No hay «${que}» en: ${quien.dice()}`);
  await act(async () => {
    for (let v = 0; v < veces; v += 1) nodo.props.onPress();
  });
}

/** Espera a que pase algo: una descarga no es una consulta y a veces empieza un momento después. */
export async function hasta(quien: Persona, pasa: () => boolean, maximo = 20_000) {
  for (const limite = performance.now() + maximo; !pasa(); ) {
    if (performance.now() > limite) throw new Error(`Nunca pasó. Se ve: ${quien.dice()}`);
    await quien.calma();
  }
}

/** Vuelve el servidor (o la señal) y la app pregunta ya, como con «Probar otra vez», sin esperar los 5 segundos. */
export async function vuelveLaSenal(quien: Persona) {
  red.normal();
  await act(async () => conexionDeLaApp.insistir());
  await quien.calma();
}

declare const deNode: { fetch: typeof fetch };
/**
 * El servidor cuenta los intentos por dirección, y la red de prueba la va cambiando: esto la deja fija mientras dura `haz`,
 * como quien insiste desde el mismo celular.
 */
export async function desdeUnSoloSitio(haz: () => Promise<void>) {
  const { fetch: antes } = deNode;
  const sitio = `11.${[1, 2, 3].map(() => Math.floor(Math.random() * 255)).join('.')}`;
  deNode.fetch = ((url: string, init: RequestInit = {}) =>
    antes(url, { ...init, headers: { ...(init.headers as object), 'X-Forwarded-For': sitio } })) as typeof fetch;
  try {
    await haz();
  } finally {
    deNode.fetch = antes;
  }
}

let anteriores: string[] = [];
/** Con VER=archivo, deja escrito lo que se lee y lo que pidió la pantalla abierta. */
export function anotar(quien: Persona, que: string) {
  const a = process.env.VER;
  if (!a) return;
  const campos = raizDe(quien).findAllByType(TextInput).map((n) => `${n.props.accessibilityLabel}=${n.props.value}`);
  const textos = quien.textos();
  // Solo lo nuevo, si es la misma pantalla de antes.
  const nuevos = textos.filter((t) => !anteriores.includes(t));
  const igual = nuevos.length < textos.length * 0.6;
  anteriores = textos;
  const pidio = igual ? [] : propias(quien).map((l) => l.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'ID'));
  fs.appendFileSync(
    a,
    `\n## ${quien.tipo[0]} ${que}\n${igual ? '+ ' : ''}${(igual ? nuevos : textos).join(' | ')}\n` +
      (campos.length > 0 ? `   [${campos.join('; ')}]\n` : '') +
      pidio.map((l) => `   ${l}\n`).join(''),
  );
}
export function anotarTexto(que: string, texto: string) {
  const a = process.env.VER;
  if (a) fs.appendFileSync(a, `\n## ${que}\n${texto}\n`);
}
export async function ver(quien: Persona, href: Href, opciones: { deCero?: boolean } = {}) {
  await quien.abrir(href, opciones);
  anotar(quien, typeof href === 'string' ? href : JSON.stringify(href));
  return quien.dice();
}
