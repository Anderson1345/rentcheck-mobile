// Varias fotos a la ficha, una por una y en orden. Cada una lleva su clave desde que se escoge: reintentarla no la sube
// dos veces.
import { useRef, useState } from 'react';

import { type ArchivoSubida, pudoLlegar } from '../api/cliente';
import { mensajeDeErrorFoto } from '../api/errores';
import { subirFotoFicha } from '../api/ficha';
import type { ArchivoFoto } from '../api/inmuebles';
import { prepararFoto } from '../utilidades/comprobante';
import { generarClaveIdempotencia } from '../utilidades/idempotencia';

export interface FotoPorSubir {
  clave: number;
  foto: ArchivoFoto;
  espacio: string;
  /** La misma en todos los intentos. */
  idempotencia: string;
  /** La foto ya reducida: el servidor compara los bytes, así que no se vuelve a preparar. */
  lista?: ArchivoSubida;
  estado: 'pendiente' | 'subiendo' | 'error' | 'incierta';
  error?: string;
}

export function useSubidaDeFotos(
  inmuebleId: string,
  unidadId: string,
  alTerminar: () => Promise<unknown>,
) {
  const [cola, setCola] = useState<FotoPorSubir[]>([]);
  const siguiente = useRef(1);
  const turno = useRef<Promise<void>>(Promise.resolve());
  const enVuelo = useRef(new Set<number>());

  const cambiar = (clave: number, parcial: Partial<FotoPorSubir>) =>
    setCola((c) => c.map((f) => (f.clave === clave ? { ...f, ...parcial } : f)));
  const quitar = (clave: number) => setCola((c) => c.filter((f) => f.clave !== clave));

  async function subirUna(item: FotoPorSubir) {
    cambiar(item.clave, { estado: 'subiendo', error: undefined });
    try {
      const lista = item.lista ?? { ...(await prepararFoto(item.foto)), name: 'ficha.jpg' };
      cambiar(item.clave, { lista });
      await subirFotoFicha(
        inmuebleId,
        unidadId,
        lista,
        item.espacio,
        item.idempotencia,
      );
      await alTerminar();
      quitar(item.clave);
    } catch (falla) {
      const incierta = pudoLlegar(falla);
      if (incierta) await alTerminar().catch(() => undefined);
      cambiar(item.clave, {
        estado: incierta ? 'incierta' : 'error',
        error: incierta
          ? 'No sabemos si quedó. Puedes reintentar: no se repite.'
          : mensajeDeErrorFoto(falla),
      });
    } finally {
      enVuelo.current.delete(item.clave);
    }
  }

  /** Espera su turno: las que ya están subiendo van primero. */
  function encolar(item: FotoPorSubir) {
    if (enVuelo.current.has(item.clave)) return;
    enVuelo.current.add(item.clave);
    turno.current = turno.current.then(() => subirUna(item));
  }

  return {
    cola,
    quitar,
    reintentar: encolar,
    agregar(foto: ArchivoFoto, espacio: string) {
      const item: FotoPorSubir = {
        clave: siguiente.current++,
        idempotencia: generarClaveIdempotencia(),
        foto,
        espacio,
        estado: 'pendiente',
      };
      setCola((c) => [...c, item]);
      encolar(item);
    },
  };
}
