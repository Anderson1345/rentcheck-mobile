// «Mira esto cuando estés allá»: lo que la persona va marcando en la visita, solo en su teléfono. Se guarda el número de la
// visita y qué casillas marcó: ni el lugar, ni la dirección, ni con quién.
import * as SecureStore from 'expo-secure-store';
import { useEffect, useRef, useState } from 'react';
import { z } from 'zod';

import type { ConversacionBusca } from '../api/conversaciones';

export const CLAVE_CASILLAS = 'visita_casillas_v1';
/** Las de las últimas visitas: las de antes ya no sirven. */
const MAXIMO_VISITAS = 6;

type Tipo = ConversacionBusca['anuncio']['tipo'];
export const COSAS_POR_MIRAR = [
  { clave: 'agua', texto: 'Abre la ducha y la cocina a la vez' },
  { clave: 'manchas', texto: 'Busca manchas en techos y paredes' },
  { clave: 'senal', texto: 'Prueba la señal del celular' },
  { clave: 'ruido', texto: 'Pregunta por el ruido de noche' },
] as const;
/** Un local no tiene ducha, y en un parqueadero nada de esto hace falta. */
export const cosasPorMirar = (tipo: Tipo): readonly { clave: string; texto: string }[] =>
  tipo === 'PARQUEADERO' ? [] : tipo === 'LOCAL' ? COSAS_POR_MIRAR.filter((c) => c.clave !== 'agua') : COSAS_POR_MIRAR;

const esquema = z.array(z.object({ v: z.string(), c: z.array(z.string()) }));
type Guardadas = z.infer<typeof esquema>;

async function leerTodas(): Promise<Guardadas> {
  try {
    const texto = await SecureStore.getItemAsync(CLAVE_CASILLAS);
    const leidas = esquema.safeParse(texto ? JSON.parse(texto) : []);
    return leidas.success ? leidas.data : [];
  } catch {
    return [];
  }
}
// En fila: la última que se marca es la que queda.
let cola: Promise<unknown> = Promise.resolve();
const guardar = (visitaId: string, marcadas: readonly string[]) => {
  cola = cola.then(async () => {
    const otras = (await leerTodas()).filter((g) => g.v !== visitaId);
    await SecureStore.setItemAsync(CLAVE_CASILLAS, JSON.stringify([{ v: visitaId, c: [...marcadas] }, ...otras].slice(0, MAXIMO_VISITAS)));
  }).catch(() => undefined);
  return cola;
};
export const borrarCasillas = (): Promise<unknown> =>
  (cola = cola.then(() => SecureStore.deleteItemAsync(CLAVE_CASILLAS)).catch(() => undefined));

export function useCasillas(visitaId: string) {
  const [marcadas, setMarcadas] = useState<readonly string[]>([]);
  const tocadas = useRef(false);
  useEffect(() => {
    let vivo = true;
    void leerTodas().then((todas) => {
      // Lo que se marcó mientras se leía manda.
      if (vivo && !tocadas.current) setMarcadas(todas.find((g) => g.v === visitaId)?.c ?? []);
    });
    return () => {
      vivo = false;
    };
  }, [visitaId]);
  return {
    marcada: (clave: string) => marcadas.includes(clave),
    cambiar(clave: string, puesta: boolean) {
      tocadas.current = true;
      const nuevas = puesta ? [...marcadas, clave] : marcadas.filter((c) => c !== clave);
      setMarcadas(nuevas);
      void guardar(visitaId, nuevas);
    },
  };
}
