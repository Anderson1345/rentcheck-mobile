// Guardar y quitar un anuncio. El corazón cambia al instante y se devuelve si falla. Sin cuenta la pide, y al volver con ella
// termina de guardarlo (R33).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { esCodigo, mensajeDeError } from '../api/errores';
import { type AnuncioDetalle, type AnuncioPublico, guardarAnuncio, listarGuardados, quitarGuardado } from '../api/portal';
import { useAlVolverConCuenta, usePedirCuenta } from '../portal/seguir';
import { useSesion } from '../sesion/SesionProvider';
import { clavesPortal } from './clavesPortal';

export const useGuardados = (habilitada = true) =>
  useQuery({ queryKey: clavesPortal.guardados, queryFn: listarGuardados, enabled: habilitada });

/** `ruta`: la pantalla pública donde está el corazón, a la que se vuelve con la cuenta. */
export function useGuardar(ruta: string) {
  const { estado } = useSesion();
  const cliente = useQueryClient();
  const pedirCuenta = usePedirCuenta();
  /** Lo que va en camino, por código. */
  const [enCamino, setEnCamino] = useState<Readonly<Record<string, boolean>>>({});
  /** Dos toques seguidos llegan antes de que la pantalla se entere del primero. */
  const ocupados = useRef(new Set<string>());
  const [error, setError] = useState<string | null>(null);
  /** Ya no caben más: se sigue en Guardados. */
  const [lleno, setLleno] = useState(false);

  async function cambiar(codigo: string, guardar: boolean) {
    if (ocupados.current.has(codigo)) return;
    ocupados.current.add(codigo);
    setError(null);
    setLleno(false);
    setEnCamino((antes) => ({ ...antes, [codigo]: guardar }));
    try {
      await (guardar ? guardarAnuncio : quitarGuardado)(codigo);
      cliente.setQueriesData<AnuncioDetalle>({ queryKey: [...clavesPortal.todos, 'publico', 'anuncio', codigo] }, (a) =>
        a?.contigo ? { ...a, contigo: { ...a.contigo, guardado: guardar } } : a,
      );
    } catch (falla) {
      setError(mensajeDeError(falla));
      setLleno(esCodigo(falla, 'MAXIMO_DE_GUARDADOS'));
    }
    // También si falló: la respuesta se pudo perder y haber quedado.
    await cliente.invalidateQueries({ queryKey: clavesPortal.guardados });
    ocupados.current.delete(codigo);
    setEnCamino((antes) => Object.fromEntries(Object.entries(antes).filter(([c]) => c !== codigo)));
  }

  useAlVolverConCuenta('guardar', ruta, (datos) => {
    const codigo = (datos as { codigo?: string } | undefined)?.codigo;
    if (codigo) void cambiar(codigo, true);
  });

  return {
    /** Quien arrienda ve los anuncios, pero no los guarda. */
    sePuede: estado !== 'arrendador',
    error,
    lleno,
    enCamino,
    tocar(anuncio: Pick<AnuncioPublico, 'codigo' | 'arrienda'>, guardado: boolean) {
      const { codigo, arrienda } = anuncio;
      if (estado === 'inquilino') void cambiar(codigo, !guardado);
      else pedirCuenta({ para: 'guardar', ruta, quien: arrienda, datos: { codigo } });
    },
  };
}
