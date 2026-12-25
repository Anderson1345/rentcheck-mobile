// Un envío de lo nuevo (EA1): bloquea el doble toque, refresca todo lo que cuelga del rol y explica el
// error. Quien lo usa conserva lo escrito: el error nunca limpia el formulario.
import { type QueryKey, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { ErrorSinConexion, ErrorTimeout } from '../api/cliente';
import { mensajeDeErrorEnvio } from '../api/errores';
import { clavesContratos } from './contratos';
import { clavesInmuebles } from './inmuebles';
import { clavesInquilino } from './inquilino';

/** Todo lo que puede mostrar lo que cambió. El Panel se refresca solo (ver cliente-consultas.ts). */
export const RAICES: Record<'arrendador' | 'inquilino', readonly QueryKey[]> = {
  arrendador: [clavesContratos.todos, clavesInmuebles.todos],
  inquilino: [clavesInquilino.todos],
};

/** Vuelve a pedir lo que está a la vista del rol y marca como viejo el resto. */
export function useRefrescarTodo(rol: 'arrendador' | 'inquilino') {
  const cliente = useQueryClient();
  return async () => {
    await Promise.all(RAICES[rol].map((queryKey) => cliente.invalidateQueries({ queryKey })));
  };
}

interface Opciones<R> {
  alExito?: (respuesta: R) => void;
  /** Recibe el fallo primero; si devuelve true (pide una confirmación, lleva a otra parte), no hay mensaje. */
  atender?: (falla: unknown) => boolean;
  /** false: repetirlo podría crear dos cosas; si no hubo respuesta se pide mirar primero. */
  repetible?: boolean;
}

export function useEnvio(rol: 'arrendador' | 'inquilino') {
  const refrescar = useRefrescarTodo(rol);
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);

  async function enviar<R>(ejecutar: () => Promise<R>, { alExito, atender, repetible = true }: Opciones<R> = {}) {
    if (enCurso.current) return;
    enCurso.current = true;
    setEnviando(true);
    setError(null);
    try {
      const respuesta = await ejecutar();
      // Sin esperar el refresco: la pantalla pasa de inmediato a cómo quedó.
      void refrescar();
      alExito?.(respuesta);
    } catch (falla) {
      if (!atender?.(falla)) setError(mensajeDeErrorEnvio(falla, repetible));
      // Sin respuesta no se sabe si quedó: lo que se ve se vuelve a pedir.
      if (falla instanceof ErrorTimeout || falla instanceof ErrorSinConexion) void refrescar();
    } finally {
      enCurso.current = false;
      setEnviando(false);
    }
  }

  return { enviando, error, setError, enviar };
}
