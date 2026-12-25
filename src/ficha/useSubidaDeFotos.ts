// Varias fotos a la ficha, una por una y en orden. Una que quedó sin respuesta no se repite sola: puede haberse subido.
import { useRef, useState } from 'react';

import { ErrorSinConexion, ErrorTimeout } from '../api/cliente';
import { mensajeDeErrorFoto } from '../api/errores';
import { subirFotoFicha } from '../api/ficha';
import type { ArchivoFoto } from '../api/inmuebles';
import { prepararFoto } from '../utilidades/comprobante';

export interface FotoPorSubir {
  clave: number;
  foto: ArchivoFoto;
  espacio: string;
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
      const lista = await prepararFoto(item.foto);
      await subirFotoFicha(
        inmuebleId,
        unidadId,
        { ...lista, name: 'ficha.jpg' },
        item.espacio,
      );
      await alTerminar();
      quitar(item.clave);
    } catch (falla) {
      const incierta = falla instanceof ErrorTimeout || falla instanceof ErrorSinConexion;
      if (incierta) await alTerminar().catch(() => undefined);
      cambiar(item.clave, {
        estado: incierta ? 'incierta' : 'error',
        error: incierta
          ? 'Puede haberse subido. Mira las fotos antes de reintentar.'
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
      const item: FotoPorSubir = { clave: siguiente.current++, foto, espacio, estado: 'pendiente' };
      setCola((c) => [...c, item]);
      encolar(item);
    },
  };
}
