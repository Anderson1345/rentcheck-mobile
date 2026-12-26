// Las notas que quien vive ahí va escribiendo antes de aceptar una entrega. Se guardan solas, cifradas en
// expo-secure-store, para que salir, girar el teléfono o abrir la cámara no las borre. Cada entrega lleva las suyas,
// con la persona que las escribió. Van por foto: si llega una versión nueva, siguen las de las fotos que siguen. Nada va a logs.
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';

import type { NotaNueva } from '../api/entrega';
import type { Momento } from '../api/inventario';

export const CLAVE_NOTAS_ENTREGA = 'notas_entrega_v1';
/** La nota que no es de ninguna foto. */
export const GENERAL = 'GENERAL';
export const MAXIMO_NOTA_ENTREGA = 500;

export interface NotaEnBorrador {
  texto: string;
  /** La foto propia que la acompaña, ya guardada en el acta. */
  fotoPropiaId: string | null;
}
export type NotasEnBorrador = Readonly<Record<string, NotaEnBorrador>>;

type Todas = Readonly<Record<string, NotasEnBorrador>>;
const esquema = z.object({
  version: z.literal(2),
  todas: z.record(
    z.string(),
    z.record(z.string(), z.object({ texto: z.string(), fotoPropiaId: z.string().nullable() })),
  ),
});

// Lo último escrito, por si el teléfono no deja guardar. `null`: todavía no se ha leído.
let enMemoria: Todas | null = null;
// Las escrituras van en fila: la última que se pide es la que queda.
let cola: Promise<unknown> = Promise.resolve();
const enFila = (trabajo: () => Promise<unknown>) => {
  cola = cola.then(trabajo).catch(() => undefined);
  return cola;
};

async function leerTodas(): Promise<Todas> {
  if (enMemoria) return enMemoria;
  let leidas: Todas = {};
  try {
    const contenido = await SecureStore.getItemAsync(CLAVE_NOTAS_ENTREGA);
    const leido = esquema.safeParse(contenido ? JSON.parse(contenido) : null);
    if (leido.success) leidas = leido.data.todas;
  } catch {
    // Sin lo guardado se empieza de cero.
  }
  // Mientras se leía pudo escribirse algo: eso manda.
  enMemoria ??= leidas;
  return enMemoria;
}

export const leerNotas = async (de: string): Promise<NotasEnBorrador> =>
  (await leerTodas())[de] ?? {};

const guardarTodas = (todas: Todas) => {
  enMemoria = todas;
  return enFila(() =>
    Object.keys(todas).length === 0
      ? SecureStore.deleteItemAsync(CLAVE_NOTAS_ENTREGA)
      : SecureStore.setItemAsync(CLAVE_NOTAS_ENTREGA, JSON.stringify({ version: 2, todas })),
  );
};

export async function guardarNotas(de: string, notas: NotasEnBorrador): Promise<unknown> {
  return guardarTodas({ ...(await leerTodas()), [de]: notas });
}

/** Al aceptar, las de esa entrega; al cerrar la sesión, todas. */
export async function borrarNotas(de?: string): Promise<unknown> {
  if (de === undefined) return guardarTodas({});
  const { [de]: _suyas, ...resto } = await leerTodas();
  return guardarTodas(resto);
}

export const deQuienSonLasNotas = (usuarioId: string, contratoId: string, momento: Momento) =>
  `${usuarioId}|${contratoId}|${momento}`;

const VACIA: NotaEnBorrador = { texto: '', fotoPropiaId: null };
export const conAlgo = (n: NotaEnBorrador | undefined): n is NotaEnBorrador =>
  n !== undefined && (n.texto.trim() !== '' || n.fotoPropiaId !== null);

/** `notas` es `null` mientras se leen. */
export function useNotas(usuarioId: string, contratoId: string, momento: Momento) {
  const de = deQuienSonLasNotas(usuarioId, contratoId, momento);
  const [notas, setNotas] = useState<NotasEnBorrador | null>(null);
  const actual = useRef<NotasEnBorrador>({});
  useEffect(() => {
    let vivo = true;
    void leerNotas(de).then((leidas) => {
      if (!vivo) return;
      actual.current = leidas;
      setNotas(leidas);
    });
    return () => {
      vivo = false;
    };
  }, [de]);
  const cambiar = (clave: string, parcial: Partial<NotaEnBorrador>) => {
    const nuevas = {
      ...actual.current,
      [clave]: { ...(actual.current[clave] ?? VACIA), ...parcial },
    };
    actual.current = nuevas;
    setNotas(nuevas);
    void guardarNotas(de, nuevas);
  };
  return { notas, cambiar };
}

/** Lo que se envía al aceptar: solo notas de fotos de esta acta. */
export function notasParaEnviar(
  notas: NotasEnBorrador,
  acta: { fotos: readonly { id: string }[]; fotos_del_inquilino: readonly { id: string }[] },
): NotaNueva[] {
  const suyas = new Set(acta.fotos_del_inquilino.map((f) => f.id));
  const de = (clave: string): NotaNueva[] => {
    const nota = notas[clave];
    if (!nota) return [];
    const propia = nota.fotoPropiaId && suyas.has(nota.fotoPropiaId) ? nota.fotoPropiaId : null;
    const texto = nota.texto.trim();
    // Una foto propia sin texto ya está en el acta: no necesita nota.
    if (!texto) return [];
    return [
      {
        ...(clave === GENERAL ? {} : { foto_id: clave }),
        texto,
        ...(propia ? { foto_propia_id: propia } : {}),
      },
    ];
  };
  return [...acta.fotos.map((f) => f.id), GENERAL].flatMap(de);
}

/** Notas de fotos que ya no están en la versión nueva: se dicen, no se envían. */
export const notasHuerfanas = (
  notas: NotasEnBorrador,
  fotos: readonly { id: string }[],
): string[] => {
  const siguen = new Set([GENERAL, ...fotos.map((f) => f.id)]);
  return Object.entries(notas)
    .filter(([clave, n]) => !siguen.has(clave) && n.texto.trim() !== '')
    .map(([, n]) => n.texto.trim());
};
