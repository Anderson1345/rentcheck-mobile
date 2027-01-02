// «Seguir donde iba» (R33): mirar no pide cuenta; guardar, preguntar, «Avísame» y reportar sí. Lo que la persona iba a hacer
// espera aquí, solo en memoria, mientras crea su cuenta o entra, y después sigue en la misma pantalla con lo escrito.
import { type Href, useRouter } from 'expo-router';
import { useEffect, useRef } from 'react';

import { useSesion } from '../sesion/SesionProvider';
import { leerPendiente, olvidarPendiente, type ParaQue, type Pendiente, ponerPendiente } from './pendiente';

/** «Para preguntar, crea tu cuenta»: guarda lo que iba a hacer y abre el registro. */
export function usePedirCuenta() {
  const router = useRouter();
  return (lo: Pendiente) => {
    ponerPendiente(lo);
    router.push((lo.para === 'entrar' ? '/login-inquilino' : '/registro-inquilino') as Href);
  };
}

/**
 * Lo llaman las pantallas de acceso justo antes de abrir la sesión: vuelve a donde iba. La pantalla es pública, así que no
 * depende de que la sesión ya esté abierta, y el grupo de acceso ya no está al frente cuando se cierra.
 */
export function useSeguirDondeIba() {
  const router = useRouter();
  return () => {
    const pendiente = leerPendiente();
    if (pendiente) router.dismissTo(pendiente.ruta as Href);
  };
}

/**
 * La pantalla a la que se volvió termina lo que la persona iba a hacer. Corre una sola vez, con la sesión de quien busca ya
 * abierta y solo si lo pendiente era esto mismo.
 */
export function useAlVolverConCuenta(para: ParaQue, ruta: string, hacer: (datos: unknown) => void) {
  const { estado } = useSesion();
  const ultimo = useRef(hacer);
  useEffect(() => {
    ultimo.current = hacer;
  });
  useEffect(() => {
    const pendiente = leerPendiente();
    if (estado !== 'inquilino' || pendiente?.para !== para || pendiente.ruta !== ruta) return;
    const { datos } = pendiente;
    olvidarPendiente();
    ultimo.current(datos);
  }, [estado, para, ruta]);
}
