// Lo que usan los recorridos de personas y papeles: contestar una pregunta de la app, escoger una opción o una fecha,
// lo compartido, las tareas diarias y un paseo por varias rutas.
import DateTimePicker from '@react-native-community/datetimepicker';
import { Alert, Share, type AlertButton } from 'react-native';
import { act, type ReactTestInstance } from 'react-test-renderer';

import { establecerProveedorToken } from '../../src/api/cliente';
import { direccionLocal } from '../direccion';
import type { Href } from '../navegador';
import type { Persona } from '../personas';
import { red } from '../red';

declare const process: { env: Record<string, string | undefined> };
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

/** Con VER=archivo, deja escrito lo que se lee y lo que pidió la pantalla abierta. */
export function anotar(quien: Persona, que: string) {
  const a = process.env.VER;
  if (a) fs.appendFileSync(a, `\n## ${quien.tipo} ${que}\n${quien.dice()}\n   ${propias(quien).join('\n   ')}\n`);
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
